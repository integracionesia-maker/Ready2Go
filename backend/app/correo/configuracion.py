"""Los ajustes del correo: lo guardado en la pantalla manda sobre el `.env`.

Se lee en cada uso, no al importar: cambiar la llave o el modo en la pantalla
surte efecto sin reiniciar.
"""

from __future__ import annotations

import os
import re
from dataclasses import dataclass

from sqlalchemy.orm import Session

from .. import tz
from ..models_correo import ConfiguracionCorreo
from . import catalogo, secretos

__all__ = [
    "MODOS",
    "Ajustes",
    "leer",
    "guardar",
    "normalizar_correo",
    "separar_correos",
    "es_qa",
    "es_produccion",
]

SIMULADO = "simulado"
PRUEBA = "prueba"
PRODUCCION = "produccion"
MODOS = (SIMULADO, PRUEBA, PRODUCCION)

URL_LOCAL = "http://127.0.0.1:5173"

_CORREO = re.compile(r"^[^@\s,;<>\"]+@[^@\s,;<>\"]+\.[^@\s,;<>\"]+$")


def normalizar_correo(valor: str | None) -> str | None:
    """La dirección en minúsculas, o None si no tiene forma de dirección."""
    texto = (valor or "").strip().lower()
    return texto if texto and len(texto) <= 254 and _CORREO.match(texto) else None


def separar_correos(texto: str | None) -> tuple[str, ...]:
    """Acepta comas, punto y coma, espacios o renglones; descarta lo inválido."""
    partes = re.split(r"[,;\s]+", texto or "")
    return tuple(dict.fromkeys(c for c in (normalizar_correo(p) for p in partes) if c))


def _activo(nombre: str) -> bool:
    return os.getenv(nombre, "").strip().lower() in ("1", "true", "yes", "si", "on")


def es_qa() -> bool:
    return _activo("QA_MODE")


def es_produccion() -> bool:
    return os.getenv("ENV", "development") == "production"


@dataclass(frozen=True)
class Ajustes:
    api_key: str | None
    origen_key: str | None  # "pantalla" | "entorno" | None
    key_ilegible: bool  # hay una guardada que ya no se puede descifrar
    remitente: str
    nombre_remitente: str
    responder_a: str
    copia_oculta: str
    url_publica: str
    modo: str  # el elegido
    modo_efectivo: str  # con el que de verdad se entrega
    motivo_modo: str | None  # por qué difieren
    permitidos: tuple[str, ...]
    avisos_tickets: tuple[str, ...]
    avisos_apagados: frozenset[str]

    def encendido(self, aviso: str) -> bool:
        return aviso not in self.avisos_apagados

    @property
    def listo_para_enviar(self) -> bool:
        return bool(self.api_key and self.remitente)


def _fila(db: Session) -> ConfiguracionCorreo | None:
    return db.get(ConfiguracionCorreo, 1)


def _valor(fila, campo: str, *variables: str, defecto: str = "") -> str:
    """Columna guardada; si es NULL, la primera variable de entorno con valor.

    Una cadena vacía guardada SÍ manda: es «lo quité desde la pantalla».
    """
    guardado = getattr(fila, campo, None) if fila is not None else None
    if guardado is not None:
        return guardado.strip()
    for nombre in variables:
        valor = os.getenv(nombre, "").strip()
        if valor:
            return valor
    return defecto


def _modo_efectivo(modo: str, api_key: str | None, remitente: str) -> tuple[str, str | None]:
    if es_qa():
        return SIMULADO, "Este es el entorno QA: nunca sale correo."
    if modo == SIMULADO:
        return SIMULADO, None
    if not api_key:
        return SIMULADO, "Falta la API key de Resend."
    if not remitente:
        return SIMULADO, "Falta la dirección remitente."
    if modo == PRODUCCION and not es_produccion():
        return PRUEBA, "Fuera del servidor de producción solo se escribe a la lista de prueba."
    return modo, None


def leer(db: Session) -> Ajustes:
    fila = _fila(db)

    api_key, origen, ilegible = None, None, False
    if fila is not None and fila.api_key_cifrada:
        api_key = secretos.descifrar(fila.api_key_cifrada)
        ilegible = api_key is None
        origen = "pantalla" if api_key else None
    if api_key is None:
        del_entorno = os.getenv("RESEND_API_KEY", "").strip()
        if del_entorno:
            api_key, origen = del_entorno, "entorno"

    remitente = _valor(fila, "remitente", "EMAIL_FROM")
    modo = _valor(fila, "modo", "EMAIL_MODE", defecto=SIMULADO).lower()
    if modo not in MODOS:
        modo = SIMULADO
    efectivo, motivo = _modo_efectivo(modo, api_key, remitente)

    apagados = _valor(fila, "avisos_apagados")
    return Ajustes(
        api_key=api_key,
        origen_key=origen,
        key_ilegible=ilegible,
        remitente=remitente,
        nombre_remitente=_valor(fila, "nombre_remitente", "EMAIL_FROM_NAME", defecto="GOCreate"),
        responder_a=_valor(fila, "responder_a", "EMAIL_REPLY_TO"),
        copia_oculta=_valor(fila, "copia_oculta", "EMAIL_BCC", "SMTP_BCC"),
        url_publica=_valor(fila, "url_publica", "APP_PUBLIC_URL", defecto=URL_LOCAL).rstrip("/"),
        modo=modo,
        modo_efectivo=efectivo,
        motivo_modo=motivo,
        permitidos=separar_correos(_valor(fila, "permitidos", "EMAIL_TEST_ALLOWLIST")),
        avisos_tickets=separar_correos(_valor(fila, "avisos_tickets")),
        avisos_apagados=frozenset(a for a in apagados.split(",") if a in catalogo.CLAVES),
    )


def guardar(db: Session, cambios: dict, usuario_id: int | None) -> list[str]:
    """Aplica los campos presentes en `cambios` (ya validados) y devuelve los
    nombres de los que cambiaron, para la bitácora. La llave viene en `api_key`
    (texto) o `quitar_api_key`; nunca se devuelve."""
    fila = _fila(db)
    if fila is None:
        fila = ConfiguracionCorreo(id=1)
        db.add(fila)

    cambiados: list[str] = []
    if cambios.get("quitar_api_key"):
        if fila.api_key_cifrada:
            fila.api_key_cifrada = None
            cambiados.append("api_key")
    elif cambios.get("api_key"):
        fila.api_key_cifrada = secretos.cifrar(cambios["api_key"])
        cambiados.append("api_key")

    textos = ("remitente", "nombre_remitente", "responder_a", "copia_oculta", "url_publica", "modo")
    for campo in textos:
        if campo in cambios and cambios[campo] is not None:
            nuevo = cambios[campo].strip()
            # En estos, vacío significa «usa el del entorno o el de fábrica».
            if not nuevo and campo not in ("responder_a", "copia_oculta"):
                nuevo = None
            if getattr(fila, campo) != nuevo:
                setattr(fila, campo, nuevo)
                cambiados.append(campo)

    for campo in ("permitidos", "avisos_tickets", "avisos_apagados"):
        if campo in cambios and cambios[campo] is not None:
            nuevo = ",".join(cambios[campo])
            if getattr(fila, campo) != nuevo:
                setattr(fila, campo, nuevo)
                cambiados.append(campo)

    if cambiados:
        fila.actualizado_por_user_id = usuario_id
        fila.actualizado_en = tz.ahora_utc_naive()
    db.commit()
    return cambiados

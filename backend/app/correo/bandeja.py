"""La bandeja de salida: encolar, entregar con reintentos y nunca duplicar.

Reglas que no conviene "simplificar":

- `encolar` usa su propia sesión, se llama **después** del commit de quien pide
  el cambio y **nunca lanza**: un préstamo o un alta no se deshacen por un correo.
- Tomar un mensaje es un `UPDATE pendiente -> en_curso` atómico.
- La sesión se cierra antes de salir a la red: SQLite no queda esperando a Resend.
- Una contraseña viaja cifrada mientras espera, sin copia oculta, y se borra de
  la base en cuanto el mensaje llega a un estado final.
"""

from __future__ import annotations

import hashlib
import json
import logging
import time
import uuid
from datetime import timedelta
from pathlib import Path

from sqlalchemy import update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from .. import tz
from ..database import SessionLocal
from ..models_correo import MensajeSalida
from ..models_equipos import Loan, ResponsivaDoc
from . import configuracion, plantillas, proveedor, secretos
from .diseno import a_html, a_texto

log = logging.getLogger("gocreate.correo")

__all__ = [
    "MAX_INTENTOS",
    "ESPERAS",
    "encolar",
    "procesar_pendientes",
    "recuperar_interrumpidos",
    "reintentar",
    "enviar_prueba",
]

MAX_INTENTOS = 5
ESPERAS = (60, 300, 1800, 7200)  # segundos antes del intento 2, 3, 4 y 5
PAUSA_ENTRE_ENVIOS = 0.6
# Resend recuerda la clave de idempotencia 24 h.
VENTANA_IDEMPOTENCIA = timedelta(hours=23)

NOTA_PRUEBA = "Modo prueba: GOCreate solo está escribiendo a la lista de direcciones de prueba."

# Lo registra `ejecutor` para no esperar al siguiente ciclo.
al_encolar = None


def _clave(clave: str, destinatario: str) -> str:
    # La dirección va resumida: la clave viaja a Resend y se ve en la base.
    huella = hashlib.sha256(destinatario.encode("utf-8")).hexdigest()[:16]
    return f"gocreate:{clave}:{huella}"[:200]


def _remitente(ajustes) -> str:
    nombre = "".join(c for c in ajustes.nombre_remitente if c not in '<>"\r\n,;').strip()
    return f"{nombre} <{ajustes.remitente}>" if nombre else ajustes.remitente


def _despertar() -> None:
    if al_encolar is not None:
        al_encolar()


# ── Encolar ─────────────────────────────────────────────────────────────────


def encolar(
    aviso: str,
    plantilla: str,
    destinatario: str | None,
    variables: dict,
    clave: str,
    *,
    sensible: bool = False,
) -> bool:
    """True si quedó un mensaje nuevo en la bandeja. No lanza."""
    try:
        direccion = configuracion.normalizar_correo(destinatario)
        if direccion is None:
            log.info("Aviso %s sin destinatario válido: no se encola.", aviso)
            return False

        db = SessionLocal()
        try:
            ajustes = configuracion.leer(db)
            if not ajustes.encendido(aviso):
                return False
            mensaje = plantillas.construir(plantilla, variables, ajustes.url_publica)
            crudo = json.dumps(variables, ensure_ascii=False)
            fila = MensajeSalida(
                clave=_clave(clave, direccion),
                plantilla=plantilla,
                aviso=aviso,
                destinatario=direccion,
                asunto=mensaje.asunto[:255],
                variables=secretos.cifrar(crudo) if sensible else crudo,
                sensible=sensible,
                estado="pendiente",
                intentos=0,
                programado_para=tz.ahora_utc_naive(),
                creado_en=tz.ahora_utc_naive(),
            )
            if sensible and ajustes.modo_efectivo == configuracion.SIMULADO:
                # Una contraseña no se queda esperando a que alguien encienda el correo.
                fila.estado = fila.entrega = configuracion.SIMULADO
                fila.variables = None
            db.add(fila)
            try:
                db.commit()
            except IntegrityError:
                db.rollback()
                return False  # esta ocasión ya se había avisado
        finally:
            db.close()
        _despertar()
        return True
    except Exception:  # noqa: BLE001
        log.exception("No se pudo encolar el aviso %s", aviso)
        return False


# ── Entregar ────────────────────────────────────────────────────────────────


def _tomar(db: Session) -> int | None:
    ahora = tz.ahora_utc_naive()
    candidato = (
        db.query(MensajeSalida.id)
        .filter(MensajeSalida.estado == "pendiente", MensajeSalida.programado_para <= ahora)
        .order_by(MensajeSalida.programado_para, MensajeSalida.id)
        .first()
    )
    if candidato is None:
        return None
    tomado = db.execute(
        update(MensajeSalida)
        .where(MensajeSalida.id == candidato[0], MensajeSalida.estado == "pendiente")
        .values(estado="en_curso", intentos=MensajeSalida.intentos + 1, programado_para=ahora)
    ).rowcount
    db.commit()
    return candidato[0] if tomado else _tomar(db)


def _adjuntos(db: Session, variables: dict) -> tuple[tuple[str, bytes], ...]:
    """La última versión de la carta responsiva. Si falta el archivo, el aviso sale sin ella."""
    loan_id = variables.get("adjunto_responsiva")
    if not loan_id:
        return ()
    prestamo = db.get(Loan, loan_id)
    if prestamo is None or prestamo.folio != variables.get("folio"):
        return ()
    documento = (
        db.query(ResponsivaDoc)
        .filter(ResponsivaDoc.loan_id == prestamo.id)
        .order_by(ResponsivaDoc.version.desc())
        .first()
    )
    if documento is None:
        return ()
    ruta = Path(documento.file_path)
    if not ruta.is_file():
        log.warning("Responsiva %s sin archivo en disco.", prestamo.folio)
        return ()
    return ((f"{prestamo.folio}_v{documento.version}.pdf", ruta.read_bytes()),)


def _cerrar(fila: MensajeSalida, estado: str, *, entrega: str | None = None, error: str | None = None) -> None:
    fila.estado = estado
    fila.entrega = entrega
    fila.ultimo_error = error
    if estado == "enviado":
        fila.enviado_en = tz.ahora_utc_naive()
    # Un error sin contraseña conserva sus datos para poder reintentarlo a mano.
    if estado != "error" or fila.sensible:
        fila.variables = None


def _preparar(mensaje_id: int):
    """Resuelve lo que no necesita red. Devuelve (api_key, Correo) si hay que enviar."""
    db = SessionLocal()
    try:
        fila = db.get(MensajeSalida, mensaje_id)
        if fila is None:
            return None
        try:
            ajustes = configuracion.leer(db)
            modo = ajustes.modo_efectivo
            if modo == configuracion.SIMULADO:
                _cerrar(fila, "simulado", entrega=modo)
                return None
            if modo == configuracion.PRUEBA and fila.destinatario not in ajustes.permitidos:
                _cerrar(fila, "omitido", entrega=modo, error="No está en la lista de direcciones de prueba.")
                return None
            crudo = fila.variables
            if crudo and fila.sensible:
                crudo = secretos.descifrar(crudo)
            if not crudo:
                _cerrar(fila, "error", entrega=modo, error="Los datos del mensaje ya no se pueden leer.")
                return None
            variables = json.loads(crudo)
            adjuntos = _adjuntos(db, variables)
            mensaje = plantillas.construir(fila.plantilla, variables, ajustes.url_publica, bool(adjuntos))
            nota = NOTA_PRUEBA if modo == configuracion.PRUEBA else ""
            fila.entrega = modo
            return ajustes.api_key, proveedor.Correo(
                remitente=_remitente(ajustes),
                destinatario=fila.destinatario,
                asunto=mensaje.asunto,
                html=a_html(mensaje, ajustes.url_publica, nota),
                texto=a_texto(mensaje, ajustes.url_publica, nota),
                clave=fila.clave,
                responder_a=ajustes.responder_a,
                copia_oculta="" if fila.sensible else ajustes.copia_oculta,
                adjuntos=adjuntos,
            )
        except Exception as exc:  # noqa: BLE001
            log.exception("No se pudo armar el mensaje %s", mensaje_id)
            _cerrar(fila, "error", error=f"No se pudo armar el correo ({type(exc).__name__}).")
            return None
        finally:
            db.commit()
    finally:
        db.close()


def _anotar(mensaje_id: int, *, proveedor_id: str | None = None, fallo: Exception | None = None) -> None:
    db = SessionLocal()
    try:
        fila = db.get(MensajeSalida, mensaje_id)
        if fila is None:
            return
        if fallo is None:
            fila.proveedor_id = proveedor_id
            _cerrar(fila, "enviado", entrega=fila.entrega)
        elif isinstance(fallo, proveedor.ErrorTransitorio) and fila.intentos < MAX_INTENTOS:
            fila.estado = "pendiente"
            fila.ultimo_error = str(fallo)
            espera = ESPERAS[min(fila.intentos, len(ESPERAS)) - 1]
            fila.programado_para = tz.ahora_utc_naive() + timedelta(seconds=espera)
        else:
            _cerrar(fila, "error", entrega=fila.entrega, error=str(fallo))
            log.warning("Correo %s sin entregar (%s): %s", mensaje_id, fila.aviso, fallo)
        db.commit()
    finally:
        db.close()


def procesar_pendientes(limite: int = 50) -> int:
    """Entrega lo que ya toca, de uno en uno. Devuelve cuántos tomó."""
    tomados = 0
    while tomados < limite:
        db = SessionLocal()
        try:
            mensaje_id = _tomar(db)
        finally:
            db.close()
        if mensaje_id is None:
            break
        tomados += 1
        preparado = _preparar(mensaje_id)
        if preparado is None:
            continue
        try:
            _anotar(mensaje_id, proveedor_id=proveedor.enviar(*preparado))
        except (proveedor.ErrorTransitorio, proveedor.ErrorPermanente) as exc:
            _anotar(mensaje_id, fallo=exc)
        except Exception as exc:  # noqa: BLE001
            log.exception("Fallo inesperado al enviar el mensaje %s", mensaje_id)
            _anotar(mensaje_id, fallo=proveedor.ErrorPermanente(type(exc).__name__))
        time.sleep(PAUSA_ENTRE_ENVIOS)
    return tomados


def recuperar_interrumpidos() -> int:
    """Al arrancar: lo que quedó a medias se reintenta con la misma clave, si
    Resend todavía la recuerda; si no, queda en error para revisarlo."""
    db = SessionLocal()
    try:
        ahora = tz.ahora_utc_naive()
        filas = db.query(MensajeSalida).filter(MensajeSalida.estado == "en_curso").all()
        for fila in filas:
            if ahora - fila.programado_para < VENTANA_IDEMPOTENCIA:
                fila.estado = "pendiente"
            else:
                _cerrar(fila, "error", entrega=fila.entrega,
                        error="El envío quedó a medias; confirma en Resend antes de repetirlo.")
        db.commit()
        return len(filas)
    finally:
        db.close()


def reintentar(db: Session, mensaje_id: int) -> bool:
    """Vuelve a formar un mensaje en error. False si no se puede."""
    fila = db.get(MensajeSalida, mensaje_id)
    if fila is None or fila.estado != "error" or not fila.variables:
        return False
    fila.estado = "pendiente"
    fila.intentos = 0
    fila.ultimo_error = None
    fila.programado_para = tz.ahora_utc_naive()
    db.commit()
    _despertar()
    return True


def enviar_prueba(db: Session, destinatario: str, quien: str) -> tuple[bool, str | None]:
    """Un correo real con la plantilla de verdad, en el momento y sin importar el
    modo: es el superadministrador comprobando su llave. Queda en la bandeja."""
    ajustes = configuracion.leer(db)
    variables = {
        "quien": quien,
        "remitente": ajustes.remitente,
        "modo": ajustes.modo_efectivo,
        "fecha": tz.hoy().isoformat(),
    }
    mensaje = plantillas.construir("prueba", variables, ajustes.url_publica)
    fila = MensajeSalida(
        clave=f"gocreate:prueba:{uuid.uuid4().hex}",
        plantilla="prueba",
        aviso="prueba",
        destinatario=destinatario,
        asunto=mensaje.asunto,
        sensible=False,
        estado="en_curso",
        intentos=1,
        programado_para=tz.ahora_utc_naive(),
        creado_en=tz.ahora_utc_naive(),
    )
    db.add(fila)
    db.commit()
    correo = proveedor.Correo(
        remitente=_remitente(ajustes),
        destinatario=destinatario,
        asunto=mensaje.asunto,
        html=a_html(mensaje, ajustes.url_publica),
        texto=a_texto(mensaje, ajustes.url_publica),
        clave=fila.clave,
        responder_a=ajustes.responder_a,
    )
    try:
        fila.proveedor_id = proveedor.enviar(ajustes.api_key, correo)
    except (proveedor.ErrorTransitorio, proveedor.ErrorPermanente) as exc:
        _cerrar(fila, "error", entrega="prueba", error=str(exc))
        db.commit()
        return False, str(exc)
    _cerrar(fila, "enviado", entrega="prueba")
    db.commit()
    return True, None

"""Administración del correo: configuración, correo de prueba y bandeja.

Solo superadmin (`usuarios:gestionar`, que no se delega). La API key **solo se
escribe**: ninguna respuesta la devuelve, y los errores de validación de este
router nunca repiten lo capturado.
"""

import re
import time
from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel
from sqlalchemy import func
from sqlalchemy.orm import Session

from .. import crud, crud_rbac, models, tz
from ..correo import avisos, bandeja, catalogo, configuracion
from ..database import get_db
from ..models_correo import ConfiguracionCorreo, MensajeSalida
from ..rbac import require_perm

router = APIRouter(prefix="/api/correo", tags=["correo"])

_solo_superadmin = require_perm("usuarios", "gestionar")

_KEY = re.compile(r"^re_[A-Za-z0-9_-]{8,200}$")
_URL = re.compile(r"^https?://[^\s<>\"']{3,200}$")
MAX_DIRECCIONES = 50

PRUEBAS_POR_VENTANA = 5
VENTANA_PRUEBAS = 10 * 60
_pruebas: dict[int, list[float]] = {}


class AvisoEstado(BaseModel):
    clave: str
    grupo: str
    nombre: str
    destino: str
    encendido: bool


class ConfiguracionResponse(BaseModel):
    tiene_key: bool
    origen_key: Optional[str] = None
    key_terminacion: Optional[str] = None
    key_ilegible: bool
    remitente: str
    nombre_remitente: str
    responder_a: str
    copia_oculta: str
    url_publica: str
    modo: str
    modo_efectivo: str
    motivo_modo: Optional[str] = None
    es_produccion: bool
    es_qa: bool
    permitidos: List[str]
    avisos_tickets: List[str]
    destinatarios_tickets: List[str]
    titular_firma: Optional[str] = None
    aprobadores_equipo: int
    avisos: List[AvisoEstado]
    actualizado_en: Optional[str] = None


class ConfiguracionUpdate(BaseModel):
    # Sin restricciones de pydantic en `api_key`: su error 422 repetiría el valor.
    api_key: Optional[str] = None
    quitar_api_key: bool = False
    remitente: Optional[str] = None
    nombre_remitente: Optional[str] = None
    responder_a: Optional[str] = None
    copia_oculta: Optional[str] = None
    url_publica: Optional[str] = None
    modo: Optional[str] = None
    permitidos: Optional[List[str]] = None
    avisos_tickets: Optional[List[str]] = None
    avisos_apagados: Optional[List[str]] = None


class PruebaRequest(BaseModel):
    destinatario: str


class PruebaResponse(BaseModel):
    enviado: bool
    detalle: Optional[str] = None


class MensajeResponse(BaseModel):
    id: int
    aviso: str
    destinatario: str
    asunto: Optional[str] = None
    estado: str
    entrega: Optional[str] = None
    intentos: int
    error: Optional[str] = None
    creado_en: Optional[str] = None
    enviado_en: Optional[str] = None
    reintentable: bool


class MensajesResponse(BaseModel):
    items: List[MensajeResponse]
    total: int
    resumen: dict[str, int]


def _invalido(detalle: str) -> HTTPException:
    return HTTPException(status_code=422, detail=detalle)


def _enmascarar(direccion: str) -> str:
    usuario, _, dominio = direccion.partition("@")
    return f"{usuario[:2]}{'•' * 3}@{dominio}"


def _vista(db: Session) -> ConfiguracionResponse:
    a = configuracion.leer(db)
    fila = db.get(ConfiguracionCorreo, 1)
    titular = crud_rbac.titular_firma_equipo(db)
    return ConfiguracionResponse(
        tiene_key=bool(a.api_key),
        origen_key=a.origen_key,
        key_terminacion=a.api_key[-4:] if a.api_key else None,
        key_ilegible=a.key_ilegible,
        remitente=a.remitente,
        nombre_remitente=a.nombre_remitente,
        responder_a=a.responder_a,
        copia_oculta=a.copia_oculta,
        url_publica=a.url_publica,
        modo=a.modo,
        modo_efectivo=a.modo_efectivo,
        motivo_modo=a.motivo_modo,
        es_produccion=configuracion.es_produccion(),
        es_qa=configuracion.es_qa(),
        permitidos=list(a.permitidos),
        avisos_tickets=list(a.avisos_tickets),
        destinatarios_tickets=avisos.destinatarios_de_tickets(db),
        titular_firma=titular.full_name if titular else None,
        aprobadores_equipo=len(avisos.con_paquete(db, "APROBADOR_EQUIPO")),
        avisos=[
            AvisoEstado(clave=c, grupo=g, nombre=n, destino=d, encendido=a.encendido(c))
            for c, g, n, d in catalogo.AVISOS
        ],
        actualizado_en=tz.iso_cdmx(fila.actualizado_en) if fila else None,
    )


def _direcciones(lista: List[str], campo: str) -> list[str]:
    salida = []
    for valor in lista:
        if not valor.strip():
            continue
        direccion = configuracion.normalizar_correo(valor)
        if direccion is None:
            raise _invalido(f"{campo}: «{valor[:80]}» no es una dirección de correo.")
        salida.append(direccion)
    if len(salida) > MAX_DIRECCIONES:
        raise _invalido(f"{campo}: máximo {MAX_DIRECCIONES} direcciones.")
    return list(dict.fromkeys(salida))


def _validar(datos: ConfiguracionUpdate) -> dict:
    cambios: dict = {"quitar_api_key": datos.quitar_api_key}

    if datos.api_key and datos.api_key.strip():
        key = datos.api_key.strip()
        if not _KEY.match(key):
            raise _invalido("La API key no tiene el formato de Resend (empieza con «re_»).")
        cambios["api_key"] = key

    for campo, etiqueta in (
        ("remitente", "Remitente"),
        ("responder_a", "Responder a"),
        ("copia_oculta", "Copia oculta"),
    ):
        valor = getattr(datos, campo)
        if valor is None:
            continue
        if valor.strip() and configuracion.normalizar_correo(valor) is None:
            raise _invalido(f"{etiqueta}: no es una dirección de correo.")
        cambios[campo] = valor.strip().lower()

    if datos.nombre_remitente is not None:
        nombre = " ".join(datos.nombre_remitente.split())
        if len(nombre) > 80 or any(c in nombre for c in '<>",;'):
            raise _invalido("Nombre del remitente: hasta 80 caracteres, sin < > \" , ;")
        cambios["nombre_remitente"] = nombre

    if datos.url_publica is not None:
        url = datos.url_publica.strip().rstrip("/")
        if url and not _URL.match(url):
            raise _invalido("La dirección de la app debe empezar con http:// o https://.")
        cambios["url_publica"] = url

    if datos.modo is not None:
        if datos.modo not in configuracion.MODOS:
            raise _invalido("Modo de entrega desconocido.")
        cambios["modo"] = datos.modo

    if datos.permitidos is not None:
        cambios["permitidos"] = _direcciones(datos.permitidos, "Lista de prueba")
    if datos.avisos_tickets is not None:
        cambios["avisos_tickets"] = _direcciones(datos.avisos_tickets, "Avisos de tickets")

    if datos.avisos_apagados is not None:
        if not set(datos.avisos_apagados) <= catalogo.CLAVES:
            raise _invalido("Hay un aviso desconocido en la lista.")
        cambios["avisos_apagados"] = sorted(set(datos.avisos_apagados))
    return cambios


@router.get("", response_model=ConfiguracionResponse)
def ver_configuracion(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(_solo_superadmin),
):
    return _vista(db)


@router.put("", response_model=ConfiguracionResponse)
def guardar_configuracion(
    datos: ConfiguracionUpdate,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(_solo_superadmin),
):
    cambiados = configuracion.guardar(db, _validar(datos), current_user.id)
    if cambiados:
        # Solo qué campos cambiaron, nunca sus valores.
        crud.log_audit(
            db,
            actor_user_id=current_user.id,
            action="correo.config",
            target_type="correo",
            target_id=1,
            details=f"campos: {', '.join(cambiados)}",
        )
    return _vista(db)


@router.post("/prueba", response_model=PruebaResponse)
def enviar_prueba(
    datos: PruebaRequest,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(_solo_superadmin),
):
    if configuracion.es_qa():
        raise HTTPException(status_code=409, detail="El entorno QA no envía correo.")
    if not configuracion.leer(db).listo_para_enviar:
        raise HTTPException(status_code=409, detail="Guarda primero la API key y la dirección remitente.")
    destino = configuracion.normalizar_correo(datos.destinatario)
    if destino is None:
        raise _invalido("Escribe una dirección de correo válida.")

    ahora = time.monotonic()
    recientes = [t for t in _pruebas.get(current_user.id, []) if ahora - t < VENTANA_PRUEBAS]
    if len(recientes) >= PRUEBAS_POR_VENTANA:
        raise HTTPException(status_code=429, detail="Demasiadas pruebas seguidas. Espera unos minutos.")
    _pruebas[current_user.id] = recientes + [ahora]

    enviado, detalle = bandeja.enviar_prueba(db, destino, current_user.full_name)
    crud.log_audit(
        db,
        actor_user_id=current_user.id,
        action="correo.prueba",
        target_type="correo",
        target_id=1,
        details="enviada" if enviado else "falló",
    )
    return PruebaResponse(enviado=enviado, detalle=detalle)


def _a_response(fila: MensajeSalida) -> MensajeResponse:
    return MensajeResponse(
        id=fila.id,
        aviso=fila.aviso,
        destinatario=_enmascarar(fila.destinatario),
        asunto=fila.asunto,
        estado=fila.estado,
        entrega=fila.entrega,
        intentos=fila.intentos,
        error=fila.ultimo_error,
        creado_en=tz.iso_cdmx(fila.creado_en),
        enviado_en=tz.iso_cdmx(fila.enviado_en),
        reintentable=fila.estado == "error" and bool(fila.variables),
    )


@router.get("/mensajes", response_model=MensajesResponse)
def listar_mensajes(
    estado: Optional[str] = Query(None),
    limit: int = Query(25, ge=1, le=100),
    offset: int = Query(0, ge=0),
    db: Session = Depends(get_db),
    current_user: models.User = Depends(_solo_superadmin),
):
    resumen = dict(
        db.query(MensajeSalida.estado, func.count(MensajeSalida.id)).group_by(MensajeSalida.estado).all()
    )
    consulta = db.query(MensajeSalida)
    if estado:
        consulta = consulta.filter(MensajeSalida.estado == estado)
    total = consulta.count()
    filas = consulta.order_by(MensajeSalida.id.desc()).offset(offset).limit(limit).all()
    return MensajesResponse(items=[_a_response(f) for f in filas], total=total, resumen=resumen)


@router.post("/mensajes/{mensaje_id:int}/reintentar", response_model=MensajeResponse)
def reintentar_mensaje(
    mensaje_id: int,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(_solo_superadmin),
):
    if db.get(MensajeSalida, mensaje_id) is None:
        raise HTTPException(status_code=404, detail="Mensaje no encontrado.")
    if not bandeja.reintentar(db, mensaje_id):
        raise HTTPException(
            status_code=409,
            detail="Ese mensaje no se puede reintentar. Si llevaba una contraseña, restablécela de nuevo.",
        )
    fila = db.get(MensajeSalida, mensaje_id)
    db.refresh(fila)
    return _a_response(fila)

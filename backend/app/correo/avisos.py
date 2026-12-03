"""Una función por ocasión: decide a quién, junta los datos y encola.

Los destinatarios salen de la base (nunca de una dirección escrita en el
código). Se llaman **después** del commit del cambio y ninguna lanza.

Las claves llevan la hora de creación además del id: SQLite reutiliza el id de
la última fila borrada y un aviso nuevo heredaría el «ya enviado» del anterior.
"""

from __future__ import annotations

import functools
import logging
import uuid
from datetime import timedelta

from sqlalchemy.orm import Session

from .. import crud_loans, crud_rbac, tz
from ..database import SessionLocal
from ..models import Ticket, User
from ..models_equipos import EstadoPrestamo, Equipment, Loan, LoanItem
from ..models_rbac import UserRoleGrant
from . import bandeja, catalogo, configuracion

log = logging.getLogger("gocreate.correo")

__all__ = [
    "DIAS_DE_VENCIDOS",
    "con_paquete",
    "destinatarios_de_tickets",
    "prestamo_confirmado",
    "entrega_autorizada",
    "devolucion_registrada",
    "revisar_vencidos",
    "ticket_pendiente",
    "ticket_resuelto",
    "cuenta_creada",
    "clave_restablecida",
]

# Solo se avisa de atrasos recientes: al estrenar el aviso no se escribe por
# préstamos olvidados hace meses (esos siguen visibles en el Dashboard).
DIAS_DE_VENCIDOS = 7

_ETIQUETA_FIRMA = {"firma_entrega": "la del aprobador", "firma_responsable": "la del beneficiario"}


def _sin_romper(funcion):
    @functools.wraps(funcion)
    def envoltura(*args, **kwargs):
        try:
            return funcion(*args, **kwargs)
        except Exception:  # noqa: BLE001
            log.exception("Falló el aviso %s", funcion.__name__)
            return 0

    return envoltura


def _vida(objeto) -> str:
    creado = objeto.created_at if hasattr(objeto, "created_at") else objeto.upload_date
    return f"{objeto.id}-{creado:%Y%m%d%H%M%S%f}"


def con_paquete(db: Session, paquete: str) -> list[User]:
    """Usuarios activos que tienen concedido ese paquete (no todo el que podría)."""
    concedidos = db.query(UserRoleGrant.user_id).filter(UserRoleGrant.role_name == paquete)
    return (
        db.query(User)
        .filter(User.id.in_(concedidos), User.is_active.is_(True))
        .order_by(User.id)
        .all()
    )


# ── Control de Equipos ──────────────────────────────────────────────────────


def _datos_prestamo(db: Session, prestamo: Loan) -> dict:
    equipos = [
        nombre
        for (nombre,) in db.query(Equipment.nombre)
        .join(LoanItem, LoanItem.equipment_id == Equipment.id)
        .filter(LoanItem.loan_id == prestamo.id)
        .order_by(LoanItem.id)
        .all()
    ]
    faltan = []
    if prestamo.estado in ("prestado", "pendiente_confirmacion", "incompleto"):
        _, firmas = crud_loans._mapa_media(db, prestamo.id)
        faltan = [_ETIQUETA_FIRMA.get(k, k) for k in crud_loans.KINDS_FIRMA if k not in firmas]
    atraso = tz.dias_de_atraso(prestamo.fecha_regreso_esperada) if prestamo.fecha_regreso_esperada else 0
    return {
        "folio": prestamo.folio,
        "responsable": prestamo.responsable_nombre,
        "area": prestamo.area,
        "empresa": prestamo.empresa,
        "motivo": prestamo.motivo,
        "fecha_entrega": tz.iso_fecha(prestamo.fecha_entrega),
        "fecha_regreso_esperada": tz.iso_fecha(prestamo.fecha_regreso_esperada),
        "fecha_regreso_real": tz.iso_fecha(prestamo.fecha_regreso_real),
        "equipos": equipos,
        "dias_atraso": atraso,
        "firma_pendiente": " y ".join(faltan) or None,
    }


@_sin_romper
def prestamo_confirmado(db: Session, prestamo: Loan) -> int:
    """Carta al beneficiario y aviso a quien firma como titular, ambos con el PDF."""
    datos = {**_datos_prestamo(db, prestamo), "adjunto_responsiva": prestamo.id}
    encolados = bandeja.encolar(
        catalogo.PRESTAMO_RESPONSIVA, "prestamo_responsiva", prestamo.responsable_email,
        datos, f"responsiva:{_vida(prestamo)}",
    )
    titular = crud_rbac.titular_firma_equipo(db)
    if titular is not None and titular.is_active:
        encolados += bandeja.encolar(
            catalogo.PRESTAMO_FIRMA, "prestamo_firma", titular.email,
            {**datos, "destinatario_nombre": titular.full_name}, f"firma:{_vida(prestamo)}",
        )
    return encolados


@_sin_romper
def entrega_autorizada(db: Session, prestamo: Loan, autorizo: User) -> int:
    datos = {**_datos_prestamo(db, prestamo), "autorizo": autorizo.full_name}
    return int(bandeja.encolar(
        catalogo.ENTREGA_AUTORIZADA, "entrega_autorizada", prestamo.responsable_email,
        datos, f"autorizada:{_vida(prestamo)}",
    ))


def _revisores(db: Session) -> list[User]:
    personas = con_paquete(db, "APROBADOR_EQUIPO")
    titular = crud_rbac.titular_firma_equipo(db)
    if titular is not None and titular.is_active:
        personas.append(titular)
    return list({p.id: p for p in personas}.values())


@_sin_romper
def devolucion_registrada(db: Session, prestamo: Loan, registro: User) -> int:
    datos = {**_datos_prestamo(db, prestamo), "registro": registro.full_name}
    momento = f"{tz.ahora_utc_naive():%Y%m%d%H%M%S}"
    return sum(
        bandeja.encolar(
            catalogo.DEVOLUCION_REGISTRADA, "devolucion_registrada", persona.email,
            {**datos, "destinatario_nombre": persona.full_name},
            f"devolucion:{_vida(prestamo)}:{momento}",
        )
        for persona in _revisores(db)
        if persona.id != registro.id
    )


@_sin_romper
def revisar_vencidos() -> int:
    """Un aviso por préstamo y fecha de regreso. Con el correo en simulado no
    corre: marcaría como avisado algo que nadie recibió."""
    db = SessionLocal()
    try:
        ajustes = configuracion.leer(db)
        if ajustes.modo_efectivo == configuracion.SIMULADO or not ajustes.encendido(catalogo.PRESTAMO_VENCIDO):
            return 0
        hoy = tz.hoy()
        prestamos = (
            db.query(Loan)
            .filter(
                Loan.estado == EstadoPrestamo.PRESTADO.value,
                Loan.is_deleted.is_(False),
                Loan.fecha_regreso_esperada < hoy,
                Loan.fecha_regreso_esperada >= hoy - timedelta(days=DIAS_DE_VENCIDOS),
            )
            .all()
        )
        titular = crud_rbac.titular_firma_equipo(db)
        encolados = 0
        for prestamo in prestamos:
            datos = _datos_prestamo(db, prestamo)
            para = [(prestamo.responsable_email, prestamo.responsable_nombre)]
            if titular is not None and titular.is_active:
                para.append((titular.email, titular.full_name))
            for correo, nombre in para:
                encolados += bandeja.encolar(
                    catalogo.PRESTAMO_VENCIDO, "prestamo_vencido", correo,
                    {**datos, "destinatario_nombre": nombre},
                    f"vencido:{_vida(prestamo)}:{datos['fecha_regreso_esperada']}",
                )
        return encolados
    finally:
        db.close()


# ── Presupuestos ────────────────────────────────────────────────────────────


def destinatarios_de_tickets(db: Session) -> list[str]:
    """La lista configurada o, si está vacía, quienes tienen el paquete de aprobación."""
    configurados = configuracion.leer(db).avisos_tickets
    if configurados:
        return list(configurados)
    return [u.email for u in con_paquete(db, "APROBADOR_PRESUPUESTOS") if u.email]


def _datos_ticket(ticket: Ticket) -> dict:
    return {
        "creador": ticket.creator.name if ticket.creator else "Creador",
        "marca": ticket.brand.name if ticket.brand else None,
        "monto": ticket.amount,
        "fecha": tz.iso_cdmx(ticket.upload_date)[:10] if ticket.upload_date else None,
        "notas": ticket.notes,
    }


@_sin_romper
def ticket_pendiente(db: Session, ticket: Ticket, subio: User) -> int:
    para = destinatarios_de_tickets(db)
    if not para:
        log.warning("Ticket %s pendiente y nadie a quién avisar.", ticket.id)
    datos = {**_datos_ticket(ticket), "subio": subio.full_name}
    return sum(
        bandeja.encolar(
            catalogo.TICKET_PENDIENTE, "ticket_pendiente", correo, datos,
            f"ticket-nuevo:{_vida(ticket)}",
        )
        for correo in para
    )


@_sin_romper
def ticket_resuelto(db: Session, ticket: Ticket, reviso: User) -> int:
    cuenta = (
        db.query(User)
        .filter(User.creator_id == ticket.creator_id, User.is_active.is_(True))
        .order_by((User.id != ticket.uploaded_by_user_id), User.id)
        .first()
    )
    if cuenta is None or cuenta.id == reviso.id:
        return 0
    datos = {
        **_datos_ticket(ticket),
        "aprobado": ticket.status == "aprobado",
        "motivo": ticket.rejection_reason,
        "reviso": reviso.full_name,
    }
    return int(bandeja.encolar(
        catalogo.TICKET_RESUELTO, "ticket_resuelto", cuenta.email, datos,
        f"ticket-{ticket.status}:{_vida(ticket)}",
    ))


# ── Cuentas ─────────────────────────────────────────────────────────────────


def _acceso(aviso: str, plantilla: str, usuario: User, password: str) -> int:
    return int(bandeja.encolar(
        aviso, plantilla, usuario.email,
        {"nombre": usuario.full_name, "usuario": usuario.username, "password": password},
        f"{plantilla}:{usuario.id}-{uuid.uuid4().hex[:12]}",
        sensible=True,
    ))


@_sin_romper
def cuenta_creada(usuario: User, password: str) -> int:
    return _acceso(catalogo.CUENTA_CREADA, "cuenta_creada", usuario, password)


@_sin_romper
def clave_restablecida(usuario: User, password: str) -> int:
    return _acceso(catalogo.CLAVE_RESTABLECIDA, "clave_restablecida", usuario, password)

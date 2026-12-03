"""Los avisos que existen. La pantalla los lista y permite apagarlos uno por uno."""

from __future__ import annotations

__all__ = [
    "AVISOS",
    "CLAVES",
    "PRESTAMO_RESPONSIVA",
    "PRESTAMO_FIRMA",
    "ENTREGA_AUTORIZADA",
    "DEVOLUCION_REGISTRADA",
    "PRESTAMO_VENCIDO",
    "TICKET_PENDIENTE",
    "TICKET_RESUELTO",
    "CUENTA_CREADA",
    "CLAVE_RESTABLECIDA",
]

PRESTAMO_RESPONSIVA = "prestamo_responsiva"
PRESTAMO_FIRMA = "prestamo_firma"
ENTREGA_AUTORIZADA = "entrega_autorizada"
DEVOLUCION_REGISTRADA = "devolucion_registrada"
PRESTAMO_VENCIDO = "prestamo_vencido"
TICKET_PENDIENTE = "ticket_pendiente"
TICKET_RESUELTO = "ticket_resuelto"
CUENTA_CREADA = "cuenta_creada"
CLAVE_RESTABLECIDA = "clave_restablecida"

# (clave, grupo, nombre, a quién le llega)
AVISOS: tuple[tuple[str, str, str, str], ...] = (
    (PRESTAMO_RESPONSIVA, "Control de Equipos", "Carta responsiva al confirmar un préstamo",
     "Al beneficiario, con el PDF adjunto"),
    (PRESTAMO_FIRMA, "Control de Equipos", "Préstamo que espera la firma del titular",
     "A quien tiene el paquete «Titular de firma», con el PDF adjunto"),
    (ENTREGA_AUTORIZADA, "Control de Equipos", "Entrega autorizada", "Al beneficiario"),
    (DEVOLUCION_REGISTRADA, "Control de Equipos", "Devolución por confirmar",
     "A quienes aprueban equipos y al titular de la firma"),
    (PRESTAMO_VENCIDO, "Control de Equipos", "Préstamo vencido sin devolución",
     "Al beneficiario y al titular de la firma, una vez por fecha de regreso"),
    (TICKET_PENDIENTE, "Presupuestos", "Ticket nuevo por validar",
     "A la lista configurada o, si está vacía, a quienes tienen el paquete de aprobación"),
    (TICKET_RESUELTO, "Presupuestos", "Ticket aprobado o rechazado", "Al creador del ticket"),
    (CUENTA_CREADA, "Cuentas", "Cuenta nueva con contraseña temporal", "A la persona de la cuenta"),
    (CLAVE_RESTABLECIDA, "Cuentas", "Contraseña restablecida", "A la persona de la cuenta"),
)

CLAVES = frozenset(a[0] for a in AVISOS)

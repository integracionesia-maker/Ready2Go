"""Qué dice cada correo. Funciones puras: datos -> bloques de `diseno`.

Cada nombre de plantilla se guarda en la bandeja; renombrarlo deja sin plantilla
a los mensajes que estén en cola.
"""

from __future__ import annotations

from datetime import date

from . import diseno as d

__all__ = ["PLANTILLAS", "construir", "fecha", "dinero"]

_MESES = ("ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic")

EQUIPOS = "Control de Equipos"
PRESUPUESTOS = "Presupuestos"
CUENTAS = "Tu cuenta"
_MODOS = {"simulado": "Simulado", "prueba": "Prueba", "produccion": "Producción"}


def fecha(iso: str | None) -> str:
    """'2026-12-03' -> '3 dic 2026'."""
    if not iso:
        return "—"
    try:
        valor = date.fromisoformat(str(iso)[:10])
    except ValueError:
        return str(iso)
    return f"{valor.day} {_MESES[valor.month - 1]} {valor.year}"


def dinero(monto) -> str:
    try:
        return f"${float(monto):,.2f}"
    except (TypeError, ValueError):
        return "—"


def _linea(texto, limite: int = 300) -> str:
    """Texto libre en una línea y con tope: para asuntos y celdas."""
    limpio = " ".join(str(texto or "").split())
    return limpio if len(limpio) <= limite else limpio[: limite - 1] + "…"


def _pares(*pares) -> tuple[tuple[str, str], ...]:
    """Descarta las filas sin dato."""
    return tuple((etiqueta, str(valor)) for etiqueta, valor in pares if valor not in (None, "", "—"))


def _prestamo_url(url: str, folio: str) -> str:
    return f"{url}/equipos/prestamo/{folio}"


def _equipos(v) -> tuple:
    return (d.Lista("Equipos", tuple(v["equipos"])),) if v.get("equipos") else ()


def _firmas(v) -> tuple:
    if not v.get("firma_pendiente"):
        return ()
    return (
        d.Aviso(
            f"Firma pendiente: {v['firma_pendiente']}. En la carta aparece en blanco "
            "y se actualiza sola cuando se complete."
        ),
    )


# ── Control de Equipos ──────────────────────────────────────────────────────


def prestamo_responsiva(v: dict, url: str, con_adjunto: bool) -> d.Mensaje:
    texto = (
        "Quedó registrado el equipo a tu resguardo. Adjuntamos tu copia de la carta responsiva."
        if con_adjunto
        else "Quedó registrado el equipo a tu resguardo. La carta responsiva se descarga desde el préstamo."
    )
    return d.Mensaje(
        asunto=f"Tu carta responsiva {v['folio']}",
        modulo=EQUIPOS,
        insignia="Préstamo registrado",
        tono="naranja",
        titulo="Tu préstamo de equipo quedó registrado",
        previa=f"Folio {v['folio']} · regreso esperado {fecha(v.get('fecha_regreso_esperada'))}",
        bloques=(
            d.Saludo(f"Hola, {v['responsable']}:"),
            d.Parrafo(texto),
            d.Destacado("Folio", v["folio"], f"Regreso esperado: {fecha(v.get('fecha_regreso_esperada'))}"),
            d.Datos(_pares(
                ("Fecha de entrega", fecha(v.get("fecha_entrega"))),
                ("Área", v.get("area")),
                ("Empresa", v.get("empresa")),
                ("Motivo", _linea(v.get("motivo"))),
            )),
            *_equipos(v),
            *_firmas(v),
            d.Boton("Ver el préstamo", _prestamo_url(url, v["folio"])),
        ),
    )


def prestamo_firma(v: dict, url: str, con_adjunto: bool) -> d.Mensaje:
    texto = "Se registró un préstamo de equipo que necesita tu firma como titular."
    if con_adjunto:
        texto += " La carta responsiva va adjunta."
    return d.Mensaje(
        asunto=f"Préstamo {v['folio']} espera tu firma",
        modulo=EQUIPOS,
        insignia="Por firmar",
        tono="naranja",
        titulo=f"El préstamo {v['folio']} espera tu firma",
        previa=f"Responsable: {v['responsable']}",
        bloques=(
            d.Saludo(f"Hola, {v['destinatario_nombre']}:"),
            d.Parrafo(texto),
            d.Destacado("Folio", v["folio"], f"Responsable: {v['responsable']}"),
            d.Datos(_pares(
                ("Área", v.get("area")),
                ("Empresa", v.get("empresa")),
                ("Motivo", _linea(v.get("motivo"))),
                ("Fecha de entrega", fecha(v.get("fecha_entrega"))),
                ("Regreso esperado", fecha(v.get("fecha_regreso_esperada"))),
            )),
            *_equipos(v),
            *_firmas(v),
            d.Boton("Firmar el préstamo", _prestamo_url(url, v["folio"])),
        ),
    )


def entrega_autorizada(v: dict, url: str, con_adjunto: bool) -> d.Mensaje:
    quien = v.get("autorizo") or "Quien aprueba equipos"
    return d.Mensaje(
        asunto=f"Entrega autorizada: préstamo {v['folio']}",
        modulo=EQUIPOS,
        insignia="Entrega autorizada",
        tono="verde",
        titulo="La entrega de tu equipo quedó autorizada",
        previa=f"{quien} autorizó el préstamo {v['folio']}",
        bloques=(
            d.Saludo(f"Hola, {v['responsable']}:"),
            d.Parrafo(f"{quien} autorizó la entrega del préstamo."),
            d.Destacado("Folio", v["folio"], f"Regreso esperado: {fecha(v.get('fecha_regreso_esperada'))}"),
            *_equipos(v),
            d.Boton("Ver el préstamo", _prestamo_url(url, v["folio"])),
        ),
    )


def devolucion_registrada(v: dict, url: str, con_adjunto: bool) -> d.Mensaje:
    atraso = v.get("dias_atraso") or 0
    return d.Mensaje(
        asunto=f"Devolución por confirmar: préstamo {v['folio']}",
        modulo=EQUIPOS,
        insignia="Por confirmar",
        tono="naranja",
        titulo="Hay una devolución por confirmar",
        previa=f"{v['responsable']} · préstamo {v['folio']}",
        bloques=(
            d.Saludo(f"Hola, {v['destinatario_nombre']}:"),
            d.Parrafo("Se registró la devolución de un equipo. Falta revisarlo y confirmarla."),
            d.Destacado("Folio", v["folio"], f"Responsable: {v['responsable']}"),
            d.Datos(_pares(
                ("Registró", v.get("registro")),
                ("Regreso esperado", fecha(v.get("fecha_regreso_esperada"))),
                ("Regresó", fecha(v.get("fecha_regreso_real"))),
                ("Días de atraso", atraso if atraso > 0 else None),
            )),
            *_equipos(v),
            d.Boton("Revisar la devolución", _prestamo_url(url, v["folio"])),
        ),
    )


def prestamo_vencido(v: dict, url: str, con_adjunto: bool) -> d.Mensaje:
    dias = v.get("dias_atraso") or 1
    cuanto = "1 día" if dias == 1 else f"{dias} días"
    return d.Mensaje(
        asunto=f"Préstamo {v['folio']} vencido",
        modulo=EQUIPOS,
        insignia="Vencido",
        tono="rojo",
        titulo="Un préstamo de equipo ya venció",
        previa=f"El préstamo {v['folio']} lleva {cuanto} de atraso",
        bloques=(
            d.Saludo(f"Hola, {v['destinatario_nombre']}:"),
            d.Parrafo("La fecha de regreso ya pasó y la devolución no se ha registrado."),
            d.Destacado("Atraso", cuanto, f"Folio {v['folio']} · debía regresar el {fecha(v.get('fecha_regreso_esperada'))}"),
            d.Datos(_pares(("Responsable", v["responsable"]), ("Área", v.get("area")))),
            *_equipos(v),
            d.Aviso("Si el equipo ya regresó, registra la devolución en GOCreate.", "rojo"),
            d.Boton("Abrir el préstamo", _prestamo_url(url, v["folio"])),
        ),
    )


# ── Presupuestos ────────────────────────────────────────────────────────────


def ticket_pendiente(v: dict, url: str, con_adjunto: bool) -> d.Mensaje:
    monto = dinero(v.get("monto"))
    return d.Mensaje(
        asunto=f"Ticket por validar: {_linea(v['creador'], 80)} · {monto}",
        modulo=PRESUPUESTOS,
        insignia="Por validar",
        tono="naranja",
        titulo="Hay un ticket nuevo por validar",
        previa=f"{v['creador']} · {v.get('marca') or ''} · {monto}",
        bloques=(
            d.Parrafo(f"{v['creador']} tiene un ticket esperando aprobación."),
            d.Destacado("Monto", monto, v.get("marca") or ""),
            d.Datos(_pares(
                ("Creador", v["creador"]),
                ("Marca", v.get("marca")),
                ("Subió", v.get("subio")),
                ("Fecha", fecha(v.get("fecha"))),
                ("Notas", _linea(v.get("notas"))),
            )),
            d.Boton("Ir a validación", f"{url}/validacion"),
        ),
    )


def ticket_resuelto(v: dict, url: str, con_adjunto: bool) -> d.Mensaje:
    monto = dinero(v.get("monto"))
    aprobado = v.get("aprobado") is True
    estado = "aprobado" if aprobado else "rechazado"
    motivo = () if aprobado else (d.Aviso(f"Motivo del rechazo: {v.get('motivo') or 'sin especificar'}", "rojo"),)
    return d.Mensaje(
        asunto=f"Tu ticket de {monto} fue {estado}",
        modulo=PRESUPUESTOS,
        insignia=estado.capitalize(),
        tono="verde" if aprobado else "rojo",
        titulo=f"Tu ticket fue {estado}",
        previa=f"{v.get('marca') or ''} · {monto}",
        bloques=(
            d.Saludo(f"Hola, {v['creador']}:"),
            d.Parrafo(
                "Tu gasto quedó aprobado y ya cuenta en tu presupuesto."
                if aprobado
                else "Tu gasto no se aprobó, así que no descuenta de tu presupuesto."
            ),
            d.Destacado("Monto", monto, v.get("marca") or ""),
            d.Datos(_pares(
                ("Subido el", fecha(v.get("fecha"))),
                ("Revisó", v.get("reviso")),
                ("Notas", _linea(v.get("notas"))),
            )),
            *motivo,
            d.Boton("Ver mis tickets", f"{url}/gastos?ver=tickets"),
        ),
    )


# ── Cuentas ─────────────────────────────────────────────────────────────────


def _acceso(v: dict, url: str, *, asunto, insignia, titulo, texto, advertencia) -> d.Mensaje:
    return d.Mensaje(
        asunto=asunto,
        modulo=CUENTAS,
        insignia=insignia,
        tono="naranja",
        titulo=titulo,
        previa=texto,
        bloques=(
            d.Saludo(f"Hola, {v['nombre']}:"),
            d.Parrafo(texto),
            d.Credencial((("Usuario", v["usuario"]), ("Contraseña temporal", v["password"]))),
            d.Aviso(advertencia),
            d.Boton("Entrar a GOCreate", f"{url}/login"),
        ),
    )


def cuenta_creada(v: dict, url: str, con_adjunto: bool) -> d.Mensaje:
    return _acceso(
        v, url,
        asunto="Tu cuenta de GOCreate está lista",
        insignia="Cuenta nueva",
        titulo="Te damos la bienvenida a GOCreate",
        texto="Se creó tu cuenta. Estos son tus datos para entrar por primera vez.",
        advertencia="Al entrar se te pedirá cambiar la contraseña. No reenvíes este correo.",
    )


def clave_restablecida(v: dict, url: str, con_adjunto: bool) -> d.Mensaje:
    return _acceso(
        v, url,
        asunto="Tu contraseña de GOCreate se restableció",
        insignia="Seguridad",
        titulo="Tienes una contraseña temporal",
        texto="Un administrador restableció tu contraseña. Usa estos datos para entrar.",
        advertencia=(
            "Al entrar se te pedirá cambiarla. Si no esperabas este cambio, "
            "avisa a un administrador."
        ),
    )


def prueba(v: dict, url: str, con_adjunto: bool) -> d.Mensaje:
    return d.Mensaje(
        asunto="Correo de prueba de GOCreate",
        modulo="Administración",
        insignia="Prueba",
        tono="verde",
        titulo="El correo de GOCreate funciona",
        previa="Si lees esto, la conexión con Resend está bien.",
        bloques=(
            d.Parrafo("Si estás leyendo esto, la conexión con Resend está bien y los avisos se verán así."),
            d.Datos(_pares(
                ("Pidió la prueba", v.get("quien")),
                ("Remitente", v.get("remitente")),
                ("Modo de entrega", _MODOS.get(v.get("modo"), v.get("modo"))),
                ("Fecha", fecha(v.get("fecha"))),
            )),
            d.Boton("Abrir la configuración", f"{url}/administracion-sistema?tab=correo"),
        ),
    )


PLANTILLAS = {
    f.__name__: f
    for f in (
        prestamo_responsiva, prestamo_firma, entrega_autorizada, devolucion_registrada,
        prestamo_vencido, ticket_pendiente, ticket_resuelto, cuenta_creada,
        clave_restablecida, prueba,
    )
}


def construir(nombre: str, variables: dict, url: str, con_adjunto: bool = False) -> d.Mensaje:
    plantilla = PLANTILLAS.get(nombre)
    if plantilla is None:
        raise KeyError(f"No hay plantilla de correo '{nombre}'.")
    return plantilla(variables, url.rstrip("/"), con_adjunto)

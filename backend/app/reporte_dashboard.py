"""Reporte HTML del Dashboard de Presupuestos (reemplaza al PDF de reportlab).

Un solo archivo autocontenido pensado para COMPARTIR: los datos ya resueltos
(mismos schemas que ve la pantalla) se incrustan como JSON dentro de la
plantilla y el JS del propio archivo los pinta — el HTML nunca consulta la API
ni necesita sesión. Lo único externo son las fuentes de Google, con respaldo
de sistema si no hay internet.

El desglose gasto por gasto lleva sus comprobantes incrustados en el mismo
archivo (ver `reporte_comprobantes.py`).

NOMBRES DEL REPORTE (31/12/26, pedido de marketing; SOLO en esta exportación, la
app sigue igual): los tickets de creadores más los gastos generales de la app se
muestran juntos como «Caja chica» (los generales ahí se llaman «Otros gastos»), y
los gastos OPERATIVOS de la app se muestran como «Gastos generales». Las claves
internas no cambian: `cre` = tickets, `gen` = generales, `ope` = operativos.

Este módulo no toca la base de datos: recibe un diccionario con los datos ya
consultados (lo arma `routers/dashboard.py`) y devuelve el HTML como `str`.
El reporte muestra solo datos (31/12/26): sin alertas, notas ni frases
redactadas sobre ellos.

Seguridad: nombres de creadores/marcas y descripciones de gastos son texto
libre. El JSON se serializa con `<`, `>` y `&` escapados (nada puede cerrar el
`<script>` ni abrir un comentario HTML) y la plantilla escapa todo valor antes
de usar `innerHTML`.
"""

from __future__ import annotations

import base64
import html
import json
from datetime import date, datetime
from functools import lru_cache
from pathlib import Path
from typing import Optional

from .reporte_comprobantes import Comprobantes

__all__ = ["construir_datos", "generar_html"]

_PLANTILLA = Path(__file__).parent / "reporte_dashboard_plantilla.html"
_ASSETS = Path(__file__).parent / "reporte_assets"

# Marcador de la plantilla -> archivo en `reporte_assets/`. Se incrustan como
# base64 para que el HTML se vea igual en cualquier computadora, sin internet:
# fuentes (Nunito/Inter/JetBrains Mono, los mismos respaldos que usa la app
# mientras llegan Blauer Nue/Conthic). A propósito NO se incrustan imágenes:
# nada que pueda fallar al compartir el archivo por correo/chat/visores.
_RECURSOS = {
    "__F_NUNITO_700__": "nunito-latin-700-normal.woff2",
    "__F_NUNITO_800__": "nunito-latin-800-normal.woff2",
    "__F_INTER_400__": "inter-latin-400-normal.woff2",
    "__F_INTER_600__": "inter-latin-600-normal.woff2",
    "__F_MONO_500__": "jetbrains-mono-latin-500-normal.woff2",
}

MESES = [
    "enero", "febrero", "marzo", "abril", "mayo", "junio",
    "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre",
]
MESES_ABREV = [m[:3] for m in MESES]

_LABEL_PRIORIDAD = {"alta": "Alta", "media": "Media", "baja": "Baja"}

def _fecha_corta(d: date) -> str:
    return f"{d.day} {MESES_ABREV[d.month - 1]} {d.year}"


def _fecha_numerica(d: date) -> str:
    return f"{d.day:02d}/{d.month:02d}/{d.year}"


def _periodo_corto(start: Optional[date], end: Optional[date]) -> str:
    if start and end:
        if start == end:
            return _fecha_corta(start)
        if (start.year, start.month) == (end.year, end.month):
            return f"{start.day} – {end.day} {MESES_ABREV[end.month - 1]} {end.year}"
        return f"{_fecha_corta(start)} – {_fecha_corta(end)}"
    if start:
        return f"Desde {_fecha_corta(start)}"
    if end:
        return f"Hasta {_fecha_corta(end)}"
    return "Todo el histórico"


def _periodo_largo(start: Optional[date], end: Optional[date]) -> str:
    if start and end:
        return f"{_fecha_numerica(start)} – {_fecha_numerica(end)}"
    if start:
        return f"desde {_fecha_numerica(start)}"
    if end:
        return f"hasta {_fecha_numerica(end)}"
    return "todo el histórico"


def _titulo(start: Optional[date], periodo_unico) -> str:
    if periodo_unico and start:
        if periodo_unico[0] == "mes":
            return f"Presupuesto de {MESES[start.month - 1]} {start.year}"
        return f"Presupuesto {start.year}"
    return "Reporte de presupuesto"


def _nombres_cortos(nombres: list[str]) -> list[str]:
    """Primer nombre; si dos coinciden, dos palabras; si aún coinciden, completo."""
    def _palabras(n: str, k: int) -> str:
        return " ".join(n.split()[:k]) or n

    for k in (1, 2):
        cortos = [_palabras(n, k) for n in nombres]
        if len(set(cortos)) == len(cortos):
            return cortos
    return list(nombres)


def _delta(actual: float, anterior: float, label: str) -> Optional[dict]:
    """Texto de comparación ya redactado + dirección (para el color del pill)."""
    if anterior > 0:
        pct = (actual - anterior) / anterior * 100
        flecha = "▲" if pct >= 0 else "▼"
        return {
            "txt": f"{flecha} {abs(pct):.1f}% vs {label}",
            "dir": "up" if pct >= 0 else "down",
            "pct": pct,
        }
    if actual > 0:
        return {"txt": f"Nuevo · {label} $0", "dir": "new", "pct": None}
    return None


def _top_item(t) -> dict:
    return {
        "d": t.descripcion,
        "m": t.etiqueta,
        "f": _fecha_corta(t.fecha),
        "g": float(t.monto),
        "t": "gen" if t.tipo == "general" else "ope",
    }


def _detalle(detalle: dict, comprobantes: Comprobantes) -> dict:
    """Gastos uno por uno. `m`: marca o rubro; `c`/`cn`: creador; `p`:
    pendiente de aprobar (no cuenta en los totales); `a`: comprobantes."""
    def _item(g: dict) -> dict:
        item = {
            "f": _fecha_corta(g["fecha"]),
            "d": (g["descripcion"] or "").strip(),
            "g": g["monto"],
            "m": g["etiqueta"],
            "a": [comprobantes.agregar(ruta, mime) for ruta, mime in g["archivos"]],
        }
        if "creador_id" in g:
            item.update({"c": g["creador_id"], "cn": g["creador"], "p": g["pendiente"]})
        return item

    return {clave: [_item(g) for g in detalle.get(clave, [])] for clave in ("cre", "gen", "ope")}


def construir_datos(datos: dict, comprobantes: Optional[Comprobantes] = None) -> dict:
    """Arma el diccionario JSON-serializable que consume la plantilla."""
    summary = datos["summary"]
    kpi = datos["kpi"]
    op = datos["operational_dashboard"]
    comparacion = datos["period_comparison"]
    periodo_unico = datos.get("periodo_unico")
    start: Optional[date] = datos.get("start_date")
    end: Optional[date] = datos.get("end_date")
    generado: Optional[datetime] = datos.get("generated_at")

    cre_total = float(summary.total_spent)
    gen_total = float(sum(m.total for m in datos["general_expenses_monthly"]))
    gen_count = int(sum(m.count for m in datos["general_expenses_monthly"]))
    ope_total = float(op.total)
    ope_count = int(op.count)
    total = cre_total + gen_total + ope_total

    # ── Creadores: solo los que tuvieron actividad en el periodo ───────────
    usage = [c for c in datos["creator_usage"] if c.spent > 0 or c.pending > 0]
    usage.sort(key=lambda c: c.spent, reverse=True)
    cortos = _nombres_cortos([c.name for c in usage])
    creadores = [
        {
            "id": c.creator_id,
            "n": c.name,
            "short": cortos[i],
            "g": float(c.spent),
            "ciclo": float(c.initial_budget),
            "p": float(c.pending),
        }
        for i, c in enumerate(usage)
    ]

    marcas_cre = sorted(
        ({"n": b.brand_name, "g": float(b.total_spent), "p": _LABEL_PRIORIDAD.get(b.priority, b.priority)}
         for b in datos["brand_spend"] if b.total_spent > 0),
        key=lambda b: -b["g"],
    )
    gen_marcas = sorted(
        ({"n": b.brand_name, "g": float(b.total_spent), "p": _LABEL_PRIORIDAD.get(b.priority, b.priority)}
         for b in datos["general_expenses_by_brand"] if b.total_spent > 0),
        key=lambda b: -b["g"],
    )
    ope_rubros = sorted(
        ({"n": r.rubro_nombre, "g": float(r.total), "k": int(r.count)} for r in op.por_rubro if r.total > 0),
        key=lambda r: -r["g"],
    )

    top_all = [_top_item(t) for t in datos["top_expenses"]]
    gen_top = [_top_item(t) for t in datos["top_generales"]]
    ope_top = [_top_item(t) for t in datos["top_operativos"]]

    tpd = datos["tickets_per_day"]
    tickets_dia = [{"d": f"{t.day[8:10]}/{t.day[5:7]}", "n": int(t.count)} for t in tpd]
    tickets_total = sum(t["n"] for t in tickets_dia)
    if tickets_dia:
        pico = max(tickets_dia, key=lambda t: t["n"])
        tickets_sub = (
            f"{tickets_total} tickets en {len(tickets_dia)} "
            f"{'día' if len(tickets_dia) == 1 else 'días'}"
        )
    else:
        tickets_sub = "Sin tickets subidos en el periodo"

    # ── Comparación contra el periodo anterior (solo periodo único) ────────
    comp = None
    if comparacion.is_single_period and comparacion.anterior is not None and periodo_unico and start:
        tipo, cmp_start, cmp_end = periodo_unico
        label = MESES[cmp_start.month - 1] if tipo == "mes" else str(cmp_start.year)
        ant, act = comparacion.anterior, comparacion.actual
        items = {}
        for clave, a, p in (
            ("cre", act.total_spent, ant.total_spent),
            ("chica", act.total_spent + act.general_expenses_total, ant.total_spent + ant.general_expenses_total),
            ("gen", act.general_expenses_total, ant.general_expenses_total),
            ("ope", act.operational_expenses_total, ant.operational_expenses_total),
        ):
            d = _delta(a, p, label)
            items[clave] = {"a": float(a), "p": float(p), "txt": d["txt"] if d else None, "dir": d["dir"] if d else None,
                            "pct": d["pct"] if d else None}
        comp = {"label": label, "tipo": tipo, "items": items}

    comprobantes = comprobantes or Comprobantes()
    detalle = _detalle(datos.get("detalle") or {}, comprobantes)

    return {
        "detalle": detalle,
        "meta": {
            "titulo": _titulo(start, periodo_unico),
            "periodo": _periodo_corto(start, end),
            "periodo_largo": _periodo_largo(start, end),
            "generado": generado.strftime("%d/%m/%Y %H:%M") if generado else "—",
            "generado_por": datos.get("generated_by_name") or "",
        },
        "totales": {
            "cre": cre_total, "gen": gen_total, "ope": ope_total, "total": total,
            "gen_count": gen_count, "ope_count": ope_count,
            "tickets": int(summary.ticket_count),
            "tickets_pendientes": int(summary.pending_count),
            "pendiente_monto": float(summary.pending_total),
            "marcas_activas": int(summary.active_brands),
        },
        "ciclos": {
            "asignado": float(kpi.total_budget),
            "gastado": float(kpi.total_spent),
            "disponible": float(kpi.total_remaining),
            "creadores_activos": int(kpi.active_creators),
        },
        "comparacion": comp,
        "creadores": creadores,
        "marcas_cre": marcas_cre,
        "tickets_dia": tickets_dia,
        "tickets_sub": tickets_sub,
        "gen_marcas": gen_marcas,
        "gen_top": gen_top,
        "ope_rubros": ope_rubros,
        "ope_top": ope_top,
        "top_all": top_all,
    }


def _json_seguro(datos: dict) -> str:
    """JSON apto para incrustar dentro de `<script type="application/json">`:
    ASCII puro (también neutraliza U+2028/2029) y sin `<`, `>` ni `&` literales."""
    crudo = json.dumps(datos, ensure_ascii=True, separators=(",", ":"))
    return crudo.replace("<", "\\u003c").replace(">", "\\u003e").replace("&", "\\u0026")


@lru_cache(maxsize=None)
def _recurso_b64(nombre: str) -> str:
    """Base64 de un asset. Si el archivo falta no tumba el reporte: queda sin
    esa fuente (la tipografía cae a la siguiente de la pila)."""
    try:
        return base64.b64encode((_ASSETS / nombre).read_bytes()).decode("ascii")
    except OSError:
        return ""


@lru_cache(maxsize=1)
def _plantilla_con_recursos() -> str:
    texto = _PLANTILLA.read_text(encoding="utf-8")
    for marcador, nombre in _RECURSOS.items():
        texto = texto.replace(marcador, _recurso_b64(nombre))
    return texto


def generar_html(datos: dict) -> str:
    """HTML completo del reporte, en memoria (nunca escribe a disco). Los
    datos se sustituyen AL FINAL: así un texto libre que contenga un marcador
    (`__DATOS__`, `__F_INTER_400__`...) jamás se vuelve a interpretar."""
    comprobantes = Comprobantes()
    reporte = construir_datos(datos, comprobantes)
    titulo = f"{reporte['meta']['titulo']} · GOCreate"
    return (
        _plantilla_con_recursos()
        .replace("__TITULO__", html.escape(titulo))
        .replace("__COMPROBANTES__", comprobantes.bloques_html())
        .replace("__DATOS__", _json_seguro(reporte))
    )

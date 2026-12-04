"""El diseño de los correos: de una lista de bloques salen el HTML y el texto.

HTML con tablas y estilos en línea (lo que entienden Gmail, Outlook y los
clientes de teléfono), sin imágenes remotas ni hojas externas. Las plantillas
entregan **datos**, nunca marcado: todo se escapa aquí, así que un nombre o un
motivo escritos por una persona no pueden inyectar nada.
"""

from __future__ import annotations

import html
import re
from dataclasses import dataclass

__all__ = [
    "Saludo", "Parrafo", "Destacado", "Datos", "Lista", "Aviso", "Credencial", "Boton",
    "Mensaje", "a_html", "a_texto",
]

NARANJA = "#fb670b"
GRAFITO = "#262626"
GRIS = "#535353"
TENUE = "#74736c"
FONDO = "#ecebe0"
TARJETA = "#ffffff"
HUNDIDO = "#f6f5ee"
BORDE = "#e2e0d3"
TINTA = "#1d1d1b"
LETRA = "'Helvetica Neue', Helvetica, Arial, sans-serif"
MONO = "'JetBrains Mono', Consolas, 'Courier New', monospace"

# tono -> (fondo de la insignia, texto de la insignia, borde del aviso, fondo del aviso, texto del aviso)
TONOS = {
    "naranja": ("#fff0e5", "#a84300", NARANJA, "#fff5ec", "#5c2a05"),
    "verde": ("#e5f6ea", "#1b6e38", "#2f9e57", "#eef9f1", "#14502a"),
    "rojo": ("#fdeaea", "#a52222", "#d64545", "#fdf0f0", "#6e1818"),
    "neutro": ("#eeede5", "#454540", "#9a998f", HUNDIDO, "#33332f"),
}


# ── Bloques ─────────────────────────────────────────────────────────────────


@dataclass(frozen=True)
class Saludo:
    texto: str


@dataclass(frozen=True)
class Parrafo:
    texto: str


@dataclass(frozen=True)
class Destacado:
    """La cifra o el folio que se quiere ver de un vistazo."""

    etiqueta: str
    valor: str
    detalle: str = ""


@dataclass(frozen=True)
class Datos:
    pares: tuple[tuple[str, str], ...]


@dataclass(frozen=True)
class Lista:
    titulo: str
    elementos: tuple[str, ...]


@dataclass(frozen=True)
class Aviso:
    texto: str
    tono: str = "naranja"


@dataclass(frozen=True)
class Credencial:
    pares: tuple[tuple[str, str], ...]


@dataclass(frozen=True)
class Boton:
    etiqueta: str
    url: str


@dataclass(frozen=True)
class Mensaje:
    asunto: str
    modulo: str  # aparece en el encabezado
    insignia: str
    tono: str
    titulo: str
    bloques: tuple
    previa: str  # lo que el cliente muestra junto al asunto


# ── HTML ────────────────────────────────────────────────────────────────────


def _e(valor: object) -> str:
    return html.escape(str(valor), quote=True)


def _multilinea(valor: str) -> str:
    return _e(valor).replace("\n", "<br>")


def _es_web(url: str) -> bool:
    return bool(re.match(r"^https?://[^\s<>\"']+$", url or ""))


def _saludo(b: Saludo) -> str:
    return (
        f'<p class="t-main" style="margin:0 0 10px;font-family:{LETRA};font-size:16px;line-height:1.5;'
        f'font-weight:bold;color:{TINTA};">{_e(b.texto)}</p>'
    )


def _parrafo(b: Parrafo) -> str:
    return (
        f'<p class="t-body" style="margin:0 0 18px;font-family:{LETRA};font-size:15px;line-height:1.6;'
        f'color:{GRIS};">{_multilinea(b.texto)}</p>'
    )


def _destacado(b: Destacado) -> str:
    detalle = (
        f'<div class="t-muted" style="margin-top:4px;font-family:{LETRA};font-size:13px;line-height:1.4;'
        f'color:{TENUE};">{_e(b.detalle)}</div>'
        if b.detalle
        else ""
    )
    return (
        '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" '
        'style="margin:2px 0 20px;border-collapse:separate;"><tr>'
        f'<td class="bg-sunken ring" style="background:{HUNDIDO};border:1px solid {BORDE};border-left:5px solid {NARANJA};'
        'border-radius:12px;padding:16px 20px;">'
        f'<div class="t-muted" style="font-family:{LETRA};font-size:11px;letter-spacing:1.4px;'
        f'text-transform:uppercase;color:{TENUE};">{_e(b.etiqueta)}</div>'
        f'<div class="t-main figure" style="margin-top:4px;font-family:{MONO};font-size:28px;line-height:1.2;'
        f'font-weight:bold;color:{TINTA};word-break:break-word;">{_e(b.valor)}</div>'
        f"{detalle}</td></tr></table>"
    )


def _filas(pares, *, mono: bool = False) -> str:
    salida = []
    for i, (etiqueta, valor) in enumerate(pares):
        linea = "" if i == len(pares) - 1 else f"border-bottom:1px solid {BORDE};"
        salida.append(
            "<tr>"
            f'<td class="t-muted line stack" style="padding:11px 16px;{linea}font-family:{LETRA};font-size:13px;'
            f'color:{TENUE};width:36%;vertical-align:top;">{_e(etiqueta)}</td>'
            f'<td class="t-main line stack" style="padding:11px 16px;{linea}font-family:{MONO if mono else LETRA};'
            f'font-size:{16 if mono else 14}px;font-weight:bold;color:{TINTA};vertical-align:top;'
            f'word-break:break-word;">{_multilinea(valor)}</td>'
            "</tr>"
        )
    return "".join(salida)


def _datos(b: Datos) -> str:
    return (
        '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" class="line" '
        f'style="margin:0 0 20px;border:1px solid {BORDE};border-radius:12px;border-collapse:separate;">'
        f"{_filas(b.pares)}</table>"
    )


def _credencial(b: Credencial) -> str:
    return (
        '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" class="bg-sunken line" '
        f'style="margin:0 0 20px;background:{HUNDIDO};border:1px dashed {NARANJA};border-radius:12px;'
        'border-collapse:separate;">'
        f"{_filas(b.pares, mono=True)}</table>"
    )


def _lista(b: Lista) -> str:
    filas = "".join(
        "<tr>"
        f'<td width="14" style="padding:7px 0 7px 2px;vertical-align:top;font-family:{LETRA};font-size:15px;'
        f'color:{NARANJA};">&#9679;</td>'
        f'<td class="t-body" style="padding:7px 0 7px 8px;font-family:{LETRA};font-size:14px;line-height:1.5;'
        f'color:{GRIS};">{_e(elemento)}</td></tr>'
        for elemento in b.elementos
    )
    return (
        f'<p class="t-muted" style="margin:0 0 4px;font-family:{LETRA};font-size:11px;letter-spacing:1.4px;'
        f'text-transform:uppercase;color:{TENUE};">{_e(b.titulo)}</p>'
        '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" '
        f'style="margin:0 0 20px;">{filas}</table>'
    )


def _aviso(b: Aviso) -> str:
    _, _, borde, fondo, texto = TONOS.get(b.tono, TONOS["neutro"])
    return (
        '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" '
        'style="margin:0 0 20px;"><tr>'
        f'<td style="background:{fondo};border-left:4px solid {borde};border-radius:8px;padding:13px 16px;'
        f'font-family:{LETRA};font-size:13px;line-height:1.55;color:{texto};">{_multilinea(b.texto)}</td>'
        "</tr></table>"
    )


def _boton(b: Boton) -> str:
    if not _es_web(b.url):
        return _parrafo(Parrafo(f"{b.etiqueta}: {b.url}"))
    url = _e(b.url)
    return (
        '<table role="presentation" cellpadding="0" cellspacing="0" border="0" class="btn" '
        'style="margin:6px 0 10px;"><tr>'
        f'<td align="center" bgcolor="{NARANJA}" style="background:{NARANJA};border-radius:999px;">'
        f'<a href="{url}" style="display:inline-block;padding:14px 32px;font-family:{LETRA};font-size:15px;'
        f'font-weight:bold;color:#ffffff;text-decoration:none;border-radius:999px;">{_e(b.etiqueta)}&nbsp;&rarr;</a>'
        "</td></tr></table>"
        f'<p class="t-muted" style="margin:0 0 12px;font-family:{LETRA};font-size:12px;line-height:1.5;'
        f'color:{TENUE};">Si el botón no abre, copia esta dirección en tu navegador:<br>'
        f'<a class="t-muted" href="{url}" style="color:{TENUE};word-break:break-all;">{url}</a></p>'
    )


_DIBUJO = {
    Saludo: _saludo,
    Parrafo: _parrafo,
    Destacado: _destacado,
    Datos: _datos,
    Lista: _lista,
    Aviso: _aviso,
    Credencial: _credencial,
    Boton: _boton,
}


def a_html(m: Mensaje, url_base: str, nota_de_prueba: str = "") -> str:
    fondo_insignia, texto_insignia, *_ = TONOS.get(m.tono, TONOS["neutro"])
    cuerpo = "".join(_DIBUJO[type(b)](b) for b in m.bloques)
    prueba = _aviso(Aviso(nota_de_prueba, "naranja")) if nota_de_prueba else ""
    base = _e(url_base)
    enlace_base = (
        f'<a class="t-muted" href="{base}" style="color:{TENUE};text-decoration:underline;">{base}</a>'
        if _es_web(url_base)
        else base
    )
    return (
        '<!doctype html><html lang="es"><head><meta charset="utf-8">'
        '<meta name="viewport" content="width=device-width,initial-scale=1">'
        '<meta name="color-scheme" content="light dark"><meta name="supported-color-schemes" content="light dark">'
        f"<title>{_e(m.asunto)}</title><style>"
        "@media only screen and (max-width:620px){.wrap{width:100%!important}.pad{padding:24px 18px!important}"
        ".h1{font-size:21px!important}.figure{font-size:23px!important}"
        ".stack{display:block!important;width:auto!important}td.stack.t-muted{border-bottom:0!important;"
        "padding-bottom:0!important}}"
        "@media (prefers-color-scheme:dark){.bg-page{background:#161616!important}"
        ".bg-card{background:#222222!important}.bg-sunken{background:#2c2c2c!important}"
        ".line{border-color:#3d3d3d!important}.t-main{color:#f6f5ee!important}"
        ".ring{border-top-color:#3d3d3d!important;border-right-color:#3d3d3d!important;"
        "border-bottom-color:#3d3d3d!important}"
        ".t-body{color:#d6d5cc!important}.t-muted{color:#a9a89f!important}}"
        "</style></head>"
        f'<body class="bg-page" style="margin:0;padding:0;background:{FONDO};">'
        f'<div style="display:none;max-height:0;overflow:hidden;opacity:0;font-size:1px;line-height:1px;'
        f'color:{FONDO};">{_e(m.previa)}</div>'
        f'<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" class="bg-page" '
        f'style="background:{FONDO};"><tr><td align="center" style="padding:28px 12px;">'
        '<table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" class="wrap" '
        'style="width:600px;max-width:600px;">'
        # Encabezado de marca
        f'<tr><td bgcolor="{GRAFITO}" style="background:{GRAFITO};border-radius:18px 18px 0 0;padding:22px 32px;">'
        '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>'
        f'<td style="font-family:{LETRA};font-size:23px;font-weight:bold;letter-spacing:.3px;">'
        f'<span style="color:{NARANJA};">GO</span><span style="color:#ffffff;">Create</span></td>'
        f'<td align="right" style="font-family:{LETRA};font-size:11px;letter-spacing:1.2px;'
        f'text-transform:uppercase;color:#c5c5c5;">{_e(m.modulo)}</td>'
        "</tr></table></td></tr>"
        f'<tr><td bgcolor="{NARANJA}" style="background:{NARANJA};height:4px;line-height:4px;font-size:0;">&nbsp;</td></tr>'
        # Contenido
        f'<tr><td class="bg-card pad" style="background:{TARJETA};padding:30px 32px 22px;">'
        f"{prueba}"
        f'<span style="display:inline-block;padding:5px 12px;border-radius:999px;background:{fondo_insignia};'
        f'font-family:{LETRA};font-size:11px;font-weight:bold;letter-spacing:1px;text-transform:uppercase;'
        f'color:{texto_insignia};">{_e(m.insignia)}</span>'
        f'<h1 class="h1 t-main" style="margin:14px 0 20px;font-family:{LETRA};font-size:25px;line-height:1.25;'
        f'color:{TINTA};">{_e(m.titulo)}</h1>'
        f"{cuerpo}</td></tr>"
        # Pie
        f'<tr><td class="bg-sunken pad line" style="background:{HUNDIDO};border-top:1px solid {BORDE};'
        'border-radius:0 0 18px 18px;padding:18px 32px;">'
        f'<p class="t-muted" style="margin:0;font-family:{LETRA};font-size:12px;line-height:1.6;color:{TENUE};">'
        "<strong>GOCreate</strong> &middot; Plataforma de marketing de Grupo Ortiz<br>"
        f"Mensaje automático enviado desde {enlace_base}</p>"
        "</td></tr></table></td></tr></table></body></html>"
    )


# ── Texto plano ─────────────────────────────────────────────────────────────


def _texto_de(b) -> str:
    if isinstance(b, (Saludo, Parrafo, Aviso)):
        return b.texto
    if isinstance(b, Destacado):
        return f"{b.etiqueta}: {b.valor}" + (f"\n{b.detalle}" if b.detalle else "")
    if isinstance(b, (Datos, Credencial)):
        return "\n".join(f"{etiqueta}: {valor}" for etiqueta, valor in b.pares)
    if isinstance(b, Lista):
        return f"{b.titulo}:\n" + "\n".join(f"  - {e}" for e in b.elementos)
    return f"{b.etiqueta}: {b.url}"


def a_texto(m: Mensaje, url_base: str, nota_de_prueba: str = "") -> str:
    partes = [nota_de_prueba] if nota_de_prueba else []
    partes.append(m.titulo)
    partes.extend(_texto_de(b) for b in m.bloques)
    partes.append(f"--\nGOCreate · Plataforma de marketing de Grupo Ortiz\n{url_base}")
    return "\n\n".join(partes) + "\n"

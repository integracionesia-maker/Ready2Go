"""Entrega por la API de Resend, con la biblioteca estándar.

La llave viaja solo en el encabezado, la URL es fija, no se siguen redirecciones
y cada petición lleva la clave de idempotencia del mensaje: reintentar después
de un corte no manda dos correos.
"""

from __future__ import annotations

import base64
import json
import re
import urllib.error
import urllib.request
from dataclasses import dataclass

__all__ = ["URL", "Correo", "ErrorTransitorio", "ErrorPermanente", "enviar", "limpiar_error"]

URL = "https://api.resend.com/emails"
ESPERA_MAXIMA = 20  # segundos
_AGENTE = "GOCreate/1.0"
_DIRECCION = re.compile(r"[^\s<>\"'(),;:]+@[^\s<>\"'(),;:]+")


class ErrorTransitorio(Exception):
    """Vale la pena reintentar: red, límite de envío, caída o llave por corregir."""


class ErrorPermanente(Exception):
    """El mensaje tal como está no va a salir."""


@dataclass(frozen=True)
class Correo:
    remitente: str  # "Nombre <dirección>"
    destinatario: str
    asunto: str
    html: str
    texto: str
    clave: str
    responder_a: str = ""
    copia_oculta: str = ""
    adjuntos: tuple[tuple[str, bytes], ...] = ()


def limpiar_error(texto: str) -> str:
    """El proveedor repite direcciones en sus errores: no se guardan."""
    return _DIRECCION.sub("[correo]", texto or "")[:500]


class _SinRedirecciones(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):  # noqa: D102
        return None


def _abrir(peticion: urllib.request.Request):
    """Punto único de salida a la red (las pruebas lo sustituyen)."""
    return urllib.request.build_opener(_SinRedirecciones).open(peticion, timeout=ESPERA_MAXIMA)


def _cuerpo(correo: Correo) -> dict:
    datos: dict = {
        "from": correo.remitente,
        "to": [correo.destinatario],
        "subject": correo.asunto,
        "html": correo.html,
        "text": correo.texto,
    }
    if correo.responder_a:
        datos["reply_to"] = correo.responder_a
    if correo.copia_oculta and correo.copia_oculta.lower() != correo.destinatario.lower():
        datos["bcc"] = [correo.copia_oculta]
    if correo.adjuntos:
        datos["attachments"] = [
            {"filename": nombre, "content": base64.b64encode(contenido).decode("ascii")}
            for nombre, contenido in correo.adjuntos
        ]
    return datos


def _error_http(exc: urllib.error.HTTPError) -> Exception:
    try:
        cuerpo = json.loads(exc.read().decode("utf-8", "replace"))
        nombre, mensaje = str(cuerpo.get("name", "")), str(cuerpo.get("message", ""))
    except (ValueError, OSError, AttributeError):
        nombre, mensaje = "", ""
    detalle = limpiar_error(f"Resend {exc.code} {nombre}: {mensaje}".strip(" :"))

    if exc.code in (401, 403, 429) or exc.code >= 500 or nombre == "concurrent_idempotent_requests":
        return ErrorTransitorio(detalle)
    if nombre == "invalid_idempotent_request":
        return ErrorPermanente(
            "Resend ya había recibido una versión de este correo; revísalo en su panel."
        )
    return ErrorPermanente(detalle)


def enviar(api_key: str, correo: Correo) -> str:
    """Devuelve el id del mensaje en Resend, o levanta uno de los dos errores."""
    peticion = urllib.request.Request(
        URL,
        data=json.dumps(_cuerpo(correo)).encode("utf-8"),
        method="POST",
        headers={
            "Authorization": f"Bearer {api_key}",
            "Content-Type": "application/json",
            "Accept": "application/json",
            "User-Agent": _AGENTE,
            "Idempotency-Key": correo.clave[:256],
        },
    )
    try:
        with _abrir(peticion) as respuesta:
            crudo = respuesta.read()
    except urllib.error.HTTPError as exc:
        raise _error_http(exc) from None
    except (urllib.error.URLError, TimeoutError, OSError) as exc:
        raise ErrorTransitorio(limpiar_error(f"Sin conexión con Resend: {exc}")) from None
    except ValueError as exc:
        # Llave con caracteres que no caben en un encabezado: no incluirla.
        raise ErrorPermanente(f"La petición no se pudo armar ({type(exc).__name__}).") from None

    try:
        return str(json.loads(crudo.decode("utf-8")).get("id", ""))
    except (ValueError, UnicodeError, AttributeError):
        return ""

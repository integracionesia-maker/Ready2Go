"""Encabezados de caché de los archivos del frontend (04/12/2026, actualización automática de la app).

Sin `Cache-Control`, el navegador decide solo cuánto guardar un archivo («caché heurística»), y Cloudflare, que está delante de gocreate.mx, le pone horas a los estáticos: quien
volvía a GOCreate después de un despliegue podía seguir con la versión anterior hasta recargar a mano. Reglas (adaptadas de las de Radar, `go_radar/backend/app/core/static_cache.py`):

- `assets/*` (nombres con huella del contenido: un archivo nuevo tiene otro nombre): se guardan un año, sin revalidar.
- `version.json` (lo que la app abierta consulta para saber si hay una versión nueva) y `historial-versiones.json`: nunca se guardan.
- `index.html` (también cuando es la respuesta de una ruta del cliente), `sw.js`, el manifiesto y la pantalla sin conexión: se guardan, pero SIEMPRE se revalidan (`no-cache`: si no
  cambió, el servidor contesta 304 sin mandar el archivo).
- Lo demás (íconos, imágenes): una hora.
"""

from starlette.staticfiles import StaticFiles

NO_STORE = "no-store"
REVALIDATE = "no-cache"
IMMUTABLE = "public, max-age=31536000, immutable"
SHORT = "public, max-age=3600"

_NEVER_STORED = {"version.json", "historial-versiones.json"}
_REVALIDATED_FILES = {"sw.js", "manifest.webmanifest", "sin-conexion.html", "index.html"}


def cache_control_for(path: str, *, is_file: bool = True) -> str:
    """El `Cache-Control` de lo que se sirve en `path` (relativo a `frontend/dist`).

    `is_file=False`: no hay archivo con ese nombre y se responde `index.html` (ruta del cliente).
    """
    limpio = (path or "").lstrip("/")
    if not is_file:
        return REVALIDATE
    if limpio in _NEVER_STORED:
        return NO_STORE
    if limpio.startswith("assets/"):
        return IMMUTABLE
    if limpio in _REVALIDATED_FILES or limpio.endswith(".html"):
        return REVALIDATE
    return SHORT


class AssetsStaticFiles(StaticFiles):
    """`StaticFiles` para `/assets`: sus archivos llevan la huella del contenido en el nombre, así que se pueden guardar un año."""

    async def get_response(self, path, scope):
        respuesta = await super().get_response(path, scope)
        if respuesta.status_code in (200, 304):
            respuesta.headers["Cache-Control"] = IMMUTABLE
        return respuesta

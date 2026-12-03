"""Comprobantes que viajan DENTRO del reporte HTML del dashboard.

El reporte se comparte con personas sin cuenta (dirección), así que cada
comprobante se incrusta en el propio archivo como un bloque base64 aparte del
JSON de datos; el JS de la plantilla lo decodifica solo cuando se abre.

Las fotos se reducen y recomprimen para que el archivo no se dispare de peso;
los PDF van tal cual. Un comprobante que no está en disco, o que ya no cabe en
el tope total, no tumba el reporte: queda marcado como no disponible.
"""

from __future__ import annotations

import base64
import io
from pathlib import Path
from typing import Optional

from PIL import Image, ImageOps

__all__ = ["Comprobantes"]

_LADO_MAXIMO = 1600  # px; un ticket fotografiado sigue siendo legible
_CALIDAD_JPEG = 75
# Tope de bytes (antes del base64) de todos los comprobantes juntos: un reporte
# de "todo el histórico" crece sin límite y dejaría de abrirse o compartirse.
LIMITE_TOTAL = 80 * 1024 * 1024

# Único contenido que el navegador debe interpretar. Cualquier otro tipo se
# ofrece solo como descarga (un blob con tipo HTML ejecutaría código).
_IMAGENES = {"image/jpeg": "jpg", "image/jpg": "jpg", "image/png": "png"}
_PDF = "application/pdf"


def _reducir_imagen(crudo: bytes) -> Optional[bytes]:
    """JPEG reducido, o None si no se pudo o no ahorra espacio."""
    try:
        with Image.open(io.BytesIO(crudo)) as original:
            imagen = ImageOps.exif_transpose(original)
            imagen.thumbnail((_LADO_MAXIMO, _LADO_MAXIMO))
            if imagen.mode in ("RGBA", "LA", "P"):
                # Transparencia sobre blanco: en JPEG quedaría negra.
                imagen = imagen.convert("RGBA")
                fondo = Image.new("RGB", imagen.size, "white")
                fondo.paste(imagen, mask=imagen.getchannel("A"))
                imagen = fondo
            salida = io.BytesIO()
            imagen.convert("RGB").save(salida, "JPEG", quality=_CALIDAD_JPEG, optimize=True)
    except Exception:  # noqa: BLE001 — una foto rara va tal cual, sin tumbar el reporte
        return None
    reducida = salida.getvalue()
    return reducida if len(reducida) < len(crudo) else None


class Comprobantes:
    """Junta los archivos de un reporte. `agregar` devuelve lo que el JSON
    necesita saber de cada uno; `bloques_html` el contenido incrustado."""

    def __init__(self, limite: int = LIMITE_TOTAL):
        self._limite = limite
        self._bytes = 0
        self._bloques: list[str] = []
        self.faltantes = 0
        self.omitidos = 0

    @property
    def incluidos(self) -> int:
        return len(self._bloques)

    def agregar(self, ruta: str, mime: str) -> dict:
        """`k`: img | pdf | otro. Con `id` el archivo va incrustado; sin él,
        `e` dice por qué: "falta" (no está en disco) o "peso" (no cupo)."""
        mime = (mime or "").lower()
        tipo = "img" if mime in _IMAGENES else "pdf" if mime == _PDF else "otro"
        try:
            crudo = Path(ruta).read_bytes()
        except OSError:
            self.faltantes += 1
            return {"k": tipo, "e": "falta"}

        extension = _IMAGENES.get(mime, "pdf" if mime == _PDF else "bin")
        if tipo == "img":
            reducida = _reducir_imagen(crudo)
            if reducida is not None:
                crudo, mime, extension = reducida, "image/jpeg", "jpg"
            elif mime == "image/jpg":
                mime = "image/jpeg"
        elif tipo == "otro":
            mime = "application/octet-stream"

        if self._bytes + len(crudo) > self._limite:
            self.omitidos += 1
            return {"k": tipo, "e": "peso"}
        self._bytes += len(crudo)

        identificador = f"cp{len(self._bloques)}"
        contenido = base64.b64encode(crudo).decode("ascii")
        self._bloques.append(f'<script type="text/plain" id="{identificador}">{contenido}</script>')
        return {"k": tipo, "id": identificador, "mime": mime, "ext": extension}

    def bloques_html(self) -> str:
        return "\n".join(self._bloques)

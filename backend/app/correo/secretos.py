"""Cifrado en reposo de la API key y de las variables con contraseñas.

La clave Fernet sale de `JWT_SECRET_KEY` con un prefijo propio de este uso. Si
ese secreto cambia, lo cifrado deja de poder leerse: la pantalla pide volver a
capturar la llave.
"""

from __future__ import annotations

import base64
import hashlib

from cryptography.fernet import Fernet, InvalidToken

from .. import security

__all__ = ["cifrar", "descifrar"]

_PREFIJO = b"gocreate-correo-v1:"


def _fernet() -> Fernet:
    semilla = hashlib.sha256(_PREFIJO + security._jwt_secret().encode("utf-8")).digest()
    return Fernet(base64.urlsafe_b64encode(semilla))


def cifrar(texto: str) -> str:
    return _fernet().encrypt(texto.encode("utf-8")).decode("ascii")


def descifrar(cifrado: str) -> str | None:
    """None si no se puede leer (otro secreto o dato dañado)."""
    try:
        return _fernet().decrypt(cifrado.encode("ascii")).decode("utf-8")
    except (InvalidToken, ValueError, UnicodeError):
        return None

"""Tablas del correo: la configuración editable y la bandeja de salida.

Las dos las crea `Base.metadata.create_all` al arrancar; no llevan migración.
La tabla anterior (`notification_log`, SMTP) se conserva como historial.
"""

from __future__ import annotations

from datetime import datetime, timezone

from sqlalchemy import Boolean, Column, DateTime, Index, Integer, String, Text

from .database import Base

__all__ = ["ConfiguracionCorreo", "MensajeSalida"]


def _ahora() -> datetime:
    return datetime.now(timezone.utc).replace(tzinfo=None)


class ConfiguracionCorreo(Base):
    """Fila única (id=1). Lo que esté aquí manda sobre las variables de entorno."""

    __tablename__ = "configuracion_correo"

    id = Column(Integer, primary_key=True)
    api_key_cifrada = Column(Text, nullable=True)
    remitente = Column(String(255), nullable=True)
    nombre_remitente = Column(String(120), nullable=True)
    responder_a = Column(String(255), nullable=True)
    copia_oculta = Column(String(255), nullable=True)
    url_publica = Column(String(255), nullable=True)
    modo = Column(String(20), nullable=True)  # simulado | prueba | produccion
    permitidos = Column(Text, nullable=True)  # destinatarios válidos en modo prueba
    avisos_tickets = Column(Text, nullable=True)  # quién recibe "hay un ticket pendiente"
    avisos_apagados = Column(Text, nullable=True)  # claves de aviso separadas por coma
    actualizado_por_user_id = Column(Integer, nullable=True)
    actualizado_en = Column(DateTime, nullable=True)


class MensajeSalida(Base):
    """Un correo por enviar o ya resuelto. `clave` es la idempotencia: la misma
    ocasión nunca produce dos correos, y viaja a Resend como `Idempotency-Key`."""

    __tablename__ = "mensaje_salida"

    id = Column(Integer, primary_key=True, autoincrement=True)
    clave = Column(String(200), nullable=False, unique=True)
    plantilla = Column(String(50), nullable=False)
    aviso = Column(String(40), nullable=False)
    destinatario = Column(String(255), nullable=False)
    asunto = Column(String(255), nullable=True)
    # JSON con los datos de la plantilla; cifrado si lleva una contraseña y
    # vaciado cuando el mensaje llega a un estado final.
    variables = Column(Text, nullable=True)
    sensible = Column(Boolean, nullable=False, default=False)
    estado = Column(String(20), nullable=False, default="pendiente")
    entrega = Column(String(20), nullable=True)  # modo con el que se resolvió
    intentos = Column(Integer, nullable=False, default=0)
    programado_para = Column(DateTime, nullable=False, default=_ahora)
    ultimo_error = Column(Text, nullable=True)
    proveedor_id = Column(String(100), nullable=True)
    creado_en = Column(DateTime, nullable=False, default=_ahora)
    enviado_en = Column(DateTime, nullable=True)

    __table_args__ = (Index("ix_mensaje_salida_estado", "estado", "programado_para"),)

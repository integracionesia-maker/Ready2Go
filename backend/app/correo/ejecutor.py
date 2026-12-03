"""El proceso de fondo que vacía la bandeja y revisa los préstamos vencidos.

Corre dentro de la app (un solo proceso de uvicorn). `EMAIL_EJECUTOR=false` lo
apaga, que es como corren las pruebas.
"""

from __future__ import annotations

import asyncio
import logging
import os
import time

from . import avisos, bandeja

log = logging.getLogger("gocreate.correo")

__all__ = ["iniciar", "detener"]

INTERVALO = 20  # segundos entre vueltas si nadie lo despierta
CADA_VENCIDOS = 3600


async def _ciclo(despertar: asyncio.Event) -> None:
    try:
        await asyncio.to_thread(bandeja.recuperar_interrumpidos)
    except Exception:  # noqa: BLE001
        log.exception("No se pudo recuperar la bandeja al arrancar")
    ultima_revision = None
    while True:
        try:
            if ultima_revision is None or time.monotonic() - ultima_revision >= CADA_VENCIDOS:
                ultima_revision = time.monotonic()
                await asyncio.to_thread(avisos.revisar_vencidos)
            await asyncio.to_thread(bandeja.procesar_pendientes)
        except Exception:  # noqa: BLE001
            log.exception("Falló una vuelta del correo")
        try:
            await asyncio.wait_for(despertar.wait(), INTERVALO)
        except asyncio.TimeoutError:
            pass
        despertar.clear()


def iniciar() -> asyncio.Task | None:
    if os.getenv("EMAIL_EJECUTOR", "true").strip().lower() in ("0", "false", "no", "off"):
        return None
    bucle = asyncio.get_running_loop()
    despertar = asyncio.Event()

    def _despertar() -> None:
        # `encolar` corre en los hilos de las peticiones.
        if not bucle.is_closed():
            bucle.call_soon_threadsafe(despertar.set)

    bandeja.al_encolar = _despertar
    return bucle.create_task(_ciclo(despertar))


async def detener(tarea: asyncio.Task | None) -> None:
    bandeja.al_encolar = None
    if tarea is None:
        return
    tarea.cancel()
    try:
        await tarea
    except asyncio.CancelledError:
        pass

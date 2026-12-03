"""Migración idempotente: retira los ciclos de presupuesto duplicados VACÍOS y
crea el índice único (creator_id, start_date) en `budget_cycles`.

Los duplicados salieron de dos peticiones simultáneas que creaban el mismo
ciclo (ver docs/presupuestos/presupuestos-y-validacion.md §2.3).

Ejecutar desde `backend/`:
    python migrate_ciclos_duplicados.py --simular   # solo informa, no escribe
    python migrate_ciclos_duplicados.py

Qué borra: de cada grupo de ciclos idénticos (mismo creador, inicio, fin y
periodicidad) solo los que no tienen ningún ticket (ni borrado) y `spent` en 0.
Se conserva el que tiene movimiento; si ninguno lo tiene, el de id menor.
Nunca mueve tickets ni cambia montos. Si quedan dos ciclos con el mismo creador
e inicio (ambos con movimiento, o con distinto fin), no crea el índice, lo
informa y sale con código 1 para revisarlo a mano.

Los traslapes con distinto inicio (cambios antiguos de periodicidad) se dejan
como están: son historial y no violan el índice.
"""

import sys

from app.database import engine

INDICE = "ux_budget_cycles_creator_start"


def _ciclos(conn) -> list:
    filas = conn.exec_driver_sql(
        """SELECT c.id, c.creator_id, c.period_type, c.start_date, c.end_date,
                  c.amount, c.spent,
                  (SELECT COUNT(*) FROM tickets t WHERE t.budget_cycle_id = c.id) AS tickets
           FROM budget_cycles c ORDER BY c.creator_id, c.start_date, c.id"""
    )
    return [dict(f._mapping) for f in filas]


def _con_movimiento(ciclo: dict) -> bool:
    return ciclo["tickets"] > 0 or abs(ciclo["spent"]) > 0.005


def _duplicados_vacios(ciclos: list) -> list:
    """(sobrante, conservado) por cada ciclo vacío que repite a otro idéntico."""
    grupos = {}
    for c in ciclos:
        clave = (c["creator_id"], c["period_type"], c["start_date"], c["end_date"])
        grupos.setdefault(clave, []).append(c)

    sobrantes = []
    for grupo in grupos.values():
        if len(grupo) < 2:
            continue
        conservado = next((c for c in grupo if _con_movimiento(c)), grupo[0])
        sobrantes += [
            (c, conservado) for c in grupo if c is not conservado and not _con_movimiento(c)
        ]
    return sobrantes


def migrar(motor=engine, simular: bool = False) -> bool:
    """Devuelve True si la base queda (o quedaría) con el índice único."""
    with motor.connect() as conn:
        # Bloquea a otros escritores entre la lectura y el borrado: la app puede
        # seguir encendida mientras corre.
        if not simular:
            conn.exec_driver_sql("BEGIN IMMEDIATE")

        ciclos = _ciclos(conn)
        sobrantes = _duplicados_vacios(ciclos)
        for sobrante, conservado in sobrantes:
            nota = ""
            if sobrante["amount"] != conservado["amount"]:
                nota = f" (OJO: montos distintos, {sobrante['amount']} vs {conservado['amount']})"
            print(
                f"  - ciclo {sobrante['id']} (creador {sobrante['creator_id']}, "
                f"{sobrante['start_date']} a {sobrante['end_date']}) vacío y repetido; "
                f"se conserva {conservado['id']}{nota}"
            )
        print(f"Duplicados vacíos: {len(sobrantes)}")

        borrados = {s["id"] for s, _ in sobrantes}
        por_inicio = {}
        for c in ciclos:
            if c["id"] not in borrados:
                por_inicio.setdefault((c["creator_id"], c["start_date"]), []).append(c["id"])
        conflictos = {k: v for k, v in por_inicio.items() if len(v) > 1}

        if not simular:
            for ciclo_id in sorted(borrados):
                conn.exec_driver_sql("DELETE FROM budget_cycles WHERE id = ?", (ciclo_id,))
            if not conflictos:
                conn.exec_driver_sql(
                    f"CREATE UNIQUE INDEX IF NOT EXISTS {INDICE} "
                    "ON budget_cycles (creator_id, start_date)"
                )
            conn.commit()

    for (creador, inicio), ids in conflictos.items():
        print(f"  ! creador {creador}, inicio {inicio}: ciclos {ids} requieren revisión manual")
    if conflictos:
        print("No se creó el índice único.")
        return False
    print("Simulación: no se escribió nada." if simular else f"Índice {INDICE} listo.")
    return True


if __name__ == "__main__":
    sys.exit(0 if migrar(simular="--simular" in sys.argv[1:]) else 1)

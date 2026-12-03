"""Un creador no puede acabar con ciclos duplicados ni traslapados: peticiones
simultáneas, otro proceso, cambio de periodicidad y limpieza de lo ya duplicado."""

import threading
import time
from datetime import date

import pytest
from sqlalchemy.exc import IntegrityError

import migrate_ciclos_duplicados as migracion
from app import crud, models
from app.database import SessionLocal, engine

from .conftest import make_brand, make_creator


def _ciclo(creator_id, inicio, fin, *, tipo="mensual", amount=1000.0, spent=0.0):
    return models.BudgetCycle(
        creator_id=creator_id, period_type=tipo, amount=amount, spent=spent,
        start_date=inicio, end_date=fin,
    )


def _sin_traslapes(ciclos):
    ordenados = sorted(ciclos, key=lambda c: c.start_date)
    return all(a.end_date < b.start_date for a, b in zip(ordenados, ordenados[1:]))


def test_peticiones_simultaneas_crean_un_solo_ciclo(db, monkeypatch):
    creator_id = make_creator(db, name="D1").id
    original = crud._create_cycles_until
    creaciones = []

    def lento(*args, **kwargs):
        creaciones.append(1)
        time.sleep(0.05)  # ensancha la ventana entre consultar e insertar
        return original(*args, **kwargs)

    monkeypatch.setattr(crud, "_create_cycles_until", lento)
    barrera = threading.Barrier(6)
    ids, errores = [], []

    def peticion():
        sesion = SessionLocal()
        try:
            creator = crud.get_creator(sesion, creator_id)
            barrera.wait(timeout=10)
            ids.append(crud.get_or_create_cycle_for_date(sesion, creator, date(2026, 7, 16)).id)
        except Exception as exc:  # noqa: BLE001
            errores.append(exc)
        finally:
            sesion.close()

    hilos = [threading.Thread(target=peticion) for _ in range(6)]
    for h in hilos:
        h.start()
    for h in hilos:
        h.join(timeout=30)

    assert errores == []
    assert len(ids) == 6 and len(set(ids)) == 1
    assert len(creaciones) == 1  # el candado evita hasta el intento repetido
    assert db.query(models.BudgetCycle).count() == 1


def test_si_otro_proceso_crea_el_ciclo_se_reutiliza(db, monkeypatch):
    creator = make_creator(db, name="D2")
    creator_id = creator.id
    original = crud._period_bounds
    rival = {}

    def con_rival(period_type, d):
        inicio, fin = original(period_type, d)
        if not rival:
            with SessionLocal() as otra:
                ciclo = _ciclo(creator_id, inicio, fin)
                otra.add(ciclo)
                otra.commit()
                rival["id"] = ciclo.id
        return inicio, fin

    monkeypatch.setattr(crud, "_period_bounds", con_rival)

    cycle = crud.get_or_create_cycle_for_date(db, creator, date(2026, 7, 16))

    assert cycle.id == rival["id"]
    assert db.query(models.BudgetCycle).count() == 1


def test_la_base_rechaza_dos_ciclos_con_el_mismo_inicio(db):
    creator = make_creator(db, name="D3")
    db.add(_ciclo(creator.id, date(2026, 7, 1), date(2026, 7, 31)))
    db.commit()
    db.add(_ciclo(creator.id, date(2026, 7, 1), date(2026, 7, 31)))
    with pytest.raises(IntegrityError):
        db.commit()
    db.rollback()


def test_pasar_de_mensual_a_semanal_no_traslapa(db):
    creator = make_creator(db, name="D4", cycle_period="mensual")
    julio = crud.get_or_create_cycle_for_date(db, creator, date(2026, 7, 16))
    creator.cycle_period = "semanal"
    db.commit()

    primero = crud.get_or_create_cycle_for_date(db, creator, date(2026, 8, 1))  # sábado
    segundo = crud.get_or_create_cycle_for_date(db, creator, date(2026, 8, 5))

    assert julio.end_date == date(2026, 7, 31)
    assert (primero.start_date, primero.end_date) == (date(2026, 8, 1), date(2026, 8, 2))
    assert (segundo.start_date, segundo.end_date) == (date(2026, 8, 3), date(2026, 8, 9))
    assert _sin_traslapes(crud.list_cycles_for_creator(db, creator.id))


def test_pasar_de_semanal_a_mensual_no_traslapa(db):
    # La semana del 1 de junio de 2026 empieza en lunes: antes, el ciclo mensual
    # nuevo habría arrancado el mismo día que ella.
    creator = make_creator(db, name="D5", cycle_period="semanal")
    crud.get_or_create_cycle_for_date(db, creator, date(2026, 6, 3))
    creator.cycle_period = "mensual"
    db.commit()

    resto = crud.get_or_create_cycle_for_date(db, creator, date(2026, 6, 20))
    julio = crud.get_or_create_cycle_for_date(db, creator, date(2026, 7, 2))

    assert (resto.start_date, resto.end_date) == (date(2026, 6, 8), date(2026, 6, 30))
    assert julio.start_date == date(2026, 7, 1)
    assert _sin_traslapes(crud.list_cycles_for_creator(db, creator.id))


def test_con_traslapes_historicos_gana_el_ciclo_que_empezo_antes(db):
    creator = make_creator(db, name="D6", cycle_period="semanal")
    semanal = _ciclo(creator.id, date(2026, 7, 13), date(2026, 7, 19), tipo="semanal")
    db.add(semanal)
    db.commit()
    mensual = _ciclo(creator.id, date(2026, 7, 1), date(2026, 7, 31))
    db.add(mensual)
    db.commit()

    assert crud.get_or_create_cycle_for_date(db, creator, date(2026, 7, 16)).id == mensual.id


# ── Migración ────────────────────────────────────────────────────────────────

def _quitar_indice():
    """Deja la tabla como está en una base anterior a la corrección."""
    with engine.begin() as conn:
        conn.exec_driver_sql(f"DROP INDEX {migracion.INDICE}")


def _tiene_indice():
    with engine.connect() as conn:
        return bool(
            conn.exec_driver_sql(
                "SELECT 1 FROM sqlite_master WHERE type='index' AND name=?", (migracion.INDICE,)
            ).fetchone()
        )


def _ids(db):
    db.expire_all()
    return sorted(c.id for c in db.query(models.BudgetCycle).all())


def test_migracion_retira_solo_los_duplicados_vacios(db):
    _quitar_indice()
    a = make_creator(db, name="M1")
    b = make_creator(db, name="M2")
    marca = make_brand(db)
    julio = (date(2026, 7, 1), date(2026, 7, 31))
    vacio_a, con_gasto_a = _ciclo(a.id, *julio), _ciclo(a.id, *julio, spent=93.0)
    primero_b, segundo_b = _ciclo(b.id, *julio), _ciclo(b.id, *julio)
    for ciclo in (vacio_a, con_gasto_a, primero_b, segundo_b):
        db.add(ciclo)
        db.commit()
    # Un ticket sin gasto (pendiente) también cuenta como movimiento.
    db.add(models.Ticket(
        creator_id=b.id, brand_id=marca.id, budget_cycle_id=segundo_b.id, amount=10,
        file_name="f.pdf", file_path=__file__, mime_type="application/pdf", status="pendiente",
    ))
    db.commit()
    conservados = sorted([con_gasto_a.id, segundo_b.id])

    assert migracion.migrar(engine, simular=True) is True
    assert len(_ids(db)) == 4 and not _tiene_indice()

    assert migracion.migrar(engine) is True
    assert _ids(db) == conservados and _tiene_indice()
    assert db.query(models.Ticket).one().budget_cycle_id == conservados[-1]

    assert migracion.migrar(engine) is True  # idempotente
    assert _ids(db) == conservados


def test_migracion_no_fusiona_dos_ciclos_con_gasto(db):
    _quitar_indice()
    creator = make_creator(db, name="M3")
    for gasto in (10.0, 20.0):
        db.add(_ciclo(creator.id, date(2026, 7, 1), date(2026, 7, 31), spent=gasto))
    db.commit()
    antes = _ids(db)

    assert migracion.migrar(engine) is False
    assert _ids(db) == antes and not _tiene_indice()

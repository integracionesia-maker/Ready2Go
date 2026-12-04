"""Avisos de Control de Equipos: quien recibe que y cuando, sin duplicar, y sin
que un fallo de correo tumbe el prestamo."""

import base64
from datetime import timedelta

import pytest

import seed_equipos
from app import tz
from app.correo import avisos, bandeja, configuracion
from app.models_correo import MensajeSalida
from app.models_equipos import EstadoPrestamo

from .conftest import crear_prestamo, logueado, subir, usuario_con
from ..conftest import PASSWORD_SUPERADMIN


@pytest.fixture
def inventario(db, catalogo):
    seed_equipos.sembrar_equipos(db, verbose=False)
    seed_equipos.sembrar_empresas(db, verbose=False)
    return db


@pytest.fixture
def ana(inventario, db):
    return usuario_con(db, username="ana.ruiz")


@pytest.fixture
def melisa(inventario, db):
    return usuario_con(db, username="melisa", aditivos=("APROBADOR_EQUIPO", "TITULAR_FIRMA_EQUIPO"))


def _confirmado(cliente, equipment_id=1):
    loan_id = cliente.post(
        "/api/loans/",
        json={
            "area": "Contenido",
            "empresa": "MERCASYSTEM SA DE CV",
            "motivo": "Live Plaza Madero",
            "fecha_entrega": "2026-07-25",
            "fecha_regreso_esperada": "2026-07-30",
        },
    ).json()["id"]
    ficha = cliente.post(f"/api/loans/{loan_id}/items", json={"equipment_id": equipment_id}).json()
    item_id = ficha["items"][-1]["id"]
    subir(cliente, loan_id, "foto_entrega_frente", item_id)
    subir(cliente, loan_id, "foto_entrega_atras", item_id)
    respuesta = cliente.post(f"/api/loans/{loan_id}/confirmar")
    assert respuesta.status_code == 200, respuesta.text
    return respuesta.json()


def _bandeja(db):
    db.expire_all()
    return [(m.aviso, m.destinatario) for m in db.query(MensajeSalida).order_by(MensajeSalida.id)]


def test_confirmar_manda_la_carta_y_pide_la_firma_con_el_pdf(inventario, ana, melisa, correo_en_produccion):
    ficha = _confirmado(logueado("ana.ruiz"))
    bandeja.procesar_pendientes()

    assert len(correo_en_produccion.enviados) == 2
    carta = correo_en_produccion.para(ana.email)[0]
    firma = correo_en_produccion.para(melisa.email)[0]
    assert ficha["folio"] in carta["subject"] and "firma" in firma["subject"]
    assert f"https://gocreate.test/equipos/prestamo/{ficha['folio']}" in carta["html"]
    assert "Firma pendiente" in carta["text"]
    for mensaje in (carta, firma):
        adjunto = mensaje["attachments"][0]
        assert adjunto["filename"] == f"{ficha['folio']}_v1.pdf"
        assert base64.b64decode(adjunto["content"]).startswith(b"%PDF")


def test_solo_los_involucrados_y_sin_duplicar(inventario, ana, melisa, db):
    usuario_con(db, username="jefe", role="admin")
    cliente = logueado("ana.ruiz")
    ficha = _confirmado(cliente)
    cliente.post(f"/api/loans/{ficha['id']}/confirmar")  # 409, no reenvia

    assert _bandeja(db) == [("prestamo_responsiva", ana.email), ("prestamo_firma", melisa.email)]


def test_sin_titular_solo_sale_la_carta(inventario, ana, db):
    _confirmado(logueado("ana.ruiz"))
    assert _bandeja(db) == [("prestamo_responsiva", ana.email)]


def test_un_fallo_del_correo_no_tumba_el_prestamo(inventario, ana, db, monkeypatch):
    monkeypatch.setattr(avisos, "_datos_prestamo", lambda *_: 1 / 0)
    ficha = _confirmado(logueado("ana.ruiz"))
    assert ficha["estado"] == EstadoPrestamo.PRESTADO.value


def test_autorizar_avisa_una_sola_vez(inventario, ana, melisa, db):
    ficha = _confirmado(logueado("ana.ruiz"))
    cliente = logueado("melisa")
    for _ in range(2):
        assert cliente.post(f"/api/loans/{ficha['id']}/autorizar-entrega").status_code == 200

    assert _bandeja(db).count(("entrega_autorizada", ana.email)) == 1


def test_la_devolucion_avisa_a_quien_la_revisa(inventario, ana, melisa, db):
    otra = usuario_con(db, username="emily", aditivos=("APROBADOR_EQUIPO",))
    cliente = logueado("ana.ruiz")
    ficha = _confirmado(cliente)
    item_id = ficha["items"][0]["id"]
    subir(cliente, ficha["id"], "foto_dev_frente", item_id)
    subir(cliente, ficha["id"], "foto_dev_atras", item_id)
    respuesta = cliente.post(
        f"/api/loans/{ficha['id']}/devolucion",
        json={"items": [{"loan_item_id": item_id, "condicion_salida": "bueno", "condicion_regreso": "bueno"}]},
    )
    assert respuesta.status_code == 200, respuesta.text

    devoluciones = {d for a, d in _bandeja(db) if a == "devolucion_registrada"}
    assert devoluciones == {melisa.email, otra.email}


# ── Vencidos ────────────────────────────────────────────────────────────────


def test_vencidos_una_vez_por_fecha_y_solo_recientes(inventario, ana, melisa, db, correo_en_produccion):
    crear_prestamo(db, responsable=ana, folio="CE-0100", fecha_regreso_esperada=tz.hoy() - timedelta(days=2))
    crear_prestamo(db, responsable=ana, folio="CE-0101", fecha_regreso_esperada=tz.hoy())  # no vence aun
    crear_prestamo(db, responsable=ana, folio="CE-0102", fecha_regreso_esperada=tz.hoy() - timedelta(days=90))
    crear_prestamo(
        db, responsable=ana, folio="CE-0103", estado=EstadoPrestamo.COMPLETADO.value,
        fecha_regreso_esperada=tz.hoy() - timedelta(days=2),
    )

    assert avisos.revisar_vencidos() == 2
    assert avisos.revisar_vencidos() == 0
    bandeja.procesar_pendientes()

    mensaje = correo_en_produccion.para(ana.email)[0]
    assert mensaje["subject"] == "Préstamo CE-0100 vencido"
    assert "2 días" in mensaje["text"]
    assert correo_en_produccion.para(melisa.email)


def test_en_simulado_no_se_marca_ningun_vencido(inventario, ana, db):
    crear_prestamo(db, responsable=ana, folio="CE-0100", fecha_regreso_esperada=tz.hoy() - timedelta(days=1))
    assert avisos.revisar_vencidos() == 0
    assert _bandeja(db) == []


def test_la_pantalla_cuenta_a_los_destinatarios(inventario, melisa, db, superadmin_user):
    configuracion.guardar(db, {"modo": "simulado"}, None)
    cuerpo = logueado("superadmin", PASSWORD_SUPERADMIN).get("/api/correo").json()
    assert cuerpo["titular_firma"] == melisa.full_name
    assert cuerpo["aprobadores_equipo"] == 1
    assert len(cuerpo["avisos"]) == 9

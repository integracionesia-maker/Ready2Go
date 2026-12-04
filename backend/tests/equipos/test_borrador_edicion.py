"""Editar los datos de un borrador de prestamo: `PATCH /api/loans/{id}`.

Lo pide el boton "Atras" del wizard de Nuevo prestamo (hallazgo de QA): el paso
1 ya creo el borrador en el servidor, asi que volver a corregirlo exige poder
editarlo. Reglas: solo un borrador, solo lo que llega, el beneficiario sigue la
regla del alta (un creador siempre es el suyo) y cada cambio deja auditoria.
"""

import pytest

import seed_equipos
from app import models
from app.models_equipos import Loan

from .conftest import logueado, usuario_con


@pytest.fixture
def inventario(db, catalogo):
    seed_equipos.sembrar_equipos(db, verbose=False)
    seed_equipos.sembrar_empresas(db, verbose=False)
    return db


@pytest.fixture
def ana(inventario, db):
    return usuario_con(db, username="ana.ruiz")


def _borrador(cliente, **datos):
    cuerpo = {
        "area": "Contenido",
        "empresa": "MERCASYSTEM SA DE CV",
        "motivo": "Live Plaza Madero",
        "fecha_regreso_esperada": "2026-07-30",
    }
    cuerpo.update(datos)
    resp = cliente.post("/api/loans/", json=cuerpo)
    assert resp.status_code == 201, resp.text
    return resp.json()


def test_editar_los_datos_del_borrador(inventario, ana):
    cliente = logueado("ana.ruiz")
    borrador = _borrador(cliente)

    resp = cliente.patch(
        f"/api/loans/{borrador['id']}",
        json={"area": "Marketing", "motivo": "Sesion de producto", "fecha_regreso_esperada": "2026-08-10"},
    )

    assert resp.status_code == 200, resp.text
    ficha = resp.json()
    assert ficha["area"] == "Marketing"
    assert ficha["motivo"] == "Sesion de producto"
    assert ficha["fecha_regreso_esperada"] == "2026-08-10"
    assert ficha["estado"] == "borrador"
    assert ficha["id"] == borrador["id"]  # el mismo borrador, no uno nuevo


def test_solo_cambia_lo_que_llega(inventario, ana):
    cliente = logueado("ana.ruiz")
    borrador = _borrador(cliente)

    ficha = cliente.patch(f"/api/loans/{borrador['id']}", json={"area": "Ventas"}).json()

    assert ficha["area"] == "Ventas"
    assert ficha["empresa"] == "MERCASYSTEM SA DE CV"
    assert ficha["motivo"] == "Live Plaza Madero"
    assert ficha["fecha_regreso_esperada"] == "2026-07-30"


def test_editar_el_borrador_conserva_sus_equipos(inventario, ana):
    cliente = logueado("ana.ruiz")
    borrador = _borrador(cliente)
    cliente.post(
        f"/api/loans/{borrador['id']}/items",
        json={"equipment_id": 1, "accesorios_seleccionados": [], "cargador_con": "responsable"},
    )

    ficha = cliente.patch(f"/api/loans/{borrador['id']}", json={"area": "Ventas"}).json()

    assert len(ficha["items"]) == 1


def test_cambiar_de_beneficiario_a_otro_usuario(inventario, ana, db):
    otro = usuario_con(db, username="beto.gil")
    cliente = logueado("ana.ruiz")
    borrador = _borrador(cliente)

    ficha = cliente.patch(
        f"/api/loans/{borrador['id']}",
        json={
            "responsable_user_id": otro.id,
            "responsable_nombre": otro.full_name,
            "responsable_email": otro.email,
        },
    ).json()

    assert ficha["responsable"] == {"user_id": otro.id, "nombre": otro.full_name, "email": otro.email}


def test_beneficiario_sin_cuenta_queda_como_texto_libre(inventario, ana):
    """El "Otro" del wizard no trae `responsable_user_id`: igual que en el alta, el
    responsable en el sistema es quien llena el formulario y el nombre es el texto."""
    cliente = logueado("ana.ruiz")
    borrador = _borrador(cliente)

    ficha = cliente.patch(
        f"/api/loans/{borrador['id']}",
        json={"responsable_nombre": "Persona Externa", "responsable_email": "externa@correo.com"},
    ).json()

    assert ficha["responsable"]["user_id"] == ana.id
    assert ficha["responsable"]["nombre"] == "Persona Externa"
    assert ficha["responsable"]["email"] == "externa@correo.com"


def test_un_creador_sigue_siendo_su_propio_beneficiario(inventario, db):
    creador = usuario_con(db, username="cre.ador", role="creador")
    otro = usuario_con(db, username="beto.gil")
    cliente = logueado("cre.ador")
    borrador = _borrador(cliente)

    ficha = cliente.patch(
        f"/api/loans/{borrador['id']}",
        json={"responsable_user_id": otro.id, "responsable_nombre": "Otro", "responsable_email": "o@x.com"},
    ).json()

    assert ficha["responsable"]["user_id"] == creador.id
    assert ficha["responsable"]["nombre"] == creador.full_name


def test_un_prestamo_confirmado_ya_no_se_edita(inventario, ana, db):
    cliente = logueado("ana.ruiz")
    borrador = _borrador(cliente)
    prestamo = db.get(Loan, borrador["id"])
    prestamo.estado = "prestado"
    db.commit()

    resp = cliente.patch(f"/api/loans/{borrador['id']}", json={"area": "Ventas"})

    assert resp.status_code == 409
    db.expire_all()
    assert db.get(Loan, borrador["id"]).area == "Contenido"


def test_un_borrador_cancelado_no_se_edita(inventario, ana, db):
    cliente = logueado("ana.ruiz")
    borrador = _borrador(cliente)
    prestamo = db.get(Loan, borrador["id"])
    prestamo.estado = "cancelado"
    db.commit()

    assert cliente.patch(f"/api/loans/{borrador['id']}", json={"area": "Ventas"}).status_code == 409


def test_un_colaborador_ajeno_no_edita_el_borrador_de_otro(inventario, ana, db):
    usuario_con(db, username="betza")
    borrador = _borrador(logueado("ana.ruiz"))

    resp = logueado("betza").patch(f"/api/loans/{borrador['id']}", json={"area": "Ventas"})

    assert resp.status_code == 403


def test_editar_un_borrador_inexistente_da_404(inventario, ana):
    assert logueado("ana.ruiz").patch("/api/loans/9999", json={"area": "Ventas"}).status_code == 404


def test_editar_el_borrador_exige_sesion(inventario, ana):
    from fastapi.testclient import TestClient

    from app.main import app

    borrador = _borrador(logueado("ana.ruiz"))
    assert TestClient(app).patch(f"/api/loans/{borrador['id']}", json={"area": "Ventas"}).status_code == 401


def test_editar_el_borrador_deja_auditoria(inventario, ana, db):
    cliente = logueado("ana.ruiz")
    borrador = _borrador(cliente)
    cliente.patch(f"/api/loans/{borrador['id']}", json={"area": "Ventas", "motivo": "Nuevo"})

    db.expire_all()
    fila = (
        db.query(models.AuditLog)
        .filter(models.AuditLog.action == "loan.update_borrador")
        .order_by(models.AuditLog.id.desc())
        .first()
    )
    assert fila is not None
    assert fila.target_id == borrador["id"]
    assert "area" in fila.details and "motivo" in fila.details

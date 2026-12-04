"""Editar un gasto general u operativo ya registrado (hallazgo de QA).

Antes solo existian crear y borrar: un monto mal capturado obligaba a borrar y
volver a subir el comprobante. Reglas probadas aqui: solo cambia lo que llega, el
comprobante es opcional (y el anterior se borra del disco al reemplazarlo), un
gasto borrado no se edita, `upload_date` no cambia y cada cambio deja auditoria.
"""

import os

from app import models

PDF = ("comprobante.pdf", b"%PDF-1.4\n% original\n", "application/pdf")
PDF_NUEVO = ("corregido.pdf", b"%PDF-1.4\n% corregido\n", "application/pdf")


def _general(cli, brand_id, *, amount=100, description="Licencia"):
    r = cli.post(
        "/api/general-expenses/",
        data={"brand_id": str(brand_id), "amount": str(amount), "description": description},
        files={"file": PDF},
    )
    assert r.status_code == 201, r.text
    return r.json()


def _rubro(cli, nombre="IA"):
    r = cli.post("/api/rubros/", json={"nombre": nombre})
    assert r.status_code == 201, r.text
    return r.json()["id"]


def _operativo(cli, rubro_id, *, amount=100, fecha="2026-08-15", description="Servidor"):
    r = cli.post(
        "/api/operational-expenses/",
        data={"rubro_id": str(rubro_id), "amount": str(amount), "description": description, "fecha_gasto": fecha},
        files={"file": PDF},
    )
    assert r.status_code == 201, r.text
    return r.json()


def _auditoria(db, accion):
    db.expire_all()
    return (
        db.query(models.AuditLog)
        .filter(models.AuditLog.action == accion)
        .order_by(models.AuditLog.id.desc())
        .first()
    )


# ── Gastos generales ─────────────────────────────────────────────────────────


def test_editar_monto_y_descripcion_de_un_gasto_general(logged_in_admin, brand_a):
    g = _general(logged_in_admin, brand_a.id, amount=100, description="Licencia")

    r = logged_in_admin.put(
        f"/api/general-expenses/{g['id']}", data={"amount": "150.5", "description": "Licencia anual"}
    )

    assert r.status_code == 200, r.text
    body = r.json()
    assert body["amount"] == 150.5
    assert body["description"] == "Licencia anual"
    assert body["brand_id"] == brand_a.id  # lo que no llega, no cambia
    assert body["upload_date"] == g["upload_date"]  # cuando se registro no se reescribe
    assert body["file_path"] == g["file_path"]  # sin archivo nuevo, queda el comprobante


def test_editar_gasto_general_cambia_de_marca(logged_in_admin, brand_a, db):
    from tests.conftest import make_brand

    otra = make_brand(db, name="Marca B")
    g = _general(logged_in_admin, brand_a.id)

    r = logged_in_admin.put(f"/api/general-expenses/{g['id']}", data={"brand_id": str(otra.id)})

    assert r.status_code == 200, r.text
    assert r.json()["brand_id"] == otra.id
    assert r.json()["brand_name"] == "Marca B"


def test_editar_gasto_general_a_marca_inactiva_da_400(logged_in_admin, brand_a, db):
    inactiva = models.Brand(name="Inactiva", priority="media", is_active=False)
    db.add(inactiva)
    db.commit()
    db.refresh(inactiva)
    g = _general(logged_in_admin, brand_a.id)

    r = logged_in_admin.put(f"/api/general-expenses/{g['id']}", data={"brand_id": str(inactiva.id)})

    assert r.status_code == 400


def test_editar_gasto_general_a_marca_inexistente_da_404(logged_in_admin, brand_a):
    g = _general(logged_in_admin, brand_a.id)
    assert logged_in_admin.put(f"/api/general-expenses/{g['id']}", data={"brand_id": "9999"}).status_code == 404


def test_reemplazar_comprobante_borra_el_anterior_del_disco(logged_in_admin, brand_a):
    g = _general(logged_in_admin, brand_a.id)
    anterior = g["file_path"]
    assert os.path.exists(anterior)

    r = logged_in_admin.put(f"/api/general-expenses/{g['id']}", files={"file": PDF_NUEVO})

    assert r.status_code == 200, r.text
    nuevo = r.json()
    assert nuevo["file_path"] != anterior
    assert os.path.exists(nuevo["file_path"])
    assert not os.path.exists(anterior)
    # y el archivo nuevo es el que se sirve
    descarga = logged_in_admin.get(f"/api/general-expenses/{g['id']}/file")
    assert descarga.status_code == 200
    assert descarga.content == PDF_NUEVO[1]


def test_comprobante_con_formato_invalido_no_cambia_nada(logged_in_admin, brand_a):
    g = _general(logged_in_admin, brand_a.id, amount=100)

    r = logged_in_admin.put(
        f"/api/general-expenses/{g['id']}",
        data={"amount": "999"},
        files={"file": ("malo.exe", b"MZ", "application/octet-stream")},
    )

    assert r.status_code == 400
    # nada se guardo a medias: el monto sigue igual y el comprobante original existe
    lista = logged_in_admin.get("/api/general-expenses/").json()
    assert lista[0]["amount"] == 100
    assert os.path.exists(g["file_path"])


def test_editar_sin_cambios_da_400(logged_in_admin, brand_a):
    g = _general(logged_in_admin, brand_a.id, amount=100, description="Licencia")
    r = logged_in_admin.put(f"/api/general-expenses/{g['id']}", data={"amount": "100", "description": "Licencia"})
    assert r.status_code == 400


def test_descripcion_vacia_da_400(logged_in_admin, brand_a):
    g = _general(logged_in_admin, brand_a.id)
    assert logged_in_admin.put(f"/api/general-expenses/{g['id']}", data={"description": "   "}).status_code == 400


def test_monto_cero_o_negativo_da_422(logged_in_admin, brand_a):
    g = _general(logged_in_admin, brand_a.id)
    assert logged_in_admin.put(f"/api/general-expenses/{g['id']}", data={"amount": "0"}).status_code == 422
    assert logged_in_admin.put(f"/api/general-expenses/{g['id']}", data={"amount": "-5"}).status_code == 422


def test_un_gasto_general_borrado_no_se_edita(logged_in_admin, brand_a):
    g = _general(logged_in_admin, brand_a.id)
    assert logged_in_admin.post(f"/api/general-expenses/{g['id']}/soft-delete").status_code == 200
    assert logged_in_admin.put(f"/api/general-expenses/{g['id']}", data={"amount": "5"}).status_code == 404


def test_editar_gasto_general_inexistente_da_404(logged_in_admin):
    assert logged_in_admin.put("/api/general-expenses/9999", data={"amount": "5"}).status_code == 404


def test_editar_gasto_general_exige_permiso(logged_in_admin, logged_in_creador, client, brand_a):
    g = _general(logged_in_admin, brand_a.id)
    assert logged_in_creador.put(f"/api/general-expenses/{g['id']}", data={"amount": "5"}).status_code == 403
    assert client.put(f"/api/general-expenses/{g['id']}", data={"amount": "5"}).status_code == 401


def test_marketing_presupuestos_puede_editar_gasto_general(
    logged_in_admin, logged_in_marketing_presupuestos, brand_a
):
    g = _general(logged_in_admin, brand_a.id)
    r = logged_in_marketing_presupuestos.put(f"/api/general-expenses/{g['id']}", data={"amount": "7"})
    assert r.status_code == 200


def test_editar_gasto_general_deja_auditoria(logged_in_admin, brand_a, db):
    g = _general(logged_in_admin, brand_a.id, amount=100)
    logged_in_admin.put(f"/api/general-expenses/{g['id']}", data={"amount": "250"})

    fila = _auditoria(db, "general-expense.update")
    assert fila is not None
    assert fila.target_type == "general_expense"
    assert fila.target_id == g["id"]
    assert "amount: 100.0->250.0" in fila.details


def test_el_dashboard_refleja_el_monto_corregido(logged_in_admin, brand_a):
    g = _general(logged_in_admin, brand_a.id, amount=100)
    logged_in_admin.put(f"/api/general-expenses/{g['id']}", data={"amount": "400"})

    lista = logged_in_admin.get("/api/general-expenses/").json()
    assert sum(x["amount"] for x in lista) == 400


# ── Gastos operativos ────────────────────────────────────────────────────────


def test_editar_monto_y_descripcion_de_un_gasto_operativo(logged_in_admin):
    rubro = _rubro(logged_in_admin)
    g = _operativo(logged_in_admin, rubro, amount=100)

    r = logged_in_admin.put(
        f"/api/operational-expenses/{g['id']}", data={"amount": "320", "description": "Servidor anual"}
    )

    assert r.status_code == 200, r.text
    body = r.json()
    assert body["amount"] == 320
    assert body["description"] == "Servidor anual"
    assert body["fecha_gasto"] == "2026-08-15"
    assert body["rubro_id"] == rubro
    assert body["upload_date"] == g["upload_date"]


def test_cambiar_fecha_gasto_mueve_el_gasto_de_mes(logged_in_admin):
    rubro = _rubro(logged_in_admin)
    g = _operativo(logged_in_admin, rubro, fecha="2026-08-15")

    r = logged_in_admin.put(f"/api/operational-expenses/{g['id']}", data={"fecha_gasto": "2026-09-02"})

    assert r.status_code == 200, r.text
    assert r.json()["fecha_gasto"] == "2026-09-02"
    en_agosto = logged_in_admin.get("/api/operational-expenses/export", params={"months": "2026-08"}).json()
    en_septiembre = logged_in_admin.get("/api/operational-expenses/export", params={"months": "2026-09"}).json()
    assert en_agosto["total"] == 0
    assert en_septiembre["total"] == 100


def test_editar_gasto_operativo_cambia_de_rubro(logged_in_admin):
    r1 = _rubro(logged_in_admin, "IA")
    r2 = _rubro(logged_in_admin, "Software")
    g = _operativo(logged_in_admin, r1)

    r = logged_in_admin.put(f"/api/operational-expenses/{g['id']}", data={"rubro_id": str(r2)})

    assert r.status_code == 200, r.text
    assert r.json()["rubro_id"] == r2
    assert r.json()["rubro_nombre"] == "Software"


def test_editar_gasto_operativo_a_rubro_inactivo_da_400(logged_in_admin, db):
    r1 = _rubro(logged_in_admin, "IA")
    r2 = _rubro(logged_in_admin, "Viejo")
    db.query(models.ExpenseRubro).filter(models.ExpenseRubro.id == r2).update({"is_active": False})
    db.commit()
    g = _operativo(logged_in_admin, r1)

    assert logged_in_admin.put(f"/api/operational-expenses/{g['id']}", data={"rubro_id": str(r2)}).status_code == 400


def test_reemplazar_comprobante_operativo_borra_el_anterior(logged_in_admin, db):
    rubro = _rubro(logged_in_admin)
    g = _operativo(logged_in_admin, rubro)
    db.expire_all()
    anterior = db.get(models.OperationalExpense, g["id"]).file_path
    assert os.path.exists(anterior)

    r = logged_in_admin.put(f"/api/operational-expenses/{g['id']}", files={"file": PDF_NUEVO})

    assert r.status_code == 200, r.text
    db.expire_all()
    nuevo = db.get(models.OperationalExpense, g["id"]).file_path
    assert nuevo != anterior
    assert os.path.exists(nuevo)
    assert not os.path.exists(anterior)
    assert logged_in_admin.get(f"/api/operational-expenses/{g['id']}/file").content == PDF_NUEVO[1]


def test_editar_gasto_operativo_sin_cambios_da_400(logged_in_admin):
    rubro = _rubro(logged_in_admin)
    g = _operativo(logged_in_admin, rubro, amount=100, fecha="2026-08-15", description="Servidor")
    r = logged_in_admin.put(
        f"/api/operational-expenses/{g['id']}",
        data={"amount": "100", "fecha_gasto": "2026-08-15", "description": "Servidor"},
    )
    assert r.status_code == 400


def test_un_gasto_operativo_borrado_no_se_edita(logged_in_admin):
    rubro = _rubro(logged_in_admin)
    g = _operativo(logged_in_admin, rubro)
    assert logged_in_admin.post(f"/api/operational-expenses/{g['id']}/soft-delete").status_code == 200
    assert logged_in_admin.put(f"/api/operational-expenses/{g['id']}", data={"amount": "5"}).status_code == 404


def test_editar_gasto_operativo_exige_permiso(logged_in_admin, logged_in_creador, client):
    rubro = _rubro(logged_in_admin)
    g = _operativo(logged_in_admin, rubro)
    assert logged_in_creador.put(f"/api/operational-expenses/{g['id']}", data={"amount": "5"}).status_code == 403
    assert client.put(f"/api/operational-expenses/{g['id']}", data={"amount": "5"}).status_code == 401


def test_editar_gasto_operativo_deja_auditoria(logged_in_admin, db):
    rubro = _rubro(logged_in_admin)
    g = _operativo(logged_in_admin, rubro, amount=100, fecha="2026-08-15")
    logged_in_admin.put(
        f"/api/operational-expenses/{g['id']}", data={"amount": "180", "fecha_gasto": "2026-08-20"}
    )

    fila = _auditoria(db, "operational-expense.update")
    assert fila is not None
    assert fila.target_type == "operational_expense"
    assert fila.target_id == g["id"]
    assert "amount: 100.0->180.0" in fila.details
    assert "fecha_gasto: 2026-08-15->2026-08-20" in fila.details

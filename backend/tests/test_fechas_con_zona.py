"""Las fechas con hora de Presupuestos viajan con offset (hallazgo de QA).

La base guarda UTC sin zona. Si la API la manda tal cual (`2026-12-04T16:45:00`),
el navegador la lee como hora local y muestra 6 horas de mas en CDMX: un gasto
registrado a las 10:45 aparecia a las 4:45 pm. Con offset, JS convierte solo.
"""

from datetime import datetime, timezone

from app import tz


def _tiene_offset(texto: str) -> bool:
    # Tras la hora (HH:MM:SS[.ffffff]) debe venir +HH:MM o Z.
    return datetime.fromisoformat(texto).tzinfo is not None


def test_iso_utc_agrega_offset_a_un_valor_ingenuo():
    ingenuo = datetime(2026, 12, 4, 16, 45, 0)  # como lo devuelve SQLite
    assert tz.iso_utc(ingenuo) == "2026-12-04T16:45:00+00:00"


def test_iso_utc_respeta_un_valor_con_zona():
    con_zona = datetime(2026, 12, 4, 16, 45, 0, tzinfo=timezone.utc)
    assert tz.iso_utc(con_zona) == "2026-12-04T16:45:00+00:00"


def test_gasto_general_devuelve_upload_date_con_offset(logged_in_admin, brand_a):
    resp = logged_in_admin.post(
        "/api/general-expenses/",
        data={"brand_id": str(brand_a.id), "amount": "100", "description": "Hora"},
        files={"file": ("f.pdf", b"%PDF-1.4", "application/pdf")},
    )
    assert resp.status_code == 201
    assert _tiene_offset(resp.json()["upload_date"])

    listado = logged_in_admin.get("/api/general-expenses/").json()
    assert all(_tiene_offset(g["upload_date"]) for g in listado)


def test_usuarios_devuelven_created_at_con_offset(logged_in_superadmin):
    resp = logged_in_superadmin.get("/api/users/")
    assert resp.status_code == 200
    usuarios = resp.json()["items"]
    assert usuarios
    assert all(_tiene_offset(u["created_at"]) for u in usuarios)

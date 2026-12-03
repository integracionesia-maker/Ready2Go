"""Desglose del reporte HTML: cada gasto con fecha, descripción y comprobante,
incrustado en el propio archivo para verlo sin sesión."""

import base64
import io
import json
import re
from pathlib import Path

from PIL import Image

from app import models
from app.reporte_comprobantes import Comprobantes

from .conftest import make_ticket

PDF_BYTES = b"%PDF-1.4\n% comprobante de prueba\n"


def _datos(texto: str) -> dict:
    m = re.search(r'<script type="application/json" id="report-data">(.*?)</script>', texto, re.S)
    return json.loads(m.group(1))


def _bloques(texto: str) -> dict:
    return {
        i: base64.b64decode(c)
        for i, c in re.findall(r'<script type="text/plain" id="(cp\d+)">([^<]*)</script>', texto)
    }


def _general(cli, brand_id, *, amount=100.0, description="gasto", archivo=("c.pdf", PDF_BYTES, "application/pdf")):
    r = cli.post(
        "/api/general-expenses/",
        data={"brand_id": str(brand_id), "amount": str(amount), "description": description},
        files={"file": archivo},
    )
    assert r.status_code == 201, r.text
    return r.json()["id"]


def _foto(ancho, alto) -> bytes:
    salida = io.BytesIO()
    Image.effect_noise((ancho, alto), 80).convert("RGB").save(salida, "PNG")
    return salida.getvalue()


def test_lista_todos_los_gastos_no_solo_el_top5_y_cuadra(logged_in_admin, brand_a):
    for i in range(8):
        _general(logged_in_admin, brand_a.id, amount=100 + i, description=f"gen {i}")

    texto = logged_in_admin.get("/api/dashboard/report.html").text
    d = _datos(texto)

    assert len(d["detalle"]["gen"]) == 8
    assert sum(x["g"] for x in d["detalle"]["gen"]) == d["totales"]["gen"]
    gasto = d["detalle"]["gen"][0]
    assert gasto["f"] and gasto["d"].startswith("gen ") and gasto["m"] == brand_a.name
    assert _bloques(texto)[gasto["a"][0]["id"]] == PDF_BYTES  # el PDF viaja tal cual


def test_gastos_operativos_van_por_su_fecha_de_gasto(logged_in_admin):
    rubro = logged_in_admin.post("/api/rubros/", json={"nombre": "Software"}).json()["id"]
    for fecha in ("2026-08-15", "2026-09-02"):
        r = logged_in_admin.post(
            "/api/operational-expenses/",
            data={"rubro_id": str(rubro), "amount": "50", "description": fecha, "fecha_gasto": fecha},
            files={"file": ("c.pdf", PDF_BYTES, "application/pdf")},
        )
        assert r.status_code == 201, r.text

    texto = logged_in_admin.get("/api/dashboard/report.html?start_date=2026-08-01&end_date=2026-08-31").text

    assert [x["d"] for x in _datos(texto)["detalle"]["ope"]] == ["2026-08-15"]
    assert _datos(texto)["detalle"]["ope"][0]["f"] == "15 ago 2026"
    assert len(_bloques(texto)) == 1


def test_tickets_aprobados_y_pendientes_si_rechazados_y_borrados_no(logged_in_admin, db, creator_a, brand_a):
    make_ticket(db, creator=creator_a, brand=brand_a, amount=10, status="aprobado")
    make_ticket(db, creator=creator_a, brand=brand_a, amount=20, status="pendiente")
    rechazado = make_ticket(db, creator=creator_a, brand=brand_a, amount=30, status="pendiente")
    rechazado.status = "rechazado"
    borrado = make_ticket(db, creator=creator_a, brand=brand_a, amount=40, status="aprobado")
    borrado.is_deleted = True
    db.commit()

    d = _datos(logged_in_admin.get("/api/dashboard/report.html").text)

    assert sorted((x["g"], x["p"]) for x in d["detalle"]["cre"]) == [(10.0, False), (20.0, True)]
    assert sum(x["g"] for x in d["detalle"]["cre"] if not x["p"]) == d["totales"]["cre"]
    assert d["detalle"]["cre"][0]["cn"] == creator_a.name


def test_ticket_con_varias_fotos_las_incluye_todas(logged_in_admin, db, creator_a, brand_a, tmp_path):
    ticket = make_ticket(db, creator=creator_a, brand=brand_a, amount=10)
    ticket.media.clear()
    for n in (1, 2):
        ruta = tmp_path / f"{n}.pdf"
        ruta.write_bytes(PDF_BYTES + bytes([48 + n]))
        ticket.media.append(models.TicketMedia(file_name=ruta.name, file_path=str(ruta), mime_type="application/pdf"))
    db.commit()

    texto = logged_in_admin.get("/api/dashboard/report.html").text
    archivos = _datos(texto)["detalle"]["cre"][0]["a"]

    assert [_bloques(texto)[a["id"]][-1:] for a in archivos] == [b"1", b"2"]


def test_comprobante_perdido_no_tumba_el_reporte(logged_in_admin, db, brand_a):
    gasto_id = _general(logged_in_admin, brand_a.id)
    Path(db.get(models.GeneralExpense, gasto_id).file_path).unlink()

    resp = logged_in_admin.get("/api/dashboard/report.html")
    d = _datos(resp.text)

    assert resp.status_code == 200
    assert d["detalle"]["gen"][0]["a"] == [{"k": "pdf", "e": "falta"}]
    assert any("no se encontr" in n["t"] for n in d["notas"])


def test_las_fotos_se_reducen(logged_in_admin, brand_a):
    original = _foto(2400, 1200)
    _general(logged_in_admin, brand_a.id, archivo=("f.png", original, "image/png"))

    texto = logged_in_admin.get("/api/dashboard/report.html").text
    archivo = _datos(texto)["detalle"]["gen"][0]["a"][0]
    incrustado = _bloques(texto)[archivo["id"]]

    assert archivo["mime"] == "image/jpeg" and archivo["k"] == "img"
    assert len(incrustado) < len(original)
    assert max(Image.open(io.BytesIO(incrustado)).size) == 1600


def test_lo_que_no_cabe_se_marca_y_un_tipo_raro_no_se_interpreta(tmp_path):
    ruta = tmp_path / "a.html"
    ruta.write_bytes(b"<script>alert(1)</script>")
    col = Comprobantes(limite=30)

    primero = col.agregar(str(ruta), "text/html")
    segundo = col.agregar(str(ruta), "text/html")

    assert primero["k"] == "otro" and primero["mime"] == "application/octet-stream"
    assert segundo == {"k": "otro", "e": "peso"} and col.omitidos == 1
    assert "<script>alert" not in col.bloques_html()


def test_marcadores_en_texto_libre_no_se_reinterpretan(logged_in_admin, brand_a):
    _general(logged_in_admin, brand_a.id, description="__COMPROBANTES__ __DATOS__")

    texto = logged_in_admin.get("/api/dashboard/report.html").text

    assert _datos(texto)["detalle"]["gen"][0]["d"] == "__COMPROBANTES__ __DATOS__"
    assert len(_bloques(texto)) == 1

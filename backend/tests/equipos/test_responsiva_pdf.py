"""Carta responsiva en PDF (S5 / WP5).

Criterio de cierre del reparto: la version 2 no pisa la 1, y un PDF generado con
datos reales para revision visual.
"""

from pathlib import Path

import pytest
from pypdf import PdfReader

import seed_equipos
from app import crud_loans
from app.models_equipos import Empresa, Loan, MediaAsset, ResponsivaDoc
from app.pdf import plantilla, responsiva

from .conftest import logueado, subir, usuario_con
from .test_api_prestamos import _borrador_listo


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
    # `firma_entrega` es identidad (titular del paquete singleton
    # TITULAR_FIRMA_EQUIPO), no permiso.
    return usuario_con(db, username="melisa", aditivos=("APROBADOR_EQUIPO", "TITULAR_FIRMA_EQUIPO"))


def _confirmado(cliente, equipment_ids=(1,)):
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
    for equipment_id in equipment_ids:
        ficha = cliente.post(
            f"/api/loans/{loan_id}/items",
            json={
                "equipment_id": equipment_id,
                "accesorios_seleccionados": ["Cargador", "Funda"],
                "cargador_con": "responsable",
            },
        ).json()
        item_id = ficha["items"][-1]["id"]
        subir(cliente, loan_id, "foto_entrega_frente", item_id)
        subir(cliente, loan_id, "foto_entrega_atras", item_id)
    # Sin firmas: `confirmar` ya no pide ninguna (revision 2, §1b de
    # loan_state.py). Los tests de contenido del PDF no dependen de que
    # esten — los que si (firma pendiente/completada) arman su propio flujo.
    cliente.post(f"/api/loans/{loan_id}/confirmar")
    return loan_id


def _texto(ruta: str) -> str:
    return "\n".join(p.extract_text() or "" for p in PdfReader(ruta).pages)


# ── Generacion ──────────────────────────────────────────────────────────────


def test_confirmar_genera_un_pdf_de_verdad(inventario, ana, db):
    loan_id = _confirmado(logueado("ana.ruiz"))
    doc = db.query(ResponsivaDoc).filter(ResponsivaDoc.loan_id == loan_id).one()

    assert doc.version == 1
    assert Path(doc.file_path).exists()
    assert Path(doc.file_path).read_bytes().startswith(b"%PDF")
    assert len(doc.sha256) == 64


def test_el_sha256_guardado_es_el_del_archivo(inventario, ana, db):
    import hashlib

    loan_id = _confirmado(logueado("ana.ruiz"))
    doc = db.query(ResponsivaDoc).filter(ResponsivaDoc.loan_id == loan_id).one()
    assert doc.sha256 == hashlib.sha256(Path(doc.file_path).read_bytes()).hexdigest()


def test_el_nombre_del_archivo_lleva_folio_y_version(inventario, ana, db):
    loan_id = _confirmado(logueado("ana.ruiz"))
    doc = db.query(ResponsivaDoc).filter(ResponsivaDoc.loan_id == loan_id).one()
    assert Path(doc.file_path).name == "CE-0001_v1.pdf"


def test_una_responsiva_de_un_equipo_cabe_en_una_hoja(inventario, ana, db):
    """Las firmas solas en la hoja 2 son la peor forma de imprimir una carta
    responsiva: nadie sabe si esa hoja pertenece a esta."""
    loan_id = _confirmado(logueado("ana.ruiz"))
    doc = db.query(ResponsivaDoc).filter(ResponsivaDoc.loan_id == loan_id).one()
    assert len(PdfReader(doc.file_path).pages) == 1


# ── Contenido ───────────────────────────────────────────────────────────────


def test_el_pdf_dice_lo_que_la_carta_tiene_que_decir(inventario, ana, db):
    loan_id = _confirmado(logueado("ana.ruiz"))
    doc = db.query(ResponsivaDoc).filter(ResponsivaDoc.loan_id == loan_id).one()
    texto = _texto(doc.file_path)

    assert "FOLIO: CE-0001" in texto
    assert "CARTA RESPONSIVA DE EQUIPO" in texto
    assert "Contenido" in texto                       # area
    assert "MERCASYSTEM SA DE CV" in texto            # empresa del colaborador
    assert "Live Plaza Madero" in texto               # motivo
    assert "iPhone 17 Pro" in texto                   # modelo del equipo
    assert "Cargador, Funda" in texto                 # accesorios del renglon
    assert "Se lo lleva el responsable" in texto      # cargador_con legible


def test_el_nombre_bajo_la_firma_del_aprobador_es_quien_firmo(inventario, ana, melisa, db):
    """El nombre impreso bajo `firma_entrega` sale de quien de verdad firmo
    (`media_asset.created_by_user_id`), no de `entregado_por_user_id` — son
    dos personas distintas a proposito: quien entrega el equipo fisicamente
    puede no ser quien aprueba el prestamo."""
    cliente = logueado("ana.ruiz")
    loan_id = _confirmado(cliente)
    subir(logueado("melisa"), loan_id, "firma_entrega")
    subir(cliente, loan_id, "firma_responsable")

    doc = db.query(ResponsivaDoc).filter(ResponsivaDoc.loan_id == loan_id, ResponsivaDoc.version == 2).one()
    # `usuario_con` no fija `full_name`: cae al username tal cual (ver
    # `conftest.make_user`) — no es "Melisa Avendano" (eso es solo el fixture
    # de demo en seed_prestamo_demo.py), es literal "melisa".
    assert "melisa" in _texto(doc.file_path)


def test_titular_firma_equipo_aparece_por_default_antes_de_que_nadie_firme(inventario, ana, db):
    """Antes de que exista una firma_entrega real, la carta muestra el nombre
    del titular del paquete singleton TITULAR_FIRMA_EQUIPO en vez de dejarlo
    vacio — sigue diciendo "(FIRMA PENDIENTE)" porque nadie ha firmado de
    verdad, no se inventa una firma."""
    usuario_con(db, username="titular.default", aditivos=("TITULAR_FIRMA_EQUIPO",))
    loan_id = _confirmado(logueado("ana.ruiz"))

    doc = db.query(ResponsivaDoc).filter(ResponsivaDoc.loan_id == loan_id, ResponsivaDoc.version == 1).one()
    texto = _texto(doc.file_path)
    assert "titular.default" in texto
    assert texto.count("FIRMA PENDIENTE") == 2


def test_cambiar_de_titular_no_reescribe_una_firma_ya_capturada(inventario, ana, melisa, db):
    """El relleno del titular solo aplica ANTES de que exista una firma real
    (ver `test_titular_firma_equipo_aparece_por_default...` arriba). Si
    despues alguien mas toma el paquete (melisa deja el puesto, por ejemplo),
    la firma ya capturada de quien firmo de verdad no cambia de nombre con
    efecto retroactivo — `_firmas_de` solo rellena cuando `firmante is None`."""
    cliente = logueado("ana.ruiz")
    loan_id = _confirmado(cliente)
    subir(logueado("melisa"), loan_id, "firma_entrega")
    subir(cliente, loan_id, "firma_responsable")

    # Singleton: esto le quita el paquete a melisa y se lo da a otra persona.
    usuario_con(db, username="titular.nuevo", aditivos=("TITULAR_FIRMA_EQUIPO",))

    doc = db.query(ResponsivaDoc).filter(ResponsivaDoc.loan_id == loan_id, ResponsivaDoc.version == 2).one()
    texto = _texto(doc.file_path)
    assert "melisa" in texto
    assert "titular.nuevo" not in texto


def test_ninguna_firma_al_confirmar_se_marca_pendiente_no_se_disimula(inventario, ana, db):
    """§1b de loan_state.py: `confirmar` ya no pide ninguna firma (revision
    2). La v1 de la responsiva tiene que decirlo explicito para las DOS, no
    dejar el espacio en blanco sin explicacion (honestidad tecnica, §6)."""
    loan_id = _confirmado(logueado("ana.ruiz"))

    doc = db.query(ResponsivaDoc).filter(ResponsivaDoc.loan_id == loan_id, ResponsivaDoc.version == 1).one()
    assert _texto(doc.file_path).count("FIRMA PENDIENTE") == 2


def test_cada_firma_actualiza_la_responsiva_de_inmediato(inventario, ana, melisa, db):
    """Revision 3 (07/09/2026): ya no se espera a la segunda firma para
    reflejar la realidad — la v2 (tras la primera) sigue diciendo pendiente
    SOLO para la que falta; la v3 (tras la segunda) ya no dice nada."""
    cliente = logueado("ana.ruiz")
    loan_id = _confirmado(cliente)
    subir(logueado("melisa"), loan_id, "firma_entrega")

    v2 = db.query(ResponsivaDoc).filter(ResponsivaDoc.loan_id == loan_id, ResponsivaDoc.version == 2).one()
    assert _texto(v2.file_path).count("FIRMA PENDIENTE") == 1  # ya no la de melisa, sigue la del responsable

    subir(cliente, loan_id, "firma_responsable")
    v3 = db.query(ResponsivaDoc).filter(ResponsivaDoc.loan_id == loan_id, ResponsivaDoc.version == 3).one()
    assert "FIRMA PENDIENTE" not in _texto(v3.file_path)


def test_la_razon_social_emisora_sale_de_la_tabla(inventario, ana, db):
    """§10.21: la maqueta la tenia hardcodeada en el JavaScript. Cambiarla aqui
    tiene que cambiar el PDF sin tocar codigo."""
    db.query(Empresa).filter(Empresa.id == 3).update(
        {"razon_social": "OTRA RAZON SOCIAL SA DE CV", "rfc": "XAXX010101000"}
    )
    db.commit()

    loan_id = _confirmado(logueado("ana.ruiz"))
    doc = db.query(ResponsivaDoc).filter(ResponsivaDoc.loan_id == loan_id).one()
    texto = _texto(doc.file_path)

    assert "OTRA RAZON SOCIAL SA DE CV" in texto
    assert "XAXX010101000" in texto
    # Canario por RFC, no por nombre: el RFC de la emisora sembrada por defecto
    # (SCQ1212149P0) desaparece al cambiar la fila -> el bloque emisor sale de la
    # tabla. No se usa "QUANTUM DE OCCIDENTE" como canario porque desde
    # 2026-08-20 ese nombre es el empleador FIJO del cuerpo de la carta y aparece
    # siempre, sea cual sea la emisora.
    assert "SCQ1212149P0" not in texto


def test_sin_emisora_configurada_no_se_confirma(db, catalogo):
    """No se entrega equipo sin carta responsiva. Fallar es correcto; generar un
    encabezado a medias, no. Y se falla con un error que dice que falta, sin
    dejar nada a medias: el prestamo sigue en borrador, sin folio ni carta."""
    seed_equipos.sembrar_equipos(db, verbose=False)  # sin empresas a proposito
    usuario_con(db, username="ana.ruiz")
    cliente = logueado("ana.ruiz")
    loan_id = _borrador_listo(cliente)

    resp = cliente.post(f"/api/loans/{loan_id}/confirmar")

    assert resp.status_code == 409, resp.text
    assert resp.json()["codigo"] == "EMISORA_NO_CONFIGURADA"
    assert "razón social emisora" in resp.json()["detail"]
    prestamo = db.get(Loan, loan_id)
    assert prestamo.estado == "borrador"
    assert prestamo.folio is None
    assert prestamo.entregado_por_user_id is None
    assert db.query(ResponsivaDoc).filter(ResponsivaDoc.loan_id == loan_id).count() == 0


def test_sin_emisora_la_firma_se_rechaza_sin_guardarse(inventario, ana, db):
    """La emisora puede desactivarse despues de confirmar. La firma no se
    re-sube, asi que guardarla sin poder regenerar la carta dejaria al
    firmante fuera del documento para siempre: se rechaza antes de guardar."""
    cliente = logueado("ana.ruiz")
    loan_id = _confirmado(cliente)
    db.query(Empresa).update({"is_active": False})
    db.commit()

    resp = subir(cliente, loan_id, "firma_responsable")

    assert resp.status_code == 409, resp.text
    assert resp.json()["codigo"] == "EMISORA_NO_CONFIGURADA"
    firmas = db.query(MediaAsset).filter(
        MediaAsset.loan_id == loan_id, MediaAsset.kind == "firma_responsable"
    )
    assert firmas.count() == 0
    assert db.query(ResponsivaDoc).filter(ResponsivaDoc.loan_id == loan_id).count() == 1

    db.query(Empresa).update({"is_active": True})
    db.commit()
    assert subir(cliente, loan_id, "firma_responsable").status_code == 201


def test_el_texto_legal_es_literal(inventario, ana, db):
    """El plan §6 pide el texto "tal como esta redactado en la maqueta".
    Reescribir un parrafo de responsabilidad civil cambia lo que se firma."""
    loan_id = _confirmado(logueado("ana.ruiz"))
    doc = db.query(ResponsivaDoc).filter(ResponsivaDoc.loan_id == loan_id).one()
    texto = " ".join(_texto(doc.file_path).split())

    assert "Situaciones extraordinarias" in texto
    for etiqueta, cuerpo in plantilla.SITUACIONES_EXTRAORDINARIAS:
        assert " ".join(cuerpo.split()) in texto, (etiqueta, cuerpo[:40])


def test_estan_los_cuatro_puntos_de_situaciones_extraordinarias():
    """Daño, robo, pérdida y la Nota de entrega. El quinto punto (opción de
    compra al término del contrato) se eliminó por decisión del área (2026-08-20)."""
    etiquetas = [e for e, _ in plantilla.SITUACIONES_EXTRAORDINARIAS]
    assert etiquetas == ["Daño:", "Robo:", "Pérdida:", "Nota:"]


def test_los_pies_de_firma_son_los_de_la_maqueta():
    assert plantilla.PIE_FIRMA_RESPONSABLE == "Nombre y firma del responsable"
    # Sin articulo y con Entrega en mayuscula: asi esta en la maqueta.
    assert plantilla.PIE_FIRMA_ENTREGA == "Nombre y firma Entrega"


def test_el_pdf_no_afirma_validez_legal(inventario, ana, db):
    """§6: una firma en canvas no es firma electronica avanzada. El documento no
    debe incluir leyendas que sugieran lo contrario."""
    loan_id = _confirmado(logueado("ana.ruiz"))
    doc = db.query(ResponsivaDoc).filter(ResponsivaDoc.loan_id == loan_id).one()
    texto = _texto(doc.file_path).lower()

    for frase in ("firma electrónica avanzada", "validez legal", "valor probatorio pleno"):
        assert frase not in texto


def test_la_fecha_larga_es_la_de_la_maqueta():
    from datetime import date

    assert plantilla.fecha_larga(date(2026, 7, 25)) == "25 de julio de 2026"
    assert plantilla.fecha_larga(date(2026, 1, 5)) == "5 de enero de 2026"
    assert plantilla.fecha_larga(None) == plantilla.VACIO


def test_un_nombre_con_ampersand_no_rompe_el_documento(inventario, ana, db):
    """`Paragraph` interpreta un subconjunto de XML: un `&` sin escapar rompe el
    PDF entero."""
    from app.models_equipos import Equipment

    db.query(Equipment).filter(Equipment.id == 1).update(
        {"nombre": "Camara <A&B> \"especial\"", "marca": "R&D"}
    )
    db.commit()

    loan_id = _confirmado(logueado("ana.ruiz"))
    doc = db.query(ResponsivaDoc).filter(ResponsivaDoc.loan_id == loan_id).one()
    texto = _texto(doc.file_path)
    assert "A&B" in texto
    assert "R&D" in texto


def test_los_campos_vacios_salen_como_raya_no_como_none(inventario, ana, db):
    loan_id = _confirmado(logueado("ana.ruiz"))
    doc = db.query(ResponsivaDoc).filter(ResponsivaDoc.loan_id == loan_id).one()
    texto = _texto(doc.file_path)
    assert "None" not in texto
    assert "null" not in texto
    assert plantilla.VACIO in texto  # el equipo 1 no tiene numero de serie


# ── Versionado ──────────────────────────────────────────────────────────────


def test_la_version_2_no_pisa_la_1(inventario, ana, db):
    """Criterio de cierre de S5. Un documento firmado es evidencia: sobrescribir
    destruye el rastro."""
    loan_id = _confirmado(logueado("ana.ruiz"))
    prestamo = crud_loans.obtener(db, loan_id)
    v1 = db.query(ResponsivaDoc).filter(ResponsivaDoc.loan_id == loan_id).one()
    ruta_v1, sha_v1 = v1.file_path, v1.sha256
    bytes_v1 = Path(ruta_v1).read_bytes()

    crud_loans.generar_responsiva(db, prestamo, ana, motivo="Se corrigio el area")
    db.commit()

    docs = (
        db.query(ResponsivaDoc)
        .filter(ResponsivaDoc.loan_id == loan_id)
        .order_by(ResponsivaDoc.version)
        .all()
    )
    assert [d.version for d in docs] == [1, 2]
    assert docs[1].motivo_regeneracion == "Se corrigio el area"
    assert docs[1].file_path != ruta_v1

    # La v1 sigue existiendo, con su contenido y su hash intactos.
    assert Path(ruta_v1).exists()
    assert Path(ruta_v1).read_bytes() == bytes_v1
    assert docs[0].sha256 == sha_v1
    assert Path(docs[1].file_path).exists()


def test_el_pdf_imprime_su_propio_numero_de_version(inventario, ana, db):
    """Regresion: `crud_loans.generar_responsiva` calcula bien la version para
    el nombre del archivo y la fila de `responsiva_doc`, pero nunca se la
    pasaba a `generar_a_disco` — el pie del PDF (`Version {n}`) se quedaba
    siempre en el default (1), aunque el archivo y la base ya dijeran v2."""
    loan_id = _confirmado(logueado("ana.ruiz"))
    prestamo = crud_loans.obtener(db, loan_id)
    crud_loans.generar_responsiva(db, prestamo, ana, motivo="Se corrigio el area")
    db.commit()

    v2 = db.query(ResponsivaDoc).filter(ResponsivaDoc.loan_id == loan_id, ResponsivaDoc.version == 2).one()
    assert "Versión 2" in _texto(v2.file_path)
    assert "Versión 1" not in _texto(v2.file_path)


def test_no_se_puede_escribir_encima_de_un_archivo_existente(inventario, ana, db):
    loan_id = _confirmado(logueado("ana.ruiz"))
    prestamo = crud_loans.obtener(db, loan_id)
    v1 = db.query(ResponsivaDoc).filter(ResponsivaDoc.loan_id == loan_id).one()

    with pytest.raises(responsiva.ArchivoYaExiste):
        responsiva.generar_a_disco(db, prestamo, Path(v1.file_path), version=1)


def test_la_base_impide_dos_filas_con_la_misma_version(inventario, ana, db):
    from sqlalchemy.exc import IntegrityError

    loan_id = _confirmado(logueado("ana.ruiz"))
    db.add(ResponsivaDoc(loan_id=loan_id, version=1, file_path="x.pdf"))
    with pytest.raises(IntegrityError):
        db.commit()
    db.rollback()


def test_el_payload_reporta_la_version_mas_alta(inventario, ana, db):
    cliente = logueado("ana.ruiz")
    loan_id = _confirmado(cliente)
    crud_loans.generar_responsiva(db, crud_loans.obtener(db, loan_id), ana, motivo="v2")
    db.commit()

    cuerpo = cliente.get(f"/api/loans/{loan_id}").json()
    assert cuerpo["responsiva"]["version"] == 2
    assert cuerpo["responsiva"]["url"] == f"/api/loans/{loan_id}/responsiva.pdf"


# ── Endpoint ────────────────────────────────────────────────────────────────


def test_el_participante_descarga_su_responsiva(inventario, ana):
    cliente = logueado("ana.ruiz")
    loan_id = _confirmado(cliente)

    resp = cliente.get(f"/api/loans/{loan_id}/responsiva.pdf")
    assert resp.status_code == 200
    assert resp.headers["content-type"] == "application/pdf"
    assert resp.content.startswith(b"%PDF")
    assert "inline" in resp.headers["content-disposition"]
    assert "CE-0001_v1.pdf" in resp.headers["content-disposition"]


def test_un_extrano_no_descarga_la_responsiva_ajena(inventario, ana, db):
    """Es el recurso mas sensible del modulo: trae nombre, area, numero de serie
    y las dos firmas."""
    loan_id = _confirmado(logueado("ana.ruiz"))
    usuario_con(db, username="curioso")

    resp = logueado("curioso").get(f"/api/loans/{loan_id}/responsiva.pdf")
    assert resp.status_code == 403
    assert resp.json()["codigo"] == "SIN_PERMISO"


def test_la_aprobadora_si_descarga_la_responsiva_ajena(inventario, ana, db):
    loan_id = _confirmado(logueado("ana.ruiz"))
    usuario_con(db, username="melisa", aditivos=("APROBADOR_EQUIPO",))
    assert logueado("melisa").get(f"/api/loans/{loan_id}/responsiva.pdf").status_code == 200


def test_sin_sesion_no_hay_responsiva(inventario, ana, client):
    loan_id = _confirmado(logueado("ana.ruiz"))
    assert client.get(f"/api/loans/{loan_id}/responsiva.pdf").status_code == 401


def test_un_borrador_no_tiene_responsiva(inventario, ana):
    cliente = logueado("ana.ruiz")
    loan_id = cliente.post("/api/loans/", json={}).json()["id"]

    resp = cliente.get(f"/api/loans/{loan_id}/responsiva.pdf")
    assert resp.status_code == 404
    assert resp.json()["codigo"] == "NO_ENCONTRADO"


def test_por_defecto_se_sirve_la_ultima_version(inventario, ana, db):
    cliente = logueado("ana.ruiz")
    loan_id = _confirmado(cliente)
    crud_loans.generar_responsiva(db, crud_loans.obtener(db, loan_id), ana, motivo="v2")
    db.commit()

    resp = cliente.get(f"/api/loans/{loan_id}/responsiva.pdf")
    assert "CE-0001_v2.pdf" in resp.headers["content-disposition"]


def test_se_puede_pedir_una_version_historica(inventario, ana, db):
    cliente = logueado("ana.ruiz")
    loan_id = _confirmado(cliente)
    crud_loans.generar_responsiva(db, crud_loans.obtener(db, loan_id), ana, motivo="v2")
    db.commit()

    resp = cliente.get(f"/api/loans/{loan_id}/responsiva.pdf", params={"version": 1})
    assert resp.status_code == 200
    assert "CE-0001_v1.pdf" in resp.headers["content-disposition"]


def test_una_version_inexistente_es_404(inventario, ana):
    cliente = logueado("ana.ruiz")
    loan_id = _confirmado(cliente)
    assert cliente.get(f"/api/loans/{loan_id}/responsiva.pdf", params={"version": 9}).status_code == 404


def test_la_condicion_se_congela_contra_la_auditoria_de_la_entrega(inventario, ana, db):
    """Si se leyera la ultima auditoria del catalogo, la v2 de una carta ya
    firmada diria una condicion distinta de la v1 sobre los mismos hechos."""
    from datetime import date

    from app.models_equipos import EquipmentAudit

    cliente = logueado("ana.ruiz")
    loan_id = _confirmado(cliente)  # fecha_entrega 2026-07-25

    # Auditoria POSTERIOR a la entrega: no debe aparecer en la responsiva.
    db.add(
        EquipmentAudit(
            equipment_id=1,
            condicion="danado",
            estado_fisico="usado",
            comentario="Pantalla estrellada tras el evento.",
            fecha=date(2026, 7, 27),
        )
    )
    db.commit()

    crud_loans.generar_responsiva(db, crud_loans.obtener(db, loan_id), ana, motivo="v2")
    db.commit()
    v2 = (
        db.query(ResponsivaDoc)
        .filter(ResponsivaDoc.loan_id == loan_id, ResponsivaDoc.version == 2)
        .one()
    )
    texto = _texto(v2.file_path)

    assert "Pantalla estrellada" not in texto
    assert "Sin rayones" in texto

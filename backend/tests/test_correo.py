"""Correo por Resend: configuracion, bandeja, cuentas y tickets.

Ninguna prueba sale a la red: `conftest` bloquea Resend y `resend_falso`
captura lo que se habria enviado.
"""

import io
import json
import time
import urllib.error
from datetime import timedelta

import pytest
from fastapi.testclient import TestClient

from app import crud_rbac, models, tz
from app.correo import avisos, bandeja, configuracion, plantillas, proveedor, secretos
from app.correo.diseno import a_html, a_texto
from app.main import app
from app.models_correo import ConfiguracionCorreo, MensajeSalida

from .conftest import PASSWORD_CREADOR, login, make_ticket, make_user

KEY = "re_pruebas_1234567890"


def _error_http(codigo, nombre="error", mensaje="no se pudo con ana@pruebas.test"):
    cuerpo = io.BytesIO(json.dumps({"name": nombre, "message": mensaje}).encode())
    return urllib.error.HTTPError(proveedor.URL, codigo, nombre, {}, cuerpo)


def _mensajes(db):
    db.expire_all()
    return db.query(MensajeSalida).order_by(MensajeSalida.id).all()


def _encolar(clave="uno", destinatario="ana@pruebas.test", sensible=False, **extra):
    variables = {"nombre": "Ana", "usuario": "ana", "password": "Temporal-secreta1", **extra}
    return bandeja.encolar(
        "cuenta_creada", "cuenta_creada", destinatario, variables, clave, sensible=sensible
    )


# ── Modos ───────────────────────────────────────────────────────────────────


def test_sin_configurar_no_sale_nada(db):
    ajustes = configuracion.leer(db)
    assert ajustes.modo_efectivo == "simulado"

    assert _encolar() is True
    bandeja.procesar_pendientes()

    fila = _mensajes(db)[0]
    assert (fila.estado, fila.entrega, fila.variables) == ("simulado", "simulado", None)


def test_fuera_de_produccion_solo_escribe_a_la_lista_de_prueba(db, resend_falso):
    configuracion.guardar(
        db,
        {"api_key": KEY, "remitente": "avisos@pruebas.test", "modo": "produccion",
         "permitidos": ["ana@pruebas.test"]},
        None,
    )
    assert configuracion.leer(db).modo_efectivo == "prueba"

    _encolar("a", "ana@pruebas.test")
    _encolar("b", "beto@pruebas.test")
    bandeja.procesar_pendientes()

    assert [m["to"] for m in resend_falso.enviados] == [["ana@pruebas.test"]]
    assert "Modo prueba" in resend_falso.enviados[0]["html"]
    assert [f.estado for f in _mensajes(db)] == ["enviado", "omitido"]


def test_en_qa_nunca_sale_correo(db, monkeypatch, correo_en_produccion, logged_in_superadmin):
    monkeypatch.setenv("QA_MODE", "true")
    _encolar()
    bandeja.procesar_pendientes()

    assert correo_en_produccion.enviados == []
    respuesta = logged_in_superadmin.post("/api/correo/prueba", json={"destinatario": "a@b.com"})
    assert respuesta.status_code == 409


# ── Envio ───────────────────────────────────────────────────────────────────


def test_en_produccion_sale_con_llave_remitente_e_idempotencia(db, correo_en_produccion):
    configuracion.guardar(
        db, {"copia_oculta": "copia@pruebas.test", "responder_a": "mkt@pruebas.test"}, None
    )
    _encolar()
    bandeja.procesar_pendientes()

    mensaje, cabeceras = correo_en_produccion.enviados[0], correo_en_produccion.cabeceras[0]
    assert mensaje["from"] == "GOCreate <avisos@pruebas.test>"
    assert mensaje["bcc"] == ["copia@pruebas.test"]
    assert mensaje["reply_to"] == "mkt@pruebas.test"
    assert "https://gocreate.test/login" in mensaje["html"]
    assert "Temporal-secreta1" in mensaje["text"]
    assert cabeceras["authorization"] == f"Bearer {KEY}"
    assert cabeceras["idempotency-key"].startswith("gocreate:uno:")
    assert "ana@pruebas.test" not in cabeceras["idempotency-key"]
    fila = _mensajes(db)[0]
    assert (fila.estado, fila.proveedor_id, fila.variables) == ("enviado", "id-1", None)


def test_la_misma_ocasion_no_se_encola_dos_veces(db):
    assert _encolar("repetida") is True
    assert _encolar("repetida") is False
    assert len(_mensajes(db)) == 1


def test_un_fallo_pasajero_espera_y_despues_sale(db, correo_en_produccion):
    correo_en_produccion.fallos = [_error_http(401, "invalid_api_key")]
    _encolar()
    bandeja.procesar_pendientes()

    fila = _mensajes(db)[0]
    assert fila.estado == "pendiente"
    assert fila.programado_para > tz.ahora_utc_naive() + timedelta(seconds=30)
    assert "ana@pruebas.test" not in fila.ultimo_error  # la direccion se limpia
    assert bandeja.procesar_pendientes() == 0  # todavia no toca

    fila.programado_para = tz.ahora_utc_naive()
    db.commit()
    bandeja.procesar_pendientes()
    assert _mensajes(db)[0].estado == "enviado"


def test_se_rinde_despues_de_los_intentos(db, correo_en_produccion):
    correo_en_produccion.fallos = [urllib.error.URLError("sin red")] * bandeja.MAX_INTENTOS
    _encolar()
    for _ in range(bandeja.MAX_INTENTOS):
        fila = _mensajes(db)[0]
        fila.programado_para = tz.ahora_utc_naive()
        db.commit()
        bandeja.procesar_pendientes()

    fila = _mensajes(db)[0]
    assert (fila.estado, fila.intentos) == ("error", bandeja.MAX_INTENTOS)


def test_un_rechazo_definitivo_no_se_reintenta_solo_pero_si_a_mano(db, correo_en_produccion):
    correo_en_produccion.fallos = [_error_http(422, "validation_error")]
    _encolar()
    bandeja.procesar_pendientes()
    fila = _mensajes(db)[0]
    assert fila.estado == "error" and fila.variables

    assert bandeja.reintentar(db, fila.id) is True
    bandeja.procesar_pendientes()
    assert _mensajes(db)[0].estado == "enviado"


def test_lo_que_quedo_a_medias_se_recupera_o_queda_en_error(db):
    _encolar("reciente")
    _encolar("vieja", "beto@pruebas.test")
    reciente, vieja = _mensajes(db)
    reciente.estado = vieja.estado = "en_curso"
    vieja.programado_para = tz.ahora_utc_naive() - timedelta(hours=30)
    db.commit()

    assert bandeja.recuperar_interrumpidos() == 2
    assert [f.estado for f in _mensajes(db)] == ["pendiente", "error"]


# ── Contraseñas ─────────────────────────────────────────────────────────────


def test_la_contrasena_espera_cifrada_sin_copia_oculta_y_se_borra(db, correo_en_produccion):
    configuracion.guardar(db, {"copia_oculta": "copia@pruebas.test"}, None)
    _encolar(sensible=True)

    guardado = _mensajes(db)[0].variables
    assert "Temporal-secreta1" not in guardado
    assert "Temporal-secreta1" in secretos.descifrar(guardado)

    bandeja.procesar_pendientes()
    assert "bcc" not in correo_en_produccion.enviados[0]
    assert _mensajes(db)[0].variables is None


def test_una_contrasena_que_falla_no_se_queda_guardada(db, correo_en_produccion):
    correo_en_produccion.fallos = [_error_http(422)]
    _encolar(sensible=True)
    bandeja.procesar_pendientes()

    fila = _mensajes(db)[0]
    assert (fila.estado, fila.variables) == ("error", None)
    assert bandeja.reintentar(db, fila.id) is False


def test_en_simulado_la_contrasena_no_se_guarda(db):
    _encolar(sensible=True)
    fila = _mensajes(db)[0]
    assert (fila.estado, fila.variables) == ("simulado", None)


def test_crear_y_restablecer_cuentas_avisan_a_la_persona(db, correo_en_produccion, logged_in_superadmin):
    creado = logged_in_superadmin.post(
        "/api/users/",
        json={"username": "nueva", "email": "nueva@pruebas.com", "full_name": "Persona Nueva",
              "role": "admin"},
    )
    assert creado.status_code == 201
    temporal = logged_in_superadmin.post(f"/api/users/{creado.json()['id']}/reset-password").json()
    bandeja.procesar_pendientes()

    bienvenida, restablecida = correo_en_produccion.para("nueva@pruebas.com")
    assert "cuenta" in bienvenida["subject"] and "nueva" in bienvenida["text"]
    assert temporal["temporary_password"] in restablecida["text"]


def test_crear_un_creador_le_manda_su_acceso(db, correo_en_produccion, logged_in_admin):
    respuesta = logged_in_admin.post(
        "/api/creators/", json={"name": "Creadora Uno", "username": "creadora1",
                                "email": "creadora@pruebas.com"},
    )
    assert respuesta.status_code == 201
    bandeja.procesar_pendientes()
    mensaje = correo_en_produccion.para("creadora@pruebas.com")[0]
    assert respuesta.json()["temporary_password"] in mensaje["text"]


# ── Tickets ─────────────────────────────────────────────────────────────────


def _subir_ticket(cliente, creator, brand):
    return cliente.post(
        "/api/tickets/",
        data={"creator_id": creator.id, "brand_id": brand.id, "amount": "1250.5", "notes": "Cartulinas"},
        files={"files": ("t.pdf", b"%PDF-1.4\n%%EOF\n", "application/pdf")},
    )


@pytest.fixture
def _uploads_temporales(tmp_path, monkeypatch):
    from app import upload_manager

    monkeypatch.setattr(upload_manager, "UPLOAD_DIR", tmp_path)


def test_ticket_pendiente_avisa_y_la_resolucion_llega_al_creador(
    db, correo_en_produccion, creador_user, creator_a, brand_a, logged_in_admin, _uploads_temporales
):
    crud_rbac.sembrar_catalogo(db)
    revisora = make_user(db, username="revisora", password="Clave-larga-123", role="admin")
    crud_rbac.conceder(db, revisora.id, "APROBADOR_PRESUPUESTOS", granted_by=None)
    cliente = TestClient(app)
    login(cliente, "creador.a", PASSWORD_CREADOR)

    ticket = _subir_ticket(cliente, creator_a, brand_a)
    assert ticket.status_code == 201, ticket.text
    bandeja.procesar_pendientes()
    aviso = correo_en_produccion.para(revisora.email)[0]
    assert "$1,250.50" in aviso["subject"] and "/validacion" in aviso["html"]

    rechazo = logged_in_admin.post(
        f"/api/tickets/{ticket.json()['id']}/rechazar", json={"reason": "Falta la factura"}
    )
    assert rechazo.status_code == 200, rechazo.text
    bandeja.procesar_pendientes()
    respuesta = correo_en_produccion.para(creador_user.email)[0]
    assert "rechazado" in respuesta["subject"] and "Falta la factura" in respuesta["text"]


def test_la_lista_configurada_manda_sobre_el_paquete(db, creator_a, brand_a, admin_user):
    configuracion.guardar(db, {"avisos_tickets": ["finanzas@pruebas.test"]}, None)
    ticket = make_ticket(db, creator=creator_a, brand=brand_a, status="pendiente",
                         actor_user_id=admin_user.id)

    assert avisos.ticket_pendiente(db, ticket, admin_user) == 1
    assert _mensajes(db)[0].destinatario == "finanzas@pruebas.test"


def test_un_ticket_de_admin_no_avisa_a_nadie(db, brand_a, creator_a, logged_in_admin, _uploads_temporales):
    configuracion.guardar(db, {"avisos_tickets": ["finanzas@pruebas.test"]}, None)
    assert _subir_ticket(logged_in_admin, creator_a, brand_a).status_code == 201
    assert _mensajes(db) == []


def test_un_aviso_apagado_no_se_encola(db):
    configuracion.guardar(db, {"avisos_apagados": ["cuenta_creada"]}, None)
    assert _encolar() is False
    assert _mensajes(db) == []


def test_encolar_nunca_lanza(db, monkeypatch):
    monkeypatch.setattr(configuracion, "leer", lambda *_: 1 / 0)
    assert _encolar() is False


# ── Contenido ───────────────────────────────────────────────────────────────


def test_lo_que_escribe_una_persona_va_escapado():
    mensaje = plantillas.construir(
        "ticket_resuelto",
        {"creador": "<script>alert(1)</script>", "monto": 10, "aprobado": False,
         "motivo": '"><img src=x>', "marca": "A&B"},
        "https://gocreate.test",
    )
    html = a_html(mensaje, "https://gocreate.test")
    assert "<script>" not in html and "<img" not in html
    assert "&lt;script&gt;" in html and "A&amp;B" in html
    assert "Motivo del rechazo" in a_texto(mensaje, "https://gocreate.test")


def test_ninguna_plantilla_lleva_emojis():
    variables = {
        "folio": "CE-0001", "responsable": "Ana", "destinatario_nombre": "Mel", "creador": "Ana",
        "monto": 5, "nombre": "Ana", "usuario": "ana", "password": "x", "equipos": ["Cámara"],
    }
    for nombre in plantillas.PLANTILLAS:
        mensaje = plantillas.construir(nombre, variables, "https://gocreate.test", True)
        todo = mensaje.asunto + a_texto(mensaje, "https://gocreate.test")
        assert all(ord(c) < 0x2600 for c in todo), nombre


# ── Pantalla de administracion ──────────────────────────────────────────────


def test_la_llave_se_guarda_cifrada_y_nunca_vuelve(db, logged_in_superadmin):
    respuesta = logged_in_superadmin.put(
        "/api/correo", json={"api_key": KEY, "remitente": "Avisos@Pruebas.test"}
    )
    assert respuesta.status_code == 200
    cuerpo = respuesta.json()
    assert (cuerpo["tiene_key"], cuerpo["origen_key"], cuerpo["key_terminacion"]) == (True, "pantalla", "7890")
    assert cuerpo["remitente"] == "avisos@pruebas.test"
    assert KEY not in respuesta.text
    assert KEY not in logged_in_superadmin.get("/api/correo").text
    assert KEY not in db.get(ConfiguracionCorreo, 1).api_key_cifrada
    bitacora = db.query(models.AuditLog).filter(models.AuditLog.action == "correo.config").one()
    assert "api_key" in bitacora.details and KEY not in bitacora.details

    sin_llave = logged_in_superadmin.put("/api/correo", json={"quitar_api_key": True}).json()
    assert sin_llave["tiene_key"] is False


def test_una_llave_mal_escrita_no_se_repite_en_el_error(logged_in_superadmin):
    respuesta = logged_in_superadmin.put("/api/correo", json={"api_key": "clave-equivocada-123"})
    assert respuesta.status_code == 422
    assert "clave-equivocada-123" not in respuesta.text


@pytest.mark.parametrize(
    "cuerpo",
    [
        {"remitente": "no-es-correo"},
        {"modo": "turbo"},
        {"url_publica": "javascript:alert(1)"},
        {"permitidos": ["a@b.com", "malo"]},
        {"avisos_apagados": ["inventado"]},
        {"nombre_remitente": "Equipo <x@y.com>"},
    ],
)
def test_valida_lo_capturado(logged_in_superadmin, cuerpo):
    assert logged_in_superadmin.put("/api/correo", json=cuerpo).status_code == 422


def test_solo_el_superadmin_entra(logged_in_admin):
    assert logged_in_admin.get("/api/correo").status_code == 403
    assert logged_in_admin.put("/api/correo", json={"modo": "produccion"}).status_code == 403
    assert logged_in_admin.post("/api/correo/prueba", json={"destinatario": "a@b.com"}).status_code == 403


def test_el_correo_de_prueba_sale_en_el_momento_y_tiene_tope(db, resend_falso, logged_in_superadmin):
    sin_llave = logged_in_superadmin.post("/api/correo/prueba", json={"destinatario": "a@pruebas.test"})
    assert sin_llave.status_code == 409

    configuracion.guardar(db, {"api_key": KEY, "remitente": "avisos@pruebas.test"}, None)
    for _ in range(5):
        respuesta = logged_in_superadmin.post("/api/correo/prueba", json={"destinatario": "a@pruebas.test"})
        assert respuesta.json() == {"enviado": True, "detalle": None}
    assert len(resend_falso.enviados) == 5
    tope = logged_in_superadmin.post("/api/correo/prueba", json={"destinatario": "a@pruebas.test"})
    assert tope.status_code == 429


def test_la_prueba_dice_por_que_fallo(db, resend_falso, logged_in_superadmin):
    configuracion.guardar(db, {"api_key": KEY, "remitente": "avisos@pruebas.test"}, None)
    resend_falso.fallos = [_error_http(403, "validation_error", "The domain is not verified")]
    respuesta = logged_in_superadmin.post("/api/correo/prueba", json={"destinatario": "a@pruebas.test"})
    assert respuesta.json()["enviado"] is False
    assert "domain is not verified" in respuesta.json()["detalle"]


def test_la_bandeja_enmascara_direcciones_y_no_trae_contenido(db, logged_in_superadmin):
    _encolar()
    respuesta = logged_in_superadmin.get("/api/correo/mensajes")
    assert respuesta.status_code == 200
    item = respuesta.json()["items"][0]
    assert item["destinatario"] == "an•••@pruebas.test"
    assert "Temporal-secreta1" not in respuesta.text
    assert respuesta.json()["resumen"] == {"pendiente": 1}


# ── Proceso de fondo ────────────────────────────────────────────────────────


def test_el_proceso_de_fondo_despierta_al_encolar(db, monkeypatch):
    monkeypatch.setenv("EMAIL_EJECUTOR", "true")
    with TestClient(app):
        _encolar("fondo")
        for _ in range(100):
            if _mensajes(db)[0].estado == "simulado":
                break
            time.sleep(0.05)
        assert _mensajes(db)[0].estado == "simulado"
    assert bandeja.al_encolar is None

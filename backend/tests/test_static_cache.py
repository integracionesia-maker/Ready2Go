"""Cache-Control de los archivos del frontend (actualizacion automatica de la app).

Lo que importa: `version.json` NUNCA se guarda (si el navegador o Cloudflare lo guardan,
la app abierta no se entera de la version nueva) y el HTML/service worker siempre se
revalidan; los archivos con huella en el nombre se guardan un ano.
"""

import os

import pytest
from fastapi.testclient import TestClient

from app.main import app
from app.static_cache import (
    IMMUTABLE,
    NO_STORE,
    REVALIDATE,
    SHORT,
    cache_control_for,
)

DIST = os.path.realpath(
    os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(__file__))), "frontend", "dist")
)


@pytest.mark.parametrize(
    "ruta, esperado",
    [
        ("version.json", NO_STORE),
        ("/version.json", NO_STORE),
        ("historial-versiones.json", NO_STORE),
        ("assets/index-AbC123.js", IMMUTABLE),
        ("assets/fonts/inter-latin.woff2", IMMUTABLE),
        ("index.html", REVALIDATE),
        ("sw.js", REVALIDATE),
        ("manifest.webmanifest", REVALIDATE),
        ("sin-conexion.html", REVALIDATE),
        ("favicon.png", SHORT),
        ("icon-192.png", SHORT),
        ("", SHORT),
    ],
)
def test_cache_control_por_archivo(ruta, esperado):
    assert cache_control_for(ruta) == esperado


def test_una_ruta_del_cliente_responde_index_y_se_revalida():
    assert cache_control_for("equipos/inventario", is_file=False) == REVALIDATE


def test_un_archivo_parecido_a_assets_pero_fuera_de_la_carpeta_no_es_inmutable():
    # `assetsfoo.js` o `x/assets/a.js` no son de la carpeta de assets con huella.
    assert cache_control_for("assetsfoo.js") == SHORT
    assert cache_control_for("x/assets/a.js") == SHORT


needs_dist = pytest.mark.skipif(
    not os.path.isfile(os.path.join(DIST, "index.html")),
    reason="frontend/dist no esta compilado en este equipo",
)


@needs_dist
def test_el_servidor_manda_version_json_sin_cache():
    if not os.path.isfile(os.path.join(DIST, "version.json")):
        pytest.skip("el dist compilado es anterior a la actualizacion automatica")
    r = TestClient(app).get("/version.json")
    assert r.status_code == 200
    assert r.headers["cache-control"] == "no-store"
    cuerpo = r.json()
    assert isinstance(cuerpo["id"], str) and cuerpo["id"]


@needs_dist
def test_el_servidor_revalida_el_html_y_las_rutas_del_cliente():
    cliente = TestClient(app)
    assert cliente.get("/").headers["cache-control"] == "no-cache"
    assert cliente.get("/equipos/inventario").headers["cache-control"] == "no-cache"


@needs_dist
def test_el_servidor_guarda_un_ano_los_assets_con_huella():
    carpeta = os.path.join(DIST, "assets")
    archivo = next(f for f in sorted(os.listdir(carpeta)) if f.endswith(".js"))
    r = TestClient(app).get(f"/assets/{archivo}")
    assert r.status_code == 200
    assert r.headers["cache-control"] == IMMUTABLE


@needs_dist
def test_el_servidor_no_deja_leer_fuera_de_dist():
    r = TestClient(app).get("/..%2f..%2fbackend%2f.env")
    assert "JWT_SECRET_KEY" not in r.text

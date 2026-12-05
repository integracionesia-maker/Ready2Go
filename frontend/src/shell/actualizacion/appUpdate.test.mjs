import assert from "node:assert/strict";
import { test } from "node:test";

import { _setBuildForTests, canAutoReload, currentBuild, fetchLatestBuild, isBusy, isGuardedRoute, isNewBuild, noteAutoReload } from "./appUpdate.js";

const respuesta = (cuerpo, ok = true) => ({ ok, json: async () => cuerpo });

test("en pruebas y en desarrollo la versión es «dev» y nunca hay versión nueva", () => {
  _setBuildForTests("dev");
  assert.equal(currentBuild(), "dev");
  assert.equal(isNewBuild("cualquiera"), false);
});

test("hay versión nueva solo si el servidor dice otra distinta", () => {
  _setBuildForTests("abc-1");
  assert.equal(isNewBuild("abc-1"), false);
  assert.equal(isNewBuild("def-2"), true);
  assert.equal(isNewBuild(null), false);
  assert.equal(isNewBuild(""), false);
});

test("fetchLatestBuild lee el id, sin caché y sin credenciales", async () => {
  let pedido;
  const id = await fetchLatestBuild(async (url, opciones) => {
    pedido = { url, opciones };
    return respuesta({ id: "9079579-mj4k2", construido: "2026-12-04T00:00:00Z" });
  });
  assert.equal(id, "9079579-mj4k2");
  assert.match(pedido.url, /^\/version\.json\?t=\d+$/);
  assert.equal(pedido.opciones.cache, "no-store");
  assert.equal(pedido.opciones.credentials, "omit");
});

test("ante cualquier duda fetchLatestBuild devuelve null (no se hace nada)", async () => {
  assert.equal(await fetchLatestBuild(async () => respuesta({}, false)), null);
  assert.equal(await fetchLatestBuild(async () => respuesta({ id: 42 })), null);
  assert.equal(await fetchLatestBuild(async () => respuesta({ id: "con espacios y <script>" })), null);
  assert.equal(await fetchLatestBuild(async () => respuesta(null)), null);
  assert.equal(await fetchLatestBuild(async () => ({ ok: true, json: async () => { throw new Error("no es JSON"); } })), null);
  assert.equal(await fetchLatestBuild(async () => { throw new Error("sin red"); }), null);
});

test("el asistente de Nuevo préstamo es pantalla protegida; el resto no", () => {
  assert.equal(isGuardedRoute("/equipos/nuevo"), true);
  assert.equal(isGuardedRoute("/equipos/nuevo/"), true);
  assert.equal(isGuardedRoute("/equipos"), false);
  assert.equal(isGuardedRoute("/equipos/nuevos-equipos"), false);
  assert.equal(isGuardedRoute("/equipos/prestamo/CE-0007"), false);
  assert.equal(isGuardedRoute("/dashboard"), false);
  assert.equal(isGuardedRoute(undefined), false);
});

function documentoFalso({ activo = null, dialogo = false } = {}) {
  const body = {};
  return { body, activeElement: activo ?? body, querySelector: () => (dialogo ? {} : null) };
}

test("isBusy: escribiendo en un campo o con una ventana abierta", () => {
  assert.equal(isBusy(documentoFalso()), false);
  assert.equal(isBusy(documentoFalso({ activo: { tagName: "INPUT" } })), true);
  assert.equal(isBusy(documentoFalso({ activo: { tagName: "TEXTAREA" } })), true);
  assert.equal(isBusy(documentoFalso({ activo: { tagName: "SELECT" } })), true);
  assert.equal(isBusy(documentoFalso({ activo: { tagName: "DIV", isContentEditable: true } })), true);
  assert.equal(isBusy(documentoFalso({ activo: { tagName: "BUTTON" } })), false);
  assert.equal(isBusy(documentoFalso({ dialogo: true })), true);
});

function almacenFalso(inicial = {}) {
  const datos = { ...inicial };
  return { getItem: (k) => datos[k] ?? null, setItem: (k, v) => { datos[k] = v; } };
}

test("tope de recargas automáticas: 2 cada 10 minutos", () => {
  const almacen = almacenFalso();
  const t0 = 1_000_000;
  assert.equal(canAutoReload(t0, almacen), true);
  noteAutoReload(t0, almacen);
  assert.equal(canAutoReload(t0 + 1_000, almacen), true);
  noteAutoReload(t0 + 1_000, almacen);
  assert.equal(canAutoReload(t0 + 2_000, almacen), false);
  // Pasada la ventana de 10 minutos vuelve a poder.
  assert.equal(canAutoReload(t0 + 10 * 60 * 1000 + 1_001, almacen), true);
});

test("un registro dañado no rompe nada ni bloquea", () => {
  assert.equal(canAutoReload(1, almacenFalso({ gocreate_recargas_auto: "{no es json" })), true);
  assert.equal(canAutoReload(1, almacenFalso({ gocreate_recargas_auto: '"texto"' })), true);
  const sinEspacio = { getItem: () => null, setItem: () => { throw new Error("cuota"); } };
  assert.doesNotThrow(() => noteAutoReload(1, sinEspacio));
});

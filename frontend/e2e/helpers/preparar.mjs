// Precondiciones que un spec no debe dar por hechas: sobre una base recién
// sembrada (`seed_auth.py` + `migrate_rbac_aditivo.py`) el superadmin tiene
// cambio de contraseña pendiente y no hay marcas, equipos ni creadores.
//
// Todo va por la API o la interfaz reales, nunca escribiendo en la base.

import { expect, request as apiModule } from "@playwright/test";

export const SUPERADMIN = { username: "superadmin", password: process.env.E2E_SUPERADMIN_PASSWORD || "" };

async function entrar(api) {
  const login = await api.post("/api/auth/login", {
    data: { identificador: SUPERADMIN.username, password: SUPERADMIN.password },
  });
  expect(login.ok(), `login de superadmin: ${await login.text()}`).toBeTruthy();
  return (await login.json()).user;
}

/**
 * Sesión de API como superadmin, ya sin cambio de contraseña pendiente. No rota
 * la contraseña (la vuelve a fijar igual), así que se puede llamar las veces que
 * haga falta. Quien la pide la cierra con `dispose()`.
 */
export async function apiSuperadmin() {
  const api = await apiModule.newContext();
  const usuario = await entrar(api);
  if (usuario.must_change_password) {
    const cambio = await api.post("/api/auth/change-password", {
      data: { current_password: SUPERADMIN.password, new_password: SUPERADMIN.password },
    });
    expect(cambio.ok(), `quitar el cambio pendiente: ${await cambio.text()}`).toBeTruthy();
    await entrar(api);
  }
  return api;
}

/** Al menos una marca activa (el asistente de préstamo la exige). */
export async function asegurarMarca(api, nombre = "Marca E2E") {
  const marcas = await (await api.get("/api/brands/")).json();
  if (marcas.some((m) => m.is_active)) return;
  const creada = await api.post("/api/brands/", { data: { name: nombre, priority: "media" } });
  expect(creada.ok(), `crear marca: ${await creada.text()}`).toBeTruthy();
}

/** Una razón social con RFC: sin ella no se puede generar la carta responsiva y
 * confirmar un préstamo falla. */
export async function asegurarEmisora(api) {
  const empresas = await (await api.get("/api/empresas/")).json();
  if (empresas.some((e) => e.is_active && e.rfc)) return;
  const creada = await api.post("/api/empresas/", {
    data: { razon_social: "Emisora de prueba E2E", rfc: "XAXX010101000", direccion: "Calle de prueba 1", ciudad: "Prueba" },
  });
  expect(creada.ok(), `crear razón social: ${await creada.text()}`).toBeTruthy();
}

/** Al menos `minimo` equipos libres en el inventario. */
export async function asegurarEquiposLibres(api, minimo) {
  const libres = await api.get("/api/equipment/?disponible=true&limit=200");
  expect(libres.ok(), await libres.text()).toBeTruthy();
  const hay = (await libres.json()).items.length;
  for (let i = hay; i < minimo; i++) {
    const creado = await api.post("/api/equipment/", { data: { nombre: `Equipo E2E ${Date.now()}-${i}` } });
    expect(creado.ok(), `crear equipo: ${await creado.text()}`).toBeTruthy();
  }
}

/**
 * Da de alta un creador desde Administración → Creadores (la pestaña ya abierta).
 * El alta crea también su cuenta; devuelve la contraseña temporal.
 */
export async function crearCreadorPorUI(page, { nombre, usuario, correo, monto, periodo }) {
  await page.click('button:has-text("Nuevo Creador")');
  const modal = page.locator(".fixed.inset-0");
  await modal.getByPlaceholder("Nombre del creador...").fill(nombre);
  if (monto !== undefined) await modal.locator('input[type="number"]').fill(String(monto));
  if (periodo) await modal.locator("select").selectOption(periodo);
  await modal.locator('input[maxlength="50"]').fill(usuario);
  await modal.locator('input[type="email"]').fill(correo);
  const [respuesta] = await Promise.all([
    page.waitForResponse((r) => r.url().includes("/api/creators") && r.request().method() === "POST"),
    modal.locator('button[type="submit"]').click(),
  ]);
  expect(respuesta.ok(), `crear creador ${usuario}: ${await respuesta.text()}`).toBeTruthy();
  const { temporary_password: temporal } = await respuesta.json();
  expect(temporal, "el alta de un creador debe devolver su contraseña temporal").toBeTruthy();
  // El formulario se queda abierto mostrando la contraseña: se cierra a mano.
  await modal.getByRole("button", { name: "Cerrar" }).first().click();
  await expect(modal).toHaveCount(0);
  return temporal;
}

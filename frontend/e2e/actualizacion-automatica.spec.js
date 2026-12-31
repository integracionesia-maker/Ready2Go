// @ts-check
import { test, expect } from "@playwright/test";
import { apiSuperadmin } from "./helpers/preparar.mjs";

/**
 * Actualización automática de la app e historial de versiones (04/12/2026).
 *
 * La app abierta consulta `/version.json` (el servidor lo manda sin caché); si el id ya no es el
 * suyo, avisa y se recarga sola. Aquí se simula el despliegue contestando otro id desde el
 * navegador (no hace falta compilar dos versiones). `node e2e/correr.mjs actualizacion-automatica`
 * levanta su entorno con el build de producción, que es el único que lleva identificador: en
 * desarrollo la versión es «dev» y el detector no hace nada.
 */

const SUPERADMIN_PASSWORD = process.env.E2E_SUPERADMIN_PASSWORD || "";
const VERSION_NUEVA = { id: "despliegue-simulado-1", version: "9.9.9", commit: "abc1234", construido: "2026-12-05T00:00:00.000Z" };

async function entrar(page) {
  await page.goto("/login");
  await page.fill('input[autocomplete="username"]', "superadmin");
  await page.fill('input[autocomplete="current-password"]', SUPERADMIN_PASSWORD);
  await Promise.all([page.waitForResponse((r) => r.url().includes("/api/auth/login")), page.click('button[type="submit"]')]);
  await expect(page).not.toHaveURL(/\/login/);
}

/** Desde ahora el servidor «dice» que hay otra versión. */
async function anunciarVersionNueva(page) {
  await page.route("**/version.json*", (ruta) =>
    ruta.fulfill({ status: 200, contentType: "application/json", headers: { "cache-control": "no-store" }, body: JSON.stringify(VERSION_NUEVA) }),
  );
}

test.describe("Actualización automática de la app", () => {
  test.skip(!SUPERADMIN_PASSWORD, "Define E2E_SUPERADMIN_PASSWORD con la contraseña sembrada por seed_auth.py");

  test.beforeAll(async () => {
    await (await apiSuperadmin()).dispose();
  });

  test("el build publica version.json y el historial de versiones de la misma compilación", async ({ request }) => {
    const version = await request.get("/version.json");
    expect(version.status()).toBe(200);
    const cuerpo = await version.json();
    expect(cuerpo.id).toMatch(/^[A-Za-z0-9._-]{1,64}$/);

    const historial = await request.get("/historial-versiones.json");
    expect(historial.status()).toBe(200);
    const datos = await historial.json();
    expect(datos.id).toBe(cuerpo.id); // el historial es el de la misma compilación
    expect(datos.entradas.length).toBeGreaterThan(0);
    expect(datos.entradas[0]).toMatchObject({ fecha: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/), titulo: expect.any(String) });
    // Los encabezados de caché (version.json nunca se guarda, el HTML siempre se revalida) los pone
    // el backend en producción y se prueban en backend/tests/test_static_cache.py: aquí el
    // frontend lo sirve `vite preview`, que no es el mismo servidor.
  });

  test("con la misma versión no pasa nada", async ({ page }) => {
    await entrar(page);
    await page.evaluate(() => {
      window.__marcaDeCarga = "sigo-aqui";
    });
    await page.waitForTimeout(6_000); // la primera consulta es a los 4 s
    await expect(page.getByTestId("aviso-version-nueva")).toBeHidden();
    expect(await page.evaluate(() => window.__marcaDeCarga)).toBe("sigo-aqui");
  });

  test("una versión nueva avisa y «Actualizar» recarga la app", async ({ page }) => {
    await entrar(page);
    await anunciarVersionNueva(page);
    await page.evaluate(() => {
      window.__marcaDeCarga = "version-vieja";
    });

    const aviso = page.getByTestId("aviso-version-nueva");
    await expect(aviso).toBeVisible({ timeout: 70_000 }); // 4 s la primera vez; hasta 60 s si ya había pasado
    await expect(aviso).toContainText("Se actualizará sola");

    await Promise.all([page.waitForEvent("load"), page.getByTestId("aviso-version-actualizar").click()]);
    expect(await page.evaluate(() => window.__marcaDeCarga)).toBeUndefined(); // la página se recargó de verdad
  });

  test("con una versión nueva esperando, al cambiar de pantalla se abre ya actualizada", async ({ page }) => {
    await entrar(page);
    await page.goto("/equipos/inventario");
    await anunciarVersionNueva(page);
    await page.evaluate(() => {
      window.__marcaDeCarga = "version-vieja";
    });
    await expect(page.getByTestId("aviso-version-nueva")).toBeVisible({ timeout: 70_000 });

    await Promise.all([page.waitForEvent("load"), page.getByRole("link", { name: /historial/i }).first().click()]);
    expect(await page.evaluate(() => window.__marcaDeCarga)).toBeUndefined();
  });

  test("en el asistente de Nuevo préstamo no se recarga sola: avisa que será al cambiar de pantalla", async ({ page }) => {
    await entrar(page);
    await page.goto("/equipos/nuevo");
    await anunciarVersionNueva(page);
    await page.evaluate(() => {
      window.__marcaDeCarga = "capturando";
    });

    const aviso = page.getByTestId("aviso-version-nueva");
    await expect(aviso).toBeVisible({ timeout: 70_000 });
    await expect(aviso).toContainText("al cambiar de pantalla");
    // Aunque la persona esté quieta, no se recarga a media captura.
    await page.waitForTimeout(8_000);
    expect(await page.evaluate(() => window.__marcaDeCarga)).toBe("capturando");
  });

  test("el menú de la cuenta abre el historial de versiones y marca la versión actual", async ({ page }) => {
    await entrar(page);
    await page.getByRole("button", { name: "Tu cuenta" }).click();
    await page.getByTestId("abrir-historial-versiones").click();

    const panel = page.getByRole("dialog", { name: "Historial de versiones" });
    await expect(panel).toBeVisible();
    await expect(panel.getByText("Versión actual", { exact: true })).toHaveCount(1);
    await expect(panel.getByTestId("historial-versiones").locator("li").first()).toBeVisible();
    expect(await panel.getByTestId("historial-versiones").locator("li").count()).toBeGreaterThan(3);

    await page.keyboard.press("Escape");
    await expect(panel).toBeHidden();
  });
});

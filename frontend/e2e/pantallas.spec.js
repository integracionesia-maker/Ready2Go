// @ts-check
import { test, expect } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { RUTAS, ANCHOS, medirPantalla, pantallaVacia, dashboardSinGraficos } from "./helpers/pantallas.mjs";
import { ratio, sobre } from "./helpers/contraste.mjs";
import { sembrarDemo } from "./helpers/sembrar-demo.mjs";

// Formaliza el verificador de capturas (B-I05): recorre las 10 rutas en
// 1280x800 y 390x844 (20 capturas), falla si una pantalla sale vacía o si
// el dashboard monta cero gráficos Apex (R-I04), y mide el contraste real
// del texto sobre las superficies de cristal. Un solo login con
// storageState para las 20 capturas (rate limit 30/15min por IP).

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const AUTH_DIR = path.join(__dirname, ".auth");
const SCREENSHOTS_DIR = path.join(__dirname, ".screenshots");
const STORAGE_STATE_PATH = path.join(AUTH_DIR, "pantallas-admin.json");

const SUPERADMIN_USERNAME = "superadmin";
const SUPERADMIN_SEED_PASSWORD = process.env.E2E_SUPERADMIN_PASSWORD || "";
const RUN_ID = Date.now();
const SUPERADMIN_NEW_PASSWORD = `SuperPantallasE2E${RUN_ID}!`;

async function login(page, identificador, password) {
  await page.goto("/login");
  await page.fill('input[autocomplete="username"]', identificador);
  await page.fill('input[autocomplete="current-password"]', password);
  await Promise.all([
    page.waitForResponse((resp) => resp.url().includes("/api/auth/login")),
    page.click('button[type="submit"]'),
  ]);
}

test.describe.serial("Verificador de pantallas (B-I05)", () => {
  test.skip(!SUPERADMIN_SEED_PASSWORD, "Define E2E_SUPERADMIN_PASSWORD con la contraseña sembrada por seed_auth.py");

  test("bootstrap: sesión + datos reales (evita R-I04), guarda storageState", async ({ page }) => {
    fs.mkdirSync(AUTH_DIR, { recursive: true });
    fs.mkdirSync(SCREENSHOTS_DIR, { recursive: true });

    await login(page, SUPERADMIN_USERNAME, SUPERADMIN_SEED_PASSWORD);
    await expect(page).toHaveURL(/\/perfil/);
    const pw = page.locator('input[type="password"]');
    await pw.nth(0).fill(SUPERADMIN_SEED_PASSWORD);
    await pw.nth(1).fill(SUPERADMIN_NEW_PASSWORD);
    await pw.nth(2).fill(SUPERADMIN_NEW_PASSWORD);
    await page.click('button:has-text("Actualizar contraseña")');
    await expect(page.getByText("Contraseña actualizada.")).toBeVisible();

    // 1 creador + 1 marca + 1 ticket real (auto-aprobado por venir de
    // superadmin) para que /dashboard tenga algo que graficar en vez de
    // pintar el estado "Sin datos" con la DB "llena" (R-I04, trampa ya
    // pagada en I0: hay que aprobar por la API real, no tocar la DB).
    // B-I06: este bootstrap vivía aquí mismo, hardcodeado; ahora es
    // e2e/helpers/sembrar-demo.mjs, genérico y reusable por otros specs.
    await sembrarDemo(page, { sufijo: RUN_ID });

    await page.context().storageState({ path: STORAGE_STATE_PATH });
  });

  for (const ancho of ANCHOS) {
    test(`pantalla /login en ${ancho.nombre} (sin sesión)`, async ({ browser }) => {
      const context = await browser.newContext({ viewport: { width: ancho.width, height: ancho.height } });
      const page = await context.newPage();
      await page.goto("/login", { waitUntil: "networkidle" });
      await page.waitForTimeout(300);

      const medicion = await medirPantalla(page);
      expect(pantallaVacia(medicion), `/login vacía en ${ancho.nombre}: ${JSON.stringify(medicion)}`).toBe(false);

      await page.screenshot({ path: path.join(SCREENSHOTS_DIR, `login-${ancho.nombre}.png`) });
      await context.close();
    });

    for (const ruta of RUTAS.filter((r) => r !== "/login")) {
      const nombreArchivo = ruta === "/" ? "home" : ruta.replace("/", "");

      test(`pantalla ${ruta} en ${ancho.nombre}`, async ({ browser }) => {
        const context = await browser.newContext({
          storageState: STORAGE_STATE_PATH,
          viewport: { width: ancho.width, height: ancho.height },
        });
        const page = await context.newPage();
        await page.goto(ruta, { waitUntil: "networkidle" });
        await page.waitForTimeout(300);

        const medicion = await medirPantalla(page);
        expect(pantallaVacia(medicion), `${ruta} vacía en ${ancho.nombre}: ${JSON.stringify(medicion)}`).toBe(false);
        expect(
          dashboardSinGraficos(ruta, medicion),
          `${ruta} sin gráficos Apex en ${ancho.nombre}: ${JSON.stringify(medicion)}`
        ).toBe(false);

        await page.screenshot({ path: path.join(SCREENSHOTS_DIR, `${nombreArchivo}-${ancho.nombre}.png`) });
        await context.close();
      });
    }
  }

  // El cromo (cabecera, menú, barra inferior) es translúcido a propósito, así que
  // se mide lo que de verdad se ve: cada capa pintada sobre el color de la
  // página, que es lo que queda debajo (la franja de la cabecera oculta lo que
  // pasa al desplazar). Los textos con fondo sólido propio (botones, insignias)
  // no están «sobre cristal» y quedan fuera.
  // Un solo test con comprobaciones suaves: así se listan todas las fallas y no
  // solo la primera (el bloque es serial y una falla salta lo que sigue).
  test("contraste medido: texto sobre cristal >= 4.5:1", async ({ browser }) => {
    test.setTimeout(60_000);
    for (const ancho of ANCHOS) {
      for (const ruta of ["/", "/dashboard"]) {
        const context = await browser.newContext({
          storageState: STORAGE_STATE_PATH,
          viewport: { width: ancho.width, height: ancho.height },
        });
        const page = await context.newPage();
        await page.goto(ruta, { waitUntil: "networkidle" });
        await page.waitForTimeout(500); // las entradas animadas parten de opacidad 0

        const textos = await page.evaluate(() => {
          const alfa = (c) => {
            if (c === "transparent") return 0;
            const m = c.match(/^rgba\([^)]*,\s*([\d.]+)\)$/) || c.match(/\/\s*([\d.]+)\)$/);
            return m ? Number(m[1]) : 1;
          };
          const fondo = (el) => getComputedStyle(el).backgroundColor;
          const pagina = [fondo(document.documentElement), fondo(document.body)].filter((c) => alfa(c) > 0);
          const salida = [];
          for (const cristal of document.querySelectorAll(".glass, .go-titulo, .go-panel")) {
            if (!cristal.checkVisibility({ visibilityProperty: true, opacityProperty: true })) continue;
            for (const nodo of [cristal, ...cristal.querySelectorAll("*")]) {
              const texto = Array.from(nodo.childNodes)
                .filter((n) => n.nodeType === 3)
                .map((n) => n.textContent.trim())
                .join(" ")
                .trim();
              if (!texto || !nodo.checkVisibility({ visibilityProperty: true, opacityProperty: true })) continue;
              if (nodo.getBoundingClientRect().width < 2 || nodo.closest(":disabled")) continue;
              const camino = [];
              for (let el = nodo; el && el !== cristal; el = el.parentElement) camino.unshift(el);
              if (camino.some((el) => !el.classList.contains("veil") && alfa(fondo(el)) === 1)) continue;
              const capas = [...pagina, ...[cristal, ...camino].map(fondo).filter((c) => alfa(c) > 0)];
              salida.push({ texto: texto.slice(0, 40), color: getComputedStyle(nodo).color, capas });
            }
          }
          return salida;
        });

        expect(textos.length, `Ningún texto sobre cristal en ${ruta}`).toBeGreaterThan(0);
        const medidos = textos.map(({ texto, color, capas }) => {
          const detras = sobre(capas);
          return { texto, contraste: Number(ratio(sobre([detras, color]), detras).toFixed(2)), color, detras };
        });
        const bajos = medidos.filter((m) => m.contraste < 4.5);
        expect.soft(bajos, `Contraste insuficiente en ${ruta} (${ancho.nombre})`).toEqual([]);
        console.log(`  ${ruta} ${ancho.nombre}: ${medidos.length} textos, mínimo ${Math.min(...medidos.map((m) => m.contraste))}:1`);

        await context.close();
      }
    }
  });
});

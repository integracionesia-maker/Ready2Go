// @ts-check
import { test, expect } from "@playwright/test";
import { crearCreadorPorUI } from "./helpers/preparar.mjs";

// Cubre el flujo de negocio del paquete R12: gastos generales (crear, listar,
// exportar a PDF, borrado lógico/físico) y borrado lógico/físico de tickets
// reflejado en Gastos y Dashboard. Detalle de reglas en
// doc/gastos-generales-manual.md y doc/borrado-tickets.md.
//
// Nota: el backend limita a 30 logins/15min por IP (rate limiting, ver
// security.py) — correr este archivo junto con los demás .spec.js en una
// sola invocación puede acercarse al límite. Para una corrida limpia,
// ejecuta cada archivo por separado (ver doc/auth-manual-usuario.md §Pruebas).

const RUN_ID = Date.now();

const SUPERADMIN_USERNAME = "superadmin";
const SUPERADMIN_SEED_PASSWORD = process.env.E2E_SUPERADMIN_PASSWORD || "";
// Contraseña a la que puede haber quedado el superadmin tras otro archivo de
// la suite en la misma invocación de Playwright (ver auth.spec.js).
const SUPERADMIN_KNOWN_ROTATED_PASSWORD = "SuperClaveE2ENueva123!";
const SUPERADMIN_GASTOS_PASSWORD = `SuperGastosE2E${RUN_ID}!`;

const ADMIN = {
  username: `admin.gastos.${RUN_ID}`,
  email: `admin.gastos.${RUN_ID}@test.com`,
  fullName: `Admin Gastos ${RUN_ID}`,
  password: "AdminGastosClave123!",
  newPassword: "AdminGastosClaveNueva123!",
};

// La cuenta del creador nace con su alta: la contraseña temporal se conoce ahí.
const CREADOR = {
  username: `creador.gastos.${RUN_ID}`,
  email: `creador.gastos.${RUN_ID}@test.com`,
  password: "",
  newPassword: "CreadorGastosClaveNueva123!",
};

const CREATOR_NAME = `Creador Gastos ${RUN_ID}`;
const BRAND_NAME = `Marca Gastos ${RUN_ID}`;

const EXPENSE_DESC_A = `Suscripción software E2E ${RUN_ID}`;
const EXPENSE_DESC_B = `Servicio de hosting E2E ${RUN_ID}`;
const EXPENSE_AMOUNT_A = 350;
const EXPENSE_AMOUNT_B = 480;

async function login(page, identificador, password) {
  await page.goto("/login");
  await page.fill('input[autocomplete="username"]', identificador);
  await page.fill('input[autocomplete="current-password"]', password);
  await Promise.all([
    page.waitForResponse((resp) => resp.url().includes("/api/auth/login")),
    page.click('button[type="submit"]'),
  ]);
}

async function changePasswordOnForcedPerfil(page, currentPassword, newPassword) {
  await expect(page).toHaveURL(/\/perfil/);
  const pw = page.locator('input[type="password"]');
  await pw.nth(0).fill(currentPassword);
  await pw.nth(1).fill(newPassword);
  await pw.nth(2).fill(newPassword);
  await page.click('button:has-text("Actualizar contraseña")');
  await expect(page.getByText("Contraseña actualizada.")).toBeVisible();
}

async function logout(page) {
  await page.click('button[aria-haspopup="true"]');
  await page.click('button:has-text("Cerrar sesión")');
  await expect(page).toHaveURL(/\/login/);
}

/** Login resiliente de superadmin: ver la misma estrategia en
 * presupuesto-flujo-completo.spec.js (prueba la contraseña sembrada y la que
 * pudo haber quedado tras un cambio forzado de otro archivo de la suite). */
let superadminActivePassword = null;
async function loginSuperadmin(page) {
  if (superadminActivePassword) {
    await login(page, SUPERADMIN_USERNAME, superadminActivePassword);
    return;
  }
  const candidates = [SUPERADMIN_SEED_PASSWORD, SUPERADMIN_KNOWN_ROTATED_PASSWORD].filter(Boolean);
  let logged = false;
  for (const candidate of candidates) {
    await login(page, SUPERADMIN_USERNAME, candidate);
    const wrongCreds = await page
      .getByText("Usuario o contraseña incorrectos.")
      .isVisible()
      .catch(() => false);
    if (!wrongCreds) {
      superadminActivePassword = candidate;
      logged = true;
      break;
    }
  }
  if (!logged) {
    throw new Error("No se pudo iniciar sesión como superadmin con ninguna contraseña candidata.");
  }
  if (page.url().includes("/perfil")) {
    await changePasswordOnForcedPerfil(page, superadminActivePassword, SUPERADMIN_GASTOS_PASSWORD);
    superadminActivePassword = SUPERADMIN_GASTOS_PASSWORD;
  }
}

/** La tarjeta KPI del Dashboard con ese título (dentro del contenido: el menú
 * también es una superficie de cristal y repite algunos nombres). */
function tarjetaKpi(page, titulo) {
  return page.getByRole("main").locator(".glass, .go-card").filter({ has: page.getByText(titulo, { exact: true }) }).first();
}

function fileBuffer(label) {
  return Buffer.from(`%PDF-1.4\n% comprobante de prueba E2E ${label}\n`);
}

/** Selecciona un <option> por texto parcial (el select de creador en
 * UploadTicketModal concatena el nombre con el restante del ciclo, así que
 * un match exacto por nombre no sirve). */
async function selectOptionByPartialText(select, partialText) {
  const value = await select.locator("option", { hasText: partialText }).first().getAttribute("value");
  await select.selectOption(value);
}

test.describe.serial("Gastos Generales y borrado de tickets (R12)", () => {
  test.skip(!SUPERADMIN_SEED_PASSWORD, "Define E2E_SUPERADMIN_PASSWORD para correr esta suite");

  test("bootstrap: superadmin crea admin, creador, un Creador y una Marca", async ({ page }) => {
    await loginSuperadmin(page);

    // Gestión de usuarios vive en /administracion-sistema (exclusiva de
    // superadmin); Creadores/Marcas siguen en /administracion.
    await page.goto("/administracion-sistema");
    await page.click('button:has-text("Nuevo Usuario")');
    let modal = page.locator(".fixed.inset-0");
    await modal.locator('input[type="text"]').nth(0).fill(ADMIN.username);
    await modal.locator('input[type="text"]').nth(1).fill(ADMIN.fullName);
    await modal.locator('input[type="email"]').fill(ADMIN.email);
    await modal.locator("select").first().selectOption("admin");
    await modal.locator('input[type="password"]').fill(ADMIN.password);
    await modal.locator('button:has-text("Crear")').click();
    await expect(page.getByRole("cell", { name: ADMIN.username, exact: true })).toBeVisible();

    await page.goto("/administracion");
    await page.click('button:has-text("Creadores")');
    CREADOR.password = await crearCreadorPorUI(page, {
      nombre: CREATOR_NAME,
      usuario: CREADOR.username,
      correo: CREADOR.email,
      monto: 1000,
      periodo: "mensual",
    });
    await expect(page.locator("tr", { hasText: CREATOR_NAME })).toBeVisible();

    await page.click('button:has-text("Marcas")');
    await page.click('button:has-text("Nueva Marca")');
    modal = page.locator(".fixed.inset-0");
    await modal.locator('input[type="text"]').fill(BRAND_NAME);
    await modal.locator('button:has-text("Crear")').click();
    await expect(page.locator("tr", { hasText: BRAND_NAME })).toBeVisible();

    await logout(page);
  });

  test("un creador entra a Gastos y solo alcanza sus tickets", async ({ page }) => {
    const ajenas = [];
    page.on("request", (r) => {
      if (/\/api\/(general|operational)-expenses|\/api\/rubros/.test(r.url())) ajenas.push(r.url());
    });
    await login(page, CREADOR.username, CREADOR.password);
    await changePasswordOnForcedPerfil(page, CREADOR.password, CREADOR.newPassword);

    for (const ruta of ["/gastos-generales", "/gastos?ver=operativos&nuevo=1", "/transacciones"]) {
      await page.goto(ruta);
      await expect(page).toHaveURL(/\/gastos(\?|$)/);
      await expect(page.getByTestId("resumen-lista")).toContainText("Mis tickets");
      await expect(page.getByTestId("ver-todo")).toHaveCount(0);
      await expect(page.getByRole("button", { name: "Nuevo Gasto" })).toHaveCount(0);
      await expect(page.getByRole("button", { name: "Gestionar rubros" })).toHaveCount(0);
      await expect(page.locator(".fixed.inset-0")).toHaveCount(0);
    }
    expect(ajenas).toEqual([]);

    await logout(page);
  });

  test("admin crea un gasto general y aparece en la tabla", async ({ page }) => {
    await login(page, ADMIN.username, ADMIN.password);
    await changePasswordOnForcedPerfil(page, ADMIN.password, ADMIN.newPassword);

    await expect(page.getByRole("navigation", { name: "Navegacion de Presupuestos" })).toContainText("Gastos");
    await page.goto("/gastos");
    await expect(page.getByRole("heading", { name: "Gastos", exact: true })).toBeVisible();

    await page.getByRole("button", { name: "Nuevo Gasto", exact: true }).click();
    const modal = page.locator(".fixed.inset-0");
    // El tipo nace en «General», el que se liga a una marca.
    await expect(modal.getByRole("heading", { name: "Nuevo Gasto" })).toBeVisible();
    // La marca es obligatoria en gastos generales (models.GeneralExpense.brand_id
    // nullable=False + `required` en el select). Sin seleccionarla, la validación
    // nativa del navegador bloquea el submit y el modal nunca responde.
    await modal.locator("select").selectOption({ label: BRAND_NAME });
    await modal.locator("textarea").fill(EXPENSE_DESC_A);
    await modal.locator('input[type="number"]').fill(String(EXPENSE_AMOUNT_A));
    await modal.locator('input[type="file"]').setInputFiles({
      name: "comprobante-a.pdf",
      mimeType: "application/pdf",
      buffer: fileBuffer(`${RUN_ID}-a`),
    });
    await modal.locator('button:has-text("Registrar Gasto")').click();
    await expect(modal.getByText("Gasto general registrado exitosamente.")).toBeVisible();

    const row = page.locator("tr", { hasText: EXPENSE_DESC_A });
    await expect(row).toBeVisible();
    await expect(row).toContainText("$350.00");
  });

  test("el gasto general aparece en la gráfica y el KPI del Dashboard", async ({ page }) => {
    await login(page, ADMIN.username, ADMIN.newPassword);
    await page.goto("/dashboard");
    await page.waitForLoadState("networkidle");

    // El rango de fábrica es un solo mes: la gráfica por mes cede su lugar a la
    // de marcas (docs/presupuestos/periodo-unico-dashboard.md).
    await expect(page.getByText("Gastos Generales por Marca")).toBeVisible();
    const kpiCard = tarjetaKpi(page, "Gastos Generales");
    await expect(kpiCard).toContainText("$350.00");
  });

  test("admin edita un gasto general sin volver a subir el comprobante (hallazgo de QA)", async ({ page }) => {
    await login(page, ADMIN.username, ADMIN.newPassword);
    await page.goto("/gastos?ver=generales");

    await page.locator("tr", { hasText: EXPENSE_DESC_A }).getByRole("button", { name: "Editar" }).click();
    const modal = page.locator(".fixed.inset-0");
    await expect(modal.getByRole("heading", { name: "Editar Gasto" })).toBeVisible();
    // Al editar el tipo no se cambia y los campos salen con sus valores.
    await expect(modal.getByText("Tipo de gasto")).toHaveCount(0);
    await expect(modal.locator("textarea")).toHaveValue(EXPENSE_DESC_A);
    await expect(modal.locator('input[type="number"]')).toHaveValue(String(EXPENSE_AMOUNT_A));
    await expect(modal.getByTestId("comprobante-actual")).toContainText("Se conserva el comprobante actual");

    // Sin tocar nada no se guarda.
    await modal.getByRole("button", { name: "Guardar cambios" }).click();
    await expect(modal.getByText("No hiciste ningún cambio.")).toBeVisible();

    // Se corrige monto y descripción; el comprobante original se queda.
    await modal.locator("textarea").fill(`${EXPENSE_DESC_A} corregido`);
    await modal.locator('input[type="number"]').fill("420");
    await modal.getByRole("button", { name: "Guardar cambios" }).click();
    await expect(modal.getByText("Gasto general actualizado.")).toBeVisible();

    const row = page.locator("tr", { hasText: `${EXPENSE_DESC_A} corregido` });
    await expect(row).toBeVisible();
    await expect(row).toContainText("$420.00");
    await expect(page.locator("tr", { hasText: "$350.00" })).toHaveCount(0);

    // El comprobante sigue abriendo: no se perdió al editar.
    await row.getByRole("button", { name: "Ver" }).click();
    await expect(page.getByText(/^Comprobante —/)).toBeVisible();
    await page.getByRole("button", { name: "Cerrar" }).click();

    await logout(page);
  });

  test("el Dashboard muestra la card Top 3 de gastos individuales (general + operativo)", async ({ page }) => {
    await login(page, ADMIN.username, ADMIN.newPassword);
    await page.goto("/gastos?ver=operativos");

    // Rubro único para el gasto operativo de este run (creado vía UI).
    const RUBRO_NAME = `Rubro Top E2E ${RUN_ID}`;
    await page.click('button:has-text("Gestionar rubros")');
    await page.getByRole("button", { name: "Nuevo rubro" }).click();
    const sub = page.locator(".fixed.inset-0").last();
    await sub.locator('input[type="text"]').fill(RUBRO_NAME);
    await sub.getByRole("button", { name: "Crear", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Nuevo rubro" })).toHaveCount(0);
    await page.getByRole("button", { name: "Cerrar" }).click();

    // Gasto operativo de $1,000,000 con fecha de hoy: garantiza el rank 1 del
    // rango por defecto del Dashboard (primer día del mes -> hoy) sin depender
    // de los datos ya sembrados en la DB dev.
    const hoy = new Date();
    const isoHoy = `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, "0")}-${String(hoy.getDate()).padStart(2, "0")}`;
    const OP_DESC = `Gasto operativo top ${RUN_ID}`;
    await page.getByRole("button", { name: "Nuevo Gasto", exact: true }).click();
    let modal = page.locator(".fixed.inset-0").last();
    await modal.getByRole("button", { name: "Operativo", exact: true }).click();
    await modal.locator("select").selectOption({ label: RUBRO_NAME });
    await modal.locator('input[type="date"]').fill(isoHoy);
    await modal.locator("textarea").fill(OP_DESC);
    await modal.locator('input[type="number"]').fill("1000000");
    await modal.locator('input[type="file"]').setInputFiles({
      name: "comprobante-top-op.pdf",
      mimeType: "application/pdf",
      buffer: fileBuffer(`${RUN_ID}-top-op`),
    });
    await modal.getByRole("button", { name: "Registrar Gasto" }).click();
    await expect(modal.getByText("Gasto operativo registrado exitosamente.")).toBeVisible();

    // Gasto general de $999,999: rank 2.
    await page.locator(".fixed.inset-0").last().waitFor({ state: "detached" });
    await page.getByTestId("ver-todo").click();
    const GE_DESC = `Gasto general top ${RUN_ID}`;
    await page.getByRole("button", { name: "Nuevo Gasto", exact: true }).click();
    modal = page.locator(".fixed.inset-0").last();
    await modal.locator("select").selectOption({ label: BRAND_NAME });
    await modal.locator("textarea").fill(GE_DESC);
    await modal.locator('input[type="number"]').fill("999999");
    await modal.locator('input[type="file"]').setInputFiles({
      name: "comprobante-top-ge.pdf",
      mimeType: "application/pdf",
      buffer: fileBuffer(`${RUN_ID}-top-ge`),
    });
    await modal.getByRole("button", { name: "Registrar Gasto" }).click();
    await expect(modal.getByText("Gasto general registrado exitosamente.")).toBeVisible();

    await page.goto("/dashboard");
    await page.waitForLoadState("networkidle");

    await expect(page.getByRole("heading", { name: "Mayores Gastos Individuales" })).toBeVisible();
    const card = page.locator('[data-testid="top-expenses-card"]');
    await expect(card).toBeVisible();

    const filas = card.locator('[data-testid="top-expense-row"]');
    const primera = filas.first();
    await expect(primera).toContainText(OP_DESC);
    await expect(primera).toContainText("$1,000,000.00");
    // .go-badge aplica text-transform: uppercase — match sin distinguir caja.
    await expect(primera).toContainText("Operativo", { ignoreCase: true });
    await expect(card).toContainText(GE_DESC);
    await expect(card).toContainText("General", { ignoreCase: true });

    // Robustez anti-datos-sembrados: los montos de las filas deben venir en
    // orden no creciente (los dos enormes garantizan rank 1-2; el tercero es
    // cualquiera de la DB).
    const montos = [];
    for (let i = 0; i < (await filas.count()); i++) {
      const match = (await filas.nth(i).innerText()).match(/\$[\d,]+\.\d{2}/);
      if (match) montos.push(parseFloat(match[0].replace(/[$,]/g, "")));
    }
    expect(montos.length).toBeGreaterThan(0);
    for (let i = 1; i < montos.length; i++) {
      expect(montos[i - 1]).toBeGreaterThanOrEqual(montos[i]);
    }

    await logout(page);
  });

  test("admin exporta Gastos Generales a PDF", async ({ page }) => {
    await login(page, ADMIN.username, ADMIN.newPassword);
    await page.goto("/gastos?ver=generales");

    await page.click('button:has-text("Reporte PDF")');
    const modal = page.locator(".fixed.inset-0");
    await expect(modal.getByText("Exportar Gastos Generales")).toBeVisible();

    // El mes actual es el primer checkbox (los últimos 12 meses, más reciente primero).
    await modal.locator('input[type="checkbox"]').first().check();

    const [download] = await Promise.all([
      page.waitForEvent("download", { timeout: 60_000 }),
      modal.locator('button:has-text("Generar PDF")').click(),
    ]);
    const downloadPath = await download.path();
    expect(downloadPath).toBeTruthy();

    const fs = await import("node:fs");
    const buffer = fs.readFileSync(downloadPath);
    expect(buffer.subarray(0, 5).toString("latin1")).toBe("%PDF-");
  });

  test("admin elimina lógicamente un gasto general y deja de aparecer", async ({ page }) => {
    await login(page, ADMIN.username, ADMIN.newPassword);
    await page.goto("/gastos?ver=generales");

    const row = page.locator("tr", { hasText: EXPENSE_DESC_A });
    await expect(row).toBeVisible();
    await row.getByRole("button", { name: "Eliminar" }).click();

    const confirmModal = page.locator(".fixed.inset-0");
    await expect(confirmModal.getByText("¿Eliminar")).toBeVisible();
    await confirmModal.getByRole("button", { name: "Eliminar", exact: true }).click();

    await expect(page.locator("tr", { hasText: EXPENSE_DESC_A })).toHaveCount(0);
  });

  test("admin elimina permanentemente un gasto general (con advertencia)", async ({ page }) => {
    await login(page, ADMIN.username, ADMIN.newPassword);
    await page.goto("/gastos?ver=generales");

    await page.getByRole("button", { name: "Nuevo Gasto", exact: true }).click();
    let modal = page.locator(".fixed.inset-0");
    await modal.locator("select").selectOption({ label: BRAND_NAME });
    await modal.locator("textarea").fill(EXPENSE_DESC_B);
    await modal.locator('input[type="number"]').fill(String(EXPENSE_AMOUNT_B));
    await modal.locator('input[type="file"]').setInputFiles({
      name: "comprobante-b.pdf",
      mimeType: "application/pdf",
      buffer: fileBuffer(`${RUN_ID}-b`),
    });
    await modal.locator('button:has-text("Registrar Gasto")').click();
    await expect(modal.getByText("Gasto general registrado exitosamente.")).toBeVisible();

    const row = page.locator("tr", { hasText: EXPENSE_DESC_B });
    await expect(row).toBeVisible();
    await row.getByRole("button", { name: "Eliminar" }).click();

    const confirmModal = page.locator(".fixed.inset-0");
    await confirmModal.getByRole("button", { name: "Prefiero eliminarlo permanentemente" }).click();
    await expect(confirmModal.getByText("Esta acción es irreversible.")).toBeVisible();
    await confirmModal.getByRole("button", { name: "Eliminar permanentemente" }).click();

    await expect(page.locator("tr", { hasText: EXPENSE_DESC_B })).toHaveCount(0);
  });

  test("borrado lógico de un ticket aprobado lo quita de Gastos y del Dashboard", async ({ page }) => {
    await login(page, ADMIN.username, ADMIN.newPassword);

    await page.goto("/dashboard");
    await page.waitForLoadState("networkidle");
    const summaryCardBefore = tarjetaKpi(page, "Gastado en el Período");
    const textBefore = await summaryCardBefore.innerText();

    await page.goto("/gastos?ver=tickets");
    await page.click('button:has-text("Nuevo Ticket")');
    const uploadModal = page.locator(".fixed.inset-0");
    await selectOptionByPartialText(uploadModal.locator("select").nth(0), CREATOR_NAME);
    await uploadModal.locator("select").nth(1).selectOption({ label: BRAND_NAME });
    await uploadModal.locator('input[type="number"]').fill("125");
    await uploadModal.locator('input[type="file"]').setInputFiles({
      name: "ticket-soft-delete.pdf",
      mimeType: "application/pdf",
      buffer: fileBuffer(`${RUN_ID}-soft`),
    });
    await uploadModal.locator('button:has-text("Registrar Ticket")').click();
    await expect(uploadModal.getByText("Ticket registrado exitosamente.")).toBeVisible();

    await page.goto("/gastos?ver=tickets");
    const row = page.locator("tr", { hasText: BRAND_NAME }).first();
    await expect(row).toBeVisible();
    await row.getByRole("button", { name: "Eliminar" }).click();

    const confirmModal = page.locator(".fixed.inset-0");
    await confirmModal.getByRole("button", { name: "Eliminar", exact: true }).click();
    await expect(page.locator("tr", { hasText: BRAND_NAME })).toHaveCount(0);

    await page.goto("/dashboard");
    await page.waitForLoadState("networkidle");
    const summaryCardAfter = tarjetaKpi(page, "Gastado en el Período");
    await expect(summaryCardAfter).not.toHaveText(textBefore);

    await logout(page);
  });

  test("borrado permanente de un ticket muestra advertencia roja antes de confirmar", async ({ page }) => {
    await login(page, ADMIN.username, ADMIN.newPassword);

    await page.goto("/gastos?ver=tickets");
    await page.click('button:has-text("Nuevo Ticket")');
    const uploadModal = page.locator(".fixed.inset-0");
    await selectOptionByPartialText(uploadModal.locator("select").nth(0), CREATOR_NAME);
    await uploadModal.locator("select").nth(1).selectOption({ label: BRAND_NAME });
    await uploadModal.locator('input[type="number"]').fill("140");
    await uploadModal.locator('input[type="file"]').setInputFiles({
      name: "ticket-hard-delete.pdf",
      mimeType: "application/pdf",
      buffer: fileBuffer(`${RUN_ID}-hard`),
    });
    await uploadModal.locator('button:has-text("Registrar Ticket")').click();
    await expect(uploadModal.getByText("Ticket registrado exitosamente.")).toBeVisible();

    await page.goto("/gastos?ver=tickets");
    const row = page.locator("tr", { hasText: BRAND_NAME }).first();
    await expect(row).toBeVisible();
    await row.getByRole("button", { name: "Eliminar" }).click();

    const confirmModal = page.locator(".fixed.inset-0");
    // Antes de la advertencia, el paso por defecto es el borrado lógico (recuperable).
    await expect(confirmModal.getByText("¿Eliminar")).toBeVisible();
    await confirmModal.getByRole("button", { name: "Prefiero eliminarlo permanentemente" }).click();
    await expect(confirmModal.getByText("Esta acción es irreversible.")).toBeVisible();

    await confirmModal.getByRole("button", { name: "Eliminar permanentemente" }).click();
    await expect(page.locator("tr", { hasText: BRAND_NAME })).toHaveCount(0);

    await logout(page);
  });

  test("la vista única cambia de tipo, filtra, descarga lo que se ve y conserva las herramientas", async ({ page }) => {
    const fs = await import("node:fs");
    const descargar = async () => {
      const [download] = await Promise.all([page.waitForEvent("download"), page.getByTestId("descargar-lista").click()]);
      const texto = fs.readFileSync(await download.path(), "utf8");
      return { nombre: download.suggestedFilename(), lineas: texto.trimEnd().split("\r\n") };
    };
    const filas = page.locator("tbody tr");

    await login(page, ADMIN.username, ADMIN.newPassword);
    await page.click('button:has-text("Nuevo Ticket")');
    const uploadModal = page.locator(".fixed.inset-0");
    await selectOptionByPartialText(uploadModal.locator("select").nth(0), CREATOR_NAME);
    await uploadModal.locator("select").nth(1).selectOption({ label: BRAND_NAME });
    await uploadModal.locator('input[type="number"]').fill("215");
    await uploadModal.locator('input[type="file"]').setInputFiles({
      name: "ticket-descarga.pdf",
      mimeType: "application/pdf",
      buffer: fileBuffer(`${RUN_ID}-descarga`),
    });
    await uploadModal.locator('button:has-text("Registrar Ticket")').click();
    await expect(uploadModal.getByText("Ticket registrado exitosamente.")).toBeVisible();

    // El enlace viejo de Transacciones cae en la pestaña de tickets.
    await page.goto("/transacciones");
    await expect(page).toHaveURL(/\/gastos\?ver=tickets/);
    await expect(page.getByTestId("ver-tickets")).toHaveAttribute("aria-pressed", "true");
    await expect(filas).toHaveCount(1);

    // Los cuatro botones dicen cuánto suma cada tipo, y «Todo» es la suma.
    await page.getByTestId("ver-todo").click();
    await expect(filas).toHaveCount(3);
    await expect(page.getByTestId("ver-todo")).toContainText("$2,000,214.00");
    await expect(page.getByTestId("ver-tickets")).toContainText("$215.00");
    await expect(page.getByTestId("ver-generales")).toContainText("$999,999.00");
    await expect(page.getByTestId("ver-operativos")).toContainText("$1,000,000.00");
    await expect(page.getByTestId("resumen-lista")).toContainText("3 movimientos");
    let archivo = await descargar();
    expect(archivo.nombre).toMatch(/^gastos-todos_\d{4}-\d{2}-01_a_\d{4}-\d{2}-\d{2}\.csv$/);
    expect(archivo.lineas[0]).toBe(
      "\uFEFFTipo,Fecha,Marca / Rubro,Prioridad,Creador,Descripción,Monto,Estado,Motivo de rechazo,Suma al total"
    );
    expect(archivo.lineas).toHaveLength(4);

    // Cada pestaña descarga lo suyo y ofrece sus herramientas.
    await page.getByTestId("ver-generales").click();
    await expect(filas).toHaveCount(1);
    await expect(page.getByRole("button", { name: "Reporte PDF" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Gestionar rubros" })).toHaveCount(0);
    archivo = await descargar();
    expect(archivo.nombre).toMatch(/^gastos-generales_/);
    expect(archivo.lineas).toHaveLength(2);
    await page.getByTestId("ver-operativos").click();
    await expect(filas).toHaveCount(1);
    await expect(page.getByRole("button", { name: "Gestionar rubros" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Reporte PDF" })).toHaveCount(0);

    // El estado solo recorta donde se ve: no esconde nada en las otras pestañas.
    await page.getByTestId("ver-tickets").click();
    await page.locator("#gastos-estado").selectOption("pendiente");
    await expect(filas).toHaveCount(0);
    await expect(page.getByTestId("descargar-lista")).toBeDisabled();
    await page.getByTestId("ver-generales").click();
    await expect(filas).toHaveCount(1);
    await page.getByRole("button", { name: "Limpiar filtros" }).click();

    await page.getByTestId("ver-todo").click();
    await page.locator("#gastos-periodo").selectOption("Mes pasado");
    await expect(page.getByText("No hay movimientos con estos filtros.")).toBeVisible();
    await expect(page.getByTestId("ver-todo")).toContainText("$0.00");
    await page.locator("#gastos-periodo").selectOption("Personalizado");
    await expect(page.locator("#gastos-desde")).toBeVisible();
    await page.locator("#gastos-periodo").selectOption("Este mes");
    await expect(page.locator("#gastos-desde")).toHaveCount(0);
    await page.locator("#gastos-etiqueta").selectOption(`marca:${BRAND_NAME}`);
    await expect(filas).toHaveCount(2);
    await page.locator("#gastos-etiqueta").selectOption("");
    await page.locator("#gastos-buscar").fill("operativo top");
    await expect(filas).toHaveCount(1);
    await page.getByRole("button", { name: "Limpiar filtros" }).click();
    await expect(filas).toHaveCount(3);

    // Las direcciones retiradas siguen sirviendo, con su atajo de alta.
    for (const ruta of ["/gastos-generales", "/todos-los-gastos"]) {
      await page.goto(ruta);
      await expect(page).toHaveURL(/\/gastos$/);
    }
    await page.goto("/gastos-generales?nuevo=1");
    await expect(page.getByRole("heading", { name: "Nuevo Gasto" })).toBeVisible();
    await page.getByRole("button", { name: "Cerrar" }).click();

    await filas.filter({ hasText: "$215.00" }).getByRole("button", { name: "Ver" }).click();
    await expect(page.getByText(/^Comprobante — .+\.pdf$/)).toBeVisible();
    await page.getByRole("button", { name: "Cerrar" }).click();

    await logout(page);
  });
});

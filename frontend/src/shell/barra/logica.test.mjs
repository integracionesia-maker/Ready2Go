// node --test src/shell/barra/logica.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { barraDe } from "./logica.js";

const CREADOR_EQUIPOS = { equipos_inventario: ["ver"], equipos_prestamos: ["solicitar", "ver_propios", "registrar_devolucion"] };

function de(modulo, role, permisos) {
  const user = { role, permisos };
  const puede = (m, a) => role === "superadmin" || (permisos[m] || []).includes(a);
  const { secciones, accion } = barraDe({ modulo, user, puede });
  return { rutas: secciones.map((s) => s.to), nombres: secciones.map((s) => s.label), accion: accion?.id ?? null };
}

test("admin en Presupuestos: inicio, validar, equipos y nuevo ticket", () => {
  const barra = de("presupuestos", "superadmin", { presupuestos: ["ver"], equipos_inventario: ["ver"] });
  assert.deepEqual(barra.nombres, ["Inicio", "Validar", "Equipos"]);
  assert.equal(barra.accion, "ticket");
});

test("creador: sus tickets y el salto a Equipos; nada de validación ni dashboard", () => {
  const barra = de("presupuestos", "creador", { presupuestos: ["ver_propios"], ...CREADOR_EQUIPOS });
  assert.deepEqual(barra.rutas, ["/", "/transacciones", "/equipos"]);
});

test("creador en Equipos: sin aprobaciones, activos ni dashboard", () => {
  const barra = de("equipos", "creador", { presupuestos: ["ver_propios"], ...CREADOR_EQUIPOS });
  assert.deepEqual(barra.rutas, ["/equipos", "/equipos/historial", "/"]);
  assert.equal(barra.accion, "prestamo");
});

test("aprobador en Equipos ve Aprobar en segundo lugar", () => {
  const barra = de("equipos", "marketing_equipos", { ...CREADOR_EQUIPOS, equipos_aprobacion: ["autorizar_entrega"] });
  assert.deepEqual(barra.nombres, ["Inicio", "Aprobar", "Historial"]);
});

test("solo Equipos en /perfil (layout de Presupuestos) ve la barra de Equipos", () => {
  const barra = de("presupuestos", "colaborador_mkt", CREADOR_EQUIPOS);
  assert.ok(barra.rutas.every((r) => r.startsWith("/equipos")));
  assert.equal(barra.accion, "prestamo");
});

test("sin módulos: solo Mi perfil y sin acción", () => {
  const barra = de("presupuestos", "usuario", {});
  assert.deepEqual(barra.rutas, ["/perfil"]);
  assert.equal(barra.accion, null);
});

import assert from "node:assert/strict";
import { test } from "node:test";

import { cuentaEnTotal, filtrar, totales, unificar } from "./todosLosGastos.js";

// Fechas en hora local para que la prueba pase en cualquier zona horaria.
const iso = (a, m, d, h = 12) => new Date(a, m - 1, d, h).toISOString();
const dia = (a, m, d) => new Date(a, m - 1, d);

const tickets = [
  { id: 1, upload_date: iso(2026, 12, 30, 19), amount: 100.1, status: "aprobado", brand_name: "Marca A", creator_name: "Ana Ramírez", notes: null },
  { id: 2, upload_date: iso(2026, 12, 10), amount: 50, status: "pendiente", brand_name: "Marca B", creator_name: "Luis" },
  { id: 3, upload_date: iso(2026, 12, 11), amount: 999, status: "rechazado", brand_name: "Marca B", creator_name: "Luis" },
];
const generales = [{ id: 1, upload_date: iso(2026, 12, 15), amount: 200.2, brand_name: "Marca A", description: "Suscripción" }];
const operativos = [
  { id: 1, fecha_gasto: "2026-12-01", amount: 300, rubro_nombre: "Renta", description: "Oficina" },
  { id: 2, fecha_gasto: "2026-11-30", amount: 7, rubro_nombre: "Renta", description: "Mes pasado" },
];

const todo = unificar(tickets, generales, operativos);

test("une las tres listas, de lo más reciente a lo más antiguo, sin chocar ids", () => {
  assert.deepEqual(
    todo.map((f) => f.key),
    ["ticket-1", "general-1", "ticket-3", "ticket-2", "operativo-1", "operativo-2"]
  );
});

test("pendientes y rechazados se listan pero no suman", () => {
  assert.deepEqual(totales(todo), { total: 607.3, ticket: 100.1, general: 200.2, operativo: 307, pendiente: 50 });
  assert.equal(todo.filter((f) => !cuentaEnTotal(f)).length, 2);
});

test("el mes incluye sus orillas, también el operativo que es solo fecha", () => {
  const mes = filtrar(todo, { inicio: dia(2026, 12, 1), fin: dia(2026, 12, 30) });
  assert.deepEqual(
    mes.map((f) => f.key),
    ["ticket-1", "general-1", "ticket-3", "ticket-2", "operativo-1"]
  );
  assert.equal(totales(mes).total, 600.3);
});

test("filtra por tipo, por estado y por texto sin acentos", () => {
  assert.equal(filtrar(todo, { tipo: "operativo" }).length, 2);
  assert.equal(filtrar(todo, { estado: "cuenta" }).length, 4);
  assert.deepEqual(filtrar(todo, { estado: "pendiente" }).map((f) => f.key), ["ticket-2"]);
  assert.deepEqual(filtrar(todo, { texto: "ramirez" }).map((f) => f.key), ["ticket-1"]);
  assert.deepEqual(filtrar(todo, { texto: "  suscripcion " }).map((f) => f.key), ["general-1"]);
  assert.equal(filtrar(todo, { texto: "renta", tipo: "ticket" }).length, 0);
});

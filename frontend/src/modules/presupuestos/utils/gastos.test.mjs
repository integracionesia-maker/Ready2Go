import assert from "node:assert/strict";
import { test } from "node:test";

import { cuentaEnTotal, filtrar, totales, unificar, vista } from "./gastos.js";

// Fechas en hora local para que la prueba pase en cualquier zona horaria.
const iso = (a, m, d, h = 12) => new Date(a, m - 1, d, h).toISOString();
const dia = (a, m, d) => new Date(a, m - 1, d);

const tickets = [
  { id: 1, upload_date: iso(2026, 12, 30, 19), amount: 100.1, status: "aprobado", brand_name: "Marca A", brand_priority: "alta", creator_name: "Ana Ramírez", notes: null },
  { id: 2, upload_date: iso(2026, 12, 10), amount: 50, status: "pendiente", brand_name: "Marca B", brand_priority: "baja", creator_name: "Luis" },
  { id: 3, upload_date: iso(2026, 12, 11), amount: 999, status: "rechazado", brand_name: "Marca B", brand_priority: "baja", creator_name: "Luis" },
];
const generales = [{ id: 1, upload_date: iso(2026, 12, 15), amount: 200.2, brand_name: "Marca A", brand_priority: "alta", description: "Suscripción" }];
const operativos = [
  { id: 1, fecha_gasto: "2026-12-01", amount: 300, rubro_nombre: "Renta", description: "Oficina" },
  { id: 2, fecha_gasto: "2026-11-30", amount: 7, rubro_nombre: "Renta", description: "Mes pasado" },
];

const todo = unificar(tickets, generales, operativos);
const diciembre = { inicio: dia(2026, 12, 1), fin: dia(2026, 12, 31) };
const llaves = (filas) => filas.map((f) => f.key);

test("une las tres listas, de lo más reciente a lo más antiguo, sin chocar ids", () => {
  assert.deepEqual(llaves(todo), ["ticket-1", "general-1", "ticket-3", "ticket-2", "operativo-1", "operativo-2"]);
});

test("pendientes y rechazados se listan pero no suman", () => {
  assert.deepEqual(totales(todo), { total: 607.3, pendiente: 50 });
  assert.equal(todo.filter((f) => !cuentaEnTotal(f)).length, 2);
});

test("el mes incluye sus orillas, también el operativo que es solo fecha", () => {
  const mes = filtrar(todo, diciembre);
  assert.deepEqual(llaves(mes), ["ticket-1", "general-1", "ticket-3", "ticket-2", "operativo-1"]);
  assert.equal(totales(mes).total, 600.3);
});

test("el botón «Todo» es la suma de los otros tres", () => {
  const { resumen } = vista(todo, "todo", diciembre);
  assert.deepEqual(resumen, {
    todo: { total: 600.3, cuantos: 5 },
    tickets: { total: 100.1, cuantos: 3 },
    generales: { total: 200.2, cuantos: 1 },
    operativos: { total: 300, cuantos: 1 },
  });
});

test("cada pestaña lista lo suyo", () => {
  assert.deepEqual(llaves(vista(todo, "tickets", diciembre).lista), ["ticket-1", "ticket-3", "ticket-2"]);
  assert.deepEqual(llaves(vista(todo, "generales", diciembre).lista), ["general-1"]);
  assert.deepEqual(llaves(vista(todo, "operativos", {}).lista), ["operativo-1", "operativo-2"]);
  assert.equal(vista(todo, "no existe", {}).lista.length, 6);
});

test("marca y rubro recortan también los botones", () => {
  const marca = vista(todo, "todo", { etiqueta: "marca:Marca A" });
  assert.deepEqual(llaves(marca.lista), ["ticket-1", "general-1"]);
  assert.equal(marca.resumen.operativos.cuantos, 0);
  assert.equal(vista(todo, "todo", { etiqueta: "rubro:Renta" }).resumen.todo.total, 307);
});

test("estado y prioridad solo cuentan donde se ven", () => {
  assert.deepEqual(llaves(vista(todo, "tickets", { estado: "pendiente" }).lista), ["ticket-2"]);
  assert.equal(vista(todo, "todo", { estado: "cuenta" }).lista.length, 4);
  assert.deepEqual(llaves(vista(todo, "tickets", { prioridad: "alta" }).lista), ["ticket-1"]);
  // En Generales no se ofrecen: un filtro que no está a la vista no esconde nada.
  assert.equal(vista(todo, "generales", { estado: "pendiente", prioridad: "baja" }).lista.length, 1);
  assert.equal(vista(todo, "todo", { prioridad: "baja" }).lista.length, 6);
});

test("la búsqueda ignora acentos y mira marca, creador y descripción", () => {
  assert.deepEqual(llaves(filtrar(todo, { texto: "ramirez" })), ["ticket-1"]);
  assert.deepEqual(llaves(filtrar(todo, { texto: "  suscripcion " })), ["general-1"]);
  assert.equal(filtrar(todo, { texto: "renta" }).length, 2);
});

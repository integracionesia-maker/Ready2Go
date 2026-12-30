import assert from "node:assert/strict";
import { test } from "node:test";

import { armarCsv, celdaCsv, diaLocal, enRango, fechaHoraParaCsv, montoParaCsv, nombreDeArchivo } from "./listas.js";

// Las fechas se arman en hora local para que la prueba pase en cualquier zona horaria.
const iso = (a, m, d, h = 12, min = 0) => new Date(a, m - 1, d, h, min).toISOString();
const dia = (a, m, d) => new Date(a, m - 1, d);

test("diaLocal usa el día que la persona ve, aunque en UTC ya sea otro", () => {
  assert.equal(diaLocal(iso(2026, 12, 31, 23, 30)), "2026-12-31");
  assert.equal(diaLocal(iso(2026, 1, 1, 0, 15)), "2026-01-01");
  assert.equal(diaLocal(null), "");
  assert.equal(diaLocal("no es fecha"), "");
});

test("enRango incluye los dos extremos", () => {
  const inicio = dia(2026, 12, 1);
  const fin = dia(2026, 12, 30);
  assert.equal(enRango(iso(2026, 12, 1, 0, 0), inicio, fin), true);
  assert.equal(enRango(iso(2026, 12, 30, 23, 59), inicio, fin), true);
  assert.equal(enRango(iso(2026, 11, 30, 23, 59), inicio, fin), false);
  assert.equal(enRango(iso(2026, 12, 31, 0, 0), inicio, fin), false);
});

test("sin rango entra todo; con un solo extremo, el otro no limita", () => {
  assert.equal(enRango(iso(2020, 1, 1), null, null), true);
  assert.equal(enRango(null, null, null), true);
  assert.equal(enRango(iso(2030, 1, 1), dia(2026, 1, 1), null), true);
  assert.equal(enRango(iso(2020, 1, 1), null, dia(2026, 1, 1)), true);
  assert.equal(enRango(null, dia(2026, 1, 1), null), false);
});

test("fecha y monto para el archivo", () => {
  assert.equal(fechaHoraParaCsv(iso(2026, 3, 5, 9, 7)), "2026-03-05 09:07");
  assert.equal(fechaHoraParaCsv(undefined), "");
  assert.equal(montoParaCsv(1234.5), "1234.50");
  assert.equal(montoParaCsv(0), "0.00");
  assert.equal(montoParaCsv("x"), "");
});

test("celdaCsv entrecomilla comas, comillas y saltos de línea", () => {
  assert.equal(celdaCsv("Plaza, Madero"), '"Plaza, Madero"');
  assert.equal(celdaCsv('lente "50mm"'), '"lente ""50mm"""');
  assert.equal(celdaCsv("dos\nrenglones"), '"dos\nrenglones"');
  assert.equal(celdaCsv("Cámara"), "Cámara");
  assert.equal(celdaCsv(null), "");
});

test("celdaCsv neutraliza lo que Excel tomaría como fórmula", () => {
  assert.equal(celdaCsv("=1+1"), "'=1+1");
  assert.equal(celdaCsv("+52 33"), "'+52 33");
  assert.equal(celdaCsv("-5"), "'-5");
  assert.equal(celdaCsv("@usuario"), "'@usuario");
  assert.equal(celdaCsv('=HYPERLINK("http://x";"y")'), '"\'=HYPERLINK(""http://x"";""y"")"');
});

test("armarCsv: encabezado y una línea por fila, en orden", () => {
  const columnas = [
    { titulo: "Marca", valor: (f) => f.marca },
    { titulo: "Monto", valor: (f) => montoParaCsv(f.monto) },
  ];
  assert.equal(armarCsv(columnas, [{ marca: "B", monto: 2 }, { marca: "A", monto: 1 }]), "Marca,Monto\r\nB,2.00\r\nA,1.00\r\n");
  assert.equal(armarCsv(columnas, []), "Marca,Monto\r\n");
});

test("nombre del archivo según el rango", () => {
  assert.equal(nombreDeArchivo("transacciones", dia(2026, 12, 1), dia(2026, 12, 30)), "transacciones_2026-12-01_a_2026-12-30.csv");
  assert.equal(nombreDeArchivo("gastos", null, null), "gastos_todo.csv");
  assert.equal(nombreDeArchivo("gastos", dia(2026, 12, 1), null), "gastos_desde_2026-12-01.csv");
  assert.equal(nombreDeArchivo("gastos", null, dia(2026, 12, 1)), "gastos_hasta_2026-12-01.csv");
});

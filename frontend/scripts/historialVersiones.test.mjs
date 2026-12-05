import assert from "node:assert/strict";
import { test } from "node:test";

import { aTextoPlano, parsearChangelog } from "./historialVersiones.mjs";

const MUESTRA = `# CHANGELOG — GOCreate

Registro de cambios.

---

## 2026-12-04 — Los gastos se pueden editar

Solo en local; sin publicar.

### Agregado

- **Editar un gasto** (\`PUT /api/general-expenses/{id}\`): cambia solo lo que se manda.
  El comprobante es opcional.
- Acción «Editar» en cada fila.

### Corregido

- **Hora:** salían 6 horas adelantadas. Ver [el manual](docs/x.md).

---

## 2026-12-03 — Cada pantalla tiene su tarjeta de título

- Una viñeta sin sección.
`;

test("lee fecha, título, secciones y viñetas, en el orden del archivo", () => {
  const [primera, segunda] = parsearChangelog(MUESTRA);
  assert.equal(primera.fecha, "2026-12-04");
  assert.equal(primera.titulo, "Los gastos se pueden editar");
  assert.deepEqual(
    primera.secciones.map((s) => s.nombre),
    ["Agregado", "Corregido"],
  );
  assert.equal(segunda.fecha, "2026-12-03");
});

test("la continuación con sangría se suma a su viñeta", () => {
  const [primera] = parsearChangelog(MUESTRA);
  assert.equal(
    primera.secciones[0].puntos[0],
    "Editar un gasto (PUT /api/general-expenses/{id}): cambia solo lo que se manda. El comprobante es opcional.",
  );
  assert.equal(primera.secciones[0].puntos[1], "Acción «Editar» en cada fila.");
});

test("sale en texto plano: sin negritas, código ni sintaxis de enlace", () => {
  const [primera] = parsearChangelog(MUESTRA);
  assert.equal(primera.secciones[1].puntos[0], "Hora: salían 6 horas adelantadas. Ver el manual.");
  assert.equal(aTextoPlano("**a** `b` [c](d)"), "a b c");
});

test("viñetas sin sección van a una sección sin nombre", () => {
  const [, segunda] = parsearChangelog(MUESTRA);
  assert.deepEqual(segunda.secciones, [{ nombre: "", puntos: ["Una viñeta sin sección."] }]);
});

test("los párrafos sueltos y los separadores no cuentan como cambios", () => {
  const [primera] = parsearChangelog(MUESTRA);
  const todos = primera.secciones.flatMap((s) => s.puntos).join(" ");
  assert.ok(!todos.includes("Solo en local"));
});

test("respeta el máximo de entradas", () => {
  assert.equal(parsearChangelog(MUESTRA, 1).length, 1);
});

test("un texto vacío o sin encabezados da una lista vacía", () => {
  assert.deepEqual(parsearChangelog(""), []);
  assert.deepEqual(parsearChangelog(null), []);
  assert.deepEqual(parsearChangelog("solo texto\n- viñeta suelta"), []);
});

test("un punto larguísimo se recorta", () => {
  const [entrada] = parsearChangelog(`## 2026-01-01 — T\n\n- ${"a".repeat(900)}`);
  assert.ok(entrada.secciones[0].puntos[0].length <= 400);
  assert.ok(entrada.secciones[0].puntos[0].endsWith("…"));
});

test("el CHANGELOG real del repositorio se entiende", async () => {
  const { readFileSync } = await import("node:fs");
  const real = readFileSync(new URL("../../CHANGELOG.md", import.meta.url), "utf8");
  const lista = parsearChangelog(real);
  assert.ok(lista.length > 5);
  assert.ok(lista.every((e) => /^\d{4}-\d{2}-\d{2}$/.test(e.fecha) && e.titulo));
  assert.ok(lista[0].secciones.length > 0);
});

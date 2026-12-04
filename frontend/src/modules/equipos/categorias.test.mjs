import assert from "node:assert/strict";
import { test } from "node:test";

import { categoriasDelInventario, limpiarCategoria, resolverCategoria } from "./categorias.js";

test("limpiarCategoria quita espacios de más", () => {
  assert.equal(limpiarCategoria("  Cámaras   de   video "), "Cámaras de video");
  assert.equal(limpiarCategoria(null), "");
  assert.equal(limpiarCategoria(undefined), "");
});

test("categoriasDelInventario: distintas, ordenadas y sin vacías", () => {
  const equipos = [
    { categoria: "Estabilizadores" },
    { categoria: "Celular para grabaciones" },
    { categoria: "Estabilizadores" },
    { categoria: "" },
    { categoria: null },
    {},
  ];
  assert.deepEqual(categoriasDelInventario(equipos), ["Celular para grabaciones", "Estabilizadores"]);
});

test("categoriasDelInventario junta las que solo difieren en mayúsculas, acentos o espacios", () => {
  const equipos = [{ categoria: "Cámaras" }, { categoria: "camaras " }, { categoria: "CÁMARAS" }];
  assert.deepEqual(categoriasDelInventario(equipos), ["Cámaras"]);
});

test("categoriasDelInventario con lista vacía o ausente", () => {
  assert.deepEqual(categoriasDelInventario([]), []);
  assert.deepEqual(categoriasDelInventario(undefined), []);
});

test("resolverCategoria reutiliza la existente aunque se escriba distinto", () => {
  const conocidas = ["Cámaras", "Estabilizadores"];
  assert.equal(resolverCategoria("camaras", conocidas), "Cámaras");
  assert.equal(resolverCategoria("  ESTABILIZADORES ", conocidas), "Estabilizadores");
});

test("resolverCategoria deja pasar una categoría nueva, ya limpia", () => {
  assert.equal(resolverCategoria("  Luces   LED ", ["Cámaras"]), "Luces LED");
  assert.equal(resolverCategoria("Luces", undefined), "Luces");
});

test("resolverCategoria con texto vacío devuelve vacío", () => {
  assert.equal(resolverCategoria("   ", ["Cámaras"]), "");
});

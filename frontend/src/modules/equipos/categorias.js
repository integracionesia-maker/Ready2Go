/**
 * Catálogo de categorías del inventario de Equipos.
 *
 * No hay una tabla de categorías en el servidor: la categoría de un equipo es un
 * texto y el catálogo se aprende del propio inventario. Lo que evita este módulo
 * es que "Cámaras", "camaras " y "CÁMARAS" terminen como tres categorías.
 */

const COLLATOR = new Intl.Collator("es", { sensitivity: "base" });

/** Texto sin espacios de más (extremos y repetidos). */
export function limpiarCategoria(texto) {
  return String(texto ?? "")
    .replace(/\s+/g, " ")
    .trim();
}

/** Llave de comparación: sin mayúsculas ni acentos. */
function llave(texto) {
  return limpiarCategoria(texto)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

/** Categorías distintas de una lista de equipos, ordenadas, sin vacías. */
export function categoriasDelInventario(equipos) {
  const vistas = new Map();
  for (const equipo of equipos || []) {
    const nombre = limpiarCategoria(equipo?.categoria);
    if (nombre && !vistas.has(llave(nombre))) vistas.set(llave(nombre), nombre);
  }
  return [...vistas.values()].sort(COLLATOR.compare);
}

/**
 * La categoría que se guarda para lo que la persona escribió: si ya existe una
 * igual (sin importar mayúsculas, acentos ni espacios) se usa la existente tal
 * cual está escrita; si no, el texto limpio.
 */
export function resolverCategoria(texto, conocidas) {
  const limpio = limpiarCategoria(texto);
  if (!limpio) return "";
  const existente = (conocidas || []).find((c) => llave(c) === llave(limpio));
  return existente ? limpiarCategoria(existente) : limpio;
}

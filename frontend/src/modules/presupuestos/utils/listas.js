/**
 * Filtro por fechas y descarga de las listas de Presupuestos (Transacciones y Gastos Generales).
 *
 * Todo es lógica pura salvo `descargarCsv`, y se prueba con `node --test listas.test.mjs`.
 */

const dos = (n) => String(n).padStart(2, "0");

/** `YYYY-MM-DD` del día LOCAL de una fecha (el que la persona ve en pantalla), o "" si no es válida. */
export function diaLocal(valor) {
  if (!valor) return "";
  // «2026-12-30» ya es un día: `new Date` lo leería como medianoche UTC y en México daría el 29.
  if (typeof valor === "string" && /^\d{4}-\d{2}-\d{2}$/.test(valor)) return valor;
  const d = valor instanceof Date ? valor : new Date(valor);
  if (Number.isNaN(d.getTime())) return "";
  return `${String(d.getFullYear()).padStart(4, "0")}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}`;
}

/** ¿La fecha (ISO con zona) cae entre `inicio` y `fin`, ambos días incluidos? Un extremo vacío no limita. */
export function enRango(iso, inicio, fin) {
  if (!inicio && !fin) return true;
  const dia = diaLocal(iso);
  if (!dia) return false;
  if (inicio && dia < diaLocal(inicio)) return false;
  if (fin && dia > diaLocal(fin)) return false;
  return true;
}

/** `2026-12-30 14:05` en hora local: se ordena bien y Excel lo reconoce como fecha. */
export function fechaHoraParaCsv(iso) {
  const dia = diaLocal(iso);
  if (!dia) return "";
  const d = new Date(iso);
  return `${dia} ${dos(d.getHours())}:${dos(d.getMinutes())}`;
}

/** Monto sin símbolo ni separador de miles, para que Excel lo sume. */
export function montoParaCsv(monto) {
  const n = Number(monto);
  return Number.isFinite(n) ? n.toFixed(2) : "";
}

/**
 * Una celda de CSV. El texto lo escriben personas (descripciones, observaciones), así que además de
 * entrecomillar se neutraliza el que empieza como fórmula (`=`, `+`, `-`, `@`, tabulador): Excel la
 * ejecutaría al abrir el archivo.
 */
export function celdaCsv(valor) {
  let texto = valor === null || valor === undefined ? "" : String(valor);
  if (/^[=+\-@\t\r]/.test(texto)) texto = `'${texto}`;
  return /[",\r\n]/.test(texto) ? `"${texto.replace(/"/g, '""')}"` : texto;
}

/** `columnas`: [{ titulo, valor: (fila) => texto }]. */
export function armarCsv(columnas, filas) {
  const lineas = [columnas.map((c) => celdaCsv(c.titulo)).join(",")];
  for (const fila of filas) lineas.push(columnas.map((c) => celdaCsv(c.valor(fila))).join(","));
  return `${lineas.join("\r\n")}\r\n`;
}

/** `transacciones_2026-12-01_a_2026-12-30.csv`, o `_todo` si no hay rango de fechas. */
export function nombreDeArchivo(base, inicio, fin) {
  const desde = diaLocal(inicio);
  const hasta = diaLocal(fin);
  if (desde && hasta) return `${base}_${desde}_a_${hasta}.csv`;
  if (desde) return `${base}_desde_${desde}.csv`;
  if (hasta) return `${base}_hasta_${hasta}.csv`;
  return `${base}_todo.csv`;
}

/** Descarga el CSV. El BOM hace que Excel lea los acentos como UTF-8. */
export function descargarCsv(nombre, csv) {
  const url = URL.createObjectURL(new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" }));
  const enlace = document.createElement("a");
  enlace.href = url;
  enlace.download = nombre;
  document.body.appendChild(enlace);
  enlace.click();
  enlace.remove();
  setTimeout(() => URL.revokeObjectURL(url), 0);
}

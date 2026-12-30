/**
 * «Todos los gastos»: junta tickets, gastos generales y gastos operativos en una sola lista.
 *
 * Lógica pura, se prueba con `node --test todosLosGastos.test.mjs`. Las tres fuentes llegan
 * completas y las fechas se filtran aquí por el día local, el que la persona ve.
 */
import { diaLocal, enRango } from "./listas.js";

export const TIPOS = { ticket: "Ticket", general: "General", operativo: "Operativo" };

/** Los generales y operativos no pasan por validación: nacen «registrados». */
export const ESTADOS = { aprobado: "Aprobado", pendiente: "Pendiente", rechazado: "Rechazado", registrado: "Registrado" };

/** Un ticket pendiente o rechazado no es gasto (mismas reglas que los ciclos y el Dashboard). */
export function cuentaEnTotal(fila) {
  return fila.estado !== "pendiente" && fila.estado !== "rechazado";
}

function fila(tipo, raw, datos) {
  return {
    key: `${tipo}-${raw.id}`,
    tipo,
    monto: Number(raw.amount) || 0,
    creador: "",
    estado: "registrado",
    ...datos,
    raw,
  };
}

/** Las tres listas en una, de lo más reciente a lo más antiguo. */
export function unificar(tickets = [], generales = [], operativos = []) {
  const filas = [
    ...tickets.map((t) =>
      fila("ticket", t, {
        fecha: t.upload_date,
        concepto: t.brand_name || `ID ${t.brand_id}`,
        creador: t.creator_name || `ID ${t.creator_id}`,
        descripcion: t.notes || "",
        estado: t.status,
      })
    ),
    ...generales.map((g) =>
      fila("general", g, {
        fecha: g.upload_date,
        concepto: g.brand_name || `ID ${g.brand_id}`,
        descripcion: g.description || "",
      })
    ),
    // `fecha_gasto` es solo día («2026-12-30»): es la que define su mes.
    ...operativos.map((o) =>
      fila("operativo", o, {
        fecha: o.fecha_gasto,
        concepto: o.rubro_nombre || `ID ${o.rubro_id}`,
        descripcion: o.description || "",
      })
    ),
  ];
  const clave = (f) => `${diaLocal(f.fecha)} ${f.tipo === "operativo" ? "" : new Date(f.fecha).toTimeString()}`;
  return filas.sort((a, b) => clave(b).localeCompare(clave(a)));
}

const sinAcentos = (texto) => texto.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

/** `estado`: "" (todos), "cuenta" (lo que suma), "pendiente" o "rechazado". */
export function filtrar(filas, { inicio = null, fin = null, tipo = "", estado = "", texto = "" } = {}) {
  const buscado = sinAcentos(texto.trim());
  return filas.filter(
    (f) =>
      (!tipo || f.tipo === tipo) &&
      (!estado || (estado === "cuenta" ? cuentaEnTotal(f) : f.estado === estado)) &&
      (!buscado || sinAcentos(`${f.concepto} ${f.creador} ${f.descripcion}`).includes(buscado)) &&
      enRango(f.fecha, inicio, fin)
  );
}

/** Sumas en centavos para que no aparezcan colas de decimales. */
export function totales(filas) {
  const centavos = { total: 0, ticket: 0, general: 0, operativo: 0, pendiente: 0 };
  for (const f of filas) {
    const monto = Math.round(f.monto * 100);
    if (f.estado === "pendiente") centavos.pendiente += monto;
    if (!cuentaEnTotal(f)) continue;
    centavos.total += monto;
    centavos[f.tipo] += monto;
  }
  return Object.fromEntries(Object.entries(centavos).map(([k, v]) => [k, v / 100]));
}

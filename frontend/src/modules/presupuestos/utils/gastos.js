/**
 * Pantalla «Gastos»: junta tickets, gastos generales y gastos operativos en una sola lista, con
 * pestañas por tipo. Lógica pura, se prueba con `node --test gastos.test.mjs`.
 *
 * Las tres fuentes llegan completas y las fechas se filtran aquí por el día local, el que la
 * persona ve.
 */
import { diaLocal, enRango } from "./listas.js";

export const TIPOS = { ticket: "Ticket", general: "General", operativo: "Operativo" };

/** Pestañas del selector; `tipo` null = los tres. */
export const PESTANAS = [
  { id: "todo", titulo: "Todo", tipo: null },
  { id: "tickets", titulo: "Tickets", tipo: "ticket" },
  { id: "generales", titulo: "Generales", tipo: "general" },
  { id: "operativos", titulo: "Operativos", tipo: "operativo" },
];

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
    id: raw.id,
    monto: Number(raw.amount) || 0,
    creador: "",
    prioridad: "",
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
        prioridad: t.brand_priority || "",
        creador: t.creator_name || `ID ${t.creator_id}`,
        descripcion: t.notes || "",
        estado: t.status,
      })
    ),
    ...generales.map((g) =>
      fila("general", g, {
        fecha: g.upload_date,
        concepto: g.brand_name || `ID ${g.brand_id}`,
        prioridad: g.brand_priority || "",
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
  return filas.sort((a, b) => ordenDeFecha(b).localeCompare(ordenDeFecha(a)));
}

/** Clave para ordenar por fecha: día local y, si la hay, la hora. */
export function ordenDeFecha(f) {
  return `${diaLocal(f.fecha)} ${f.tipo === "operativo" ? "" : new Date(f.fecha).toTimeString()}`;
}

const sinAcentos = (texto) => texto.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

/** `etiqueta` es «marca:Nombre» o «rubro:Nombre»: las marcas son de tickets y generales. */
function coincideEtiqueta(f, etiqueta) {
  if (!etiqueta) return true;
  const corte = etiqueta.indexOf(":");
  const esRubro = etiqueta.slice(0, corte) === "rubro";
  return (f.tipo === "operativo") === esRubro && f.concepto === etiqueta.slice(corte + 1);
}

/** Filtros que valen en todas las pestañas: fechas, texto y marca o rubro. */
export function filtrar(filas, { inicio = null, fin = null, texto = "", etiqueta = "" } = {}) {
  const buscado = sinAcentos(texto.trim());
  return filas.filter(
    (f) =>
      coincideEtiqueta(f, etiqueta) &&
      (!buscado || sinAcentos(`${f.concepto} ${f.creador} ${f.descripcion}`).includes(buscado)) &&
      enRango(f.fecha, inicio, fin)
  );
}

/** Sumas en centavos para que no aparezcan colas de decimales. */
export function totales(filas) {
  let total = 0;
  let pendiente = 0;
  for (const f of filas) {
    const centavos = Math.round(f.monto * 100);
    if (f.estado === "pendiente") pendiente += centavos;
    if (cuentaEnTotal(f)) total += centavos;
  }
  return { total: total / 100, pendiente: pendiente / 100 };
}

/** ¿La pestaña ofrece este filtro propio? */
export const usaEstado = (pestana) => pestana === "todo" || pestana === "tickets";
export const usaPrioridad = (pestana) => pestana === "tickets";

/**
 * Lo que se ve en una pestaña y lo que dicen los cuatro botones.
 *
 * Los botones cuentan con los filtros comunes, así «Todo» es siempre la suma de los otros tres.
 * `estado` y `prioridad` solo recortan la lista de las pestañas que los muestran: un filtro que
 * no está a la vista no debe esconder nada.
 */
export function vista(filas, pestana, filtros = {}) {
  const comunes = filtrar(filas, filtros);
  const delTipo = (tipo) => (tipo ? comunes.filter((f) => f.tipo === tipo) : comunes);
  const resumen = Object.fromEntries(
    PESTANAS.map((p) => {
      const suyas = delTipo(p.tipo);
      return [p.id, { total: totales(suyas).total, cuantos: suyas.length }];
    })
  );
  const { estado = "", prioridad = "" } = filtros;
  const actual = PESTANAS.find((p) => p.id === pestana) || PESTANAS[0];
  const lista = delTipo(actual.tipo).filter(
    (f) =>
      (!usaEstado(actual.id) || !estado || (estado === "cuenta" ? cuentaEnTotal(f) : f.estado === estado)) &&
      (!usaPrioridad(actual.id) || !prioridad || f.prioridad === prioridad)
  );
  return { resumen, lista, suma: totales(lista) };
}

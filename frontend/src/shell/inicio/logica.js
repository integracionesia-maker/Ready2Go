/**
 * Qué muestra la portada a cada persona (receta 07, variante «por rol con
 * pendientes»). Lógica pura, sin React ni DOM: se prueba con
 * `node --test src/shell/inicio/logica.test.mjs`.
 *
 * No decide permisos: refleja los mismos que usan las rutas, los menús y el
 * servidor. Los préstamos llegan ya acotados por el servidor (sin `ver_global`
 * solo vienen aquellos donde la persona es beneficiaria).
 */
import { PRESUPUESTOS_ROLES, TICKETS_ROLES, puedeValidarTickets } from "../../modules/presupuestos/roles.js";
import { equiposVisibles } from "../../modules/equipos/navegacion.js";

/** Estados en los que un préstamo todavía no existe o ya no cuenta (mismo
 * criterio que las colas de `AprobacionesPage.jsx`). */
const SIN_TRAMITE = ["borrador", "cancelado"];

/** Estados con el equipo fuera (mismo criterio que el servidor en
 * `crud_dashboard_equipos._requiere_atencion`). */
const ABIERTOS = ["prestado", "pendiente_confirmacion", "incompleto"];

export function saludoDe(hora) {
  if (hora >= 5 && hora < 12) return "Buenos días";
  if (hora >= 12 && hora < 19) return "Buenas tardes";
  return "Buenas noches";
}

export function primerNombre(nombre) {
  return (nombre || "").trim().split(/\s+/)[0] || "";
}

const plural = (n, uno, varios) => (n === 1 ? uno : varios);

export function pendientesDeTickets({ user, ticketsPendientes }) {
  if (!puedeValidarTickets(user) || !(ticketsPendientes > 0)) return [];
  return [
    {
      id: "tickets-por-validar",
      cantidad: ticketsPendientes,
      titulo: plural(ticketsPendientes, "Ticket por validar", "Tickets por validar"),
      detalle: "No descuentan presupuesto hasta que se aprueben.",
      to: "/validacion",
      tono: "aviso",
    },
  ];
}

export function pendientesDeEquipos({ user, puede, loans = [], borradores = 0, esTitular = false }) {
  const verGlobal = puede("equipos_prestamos", "ver_global");
  const puedeAprobar = ["autorizar_entrega", "confirmar_devolucion", "cerrar_incidencia"].some((a) =>
    puede("equipos_aprobacion", a)
  );
  const rutas = equiposVisibles(user, puede).map((i) => i.to);
  const lista = rutas.includes("/equipos/activos") ? "/equipos/activos" : "/equipos/historial";
  const tramitables = loans.filter((l) => !SIN_TRAMITE.includes(l.estado));
  const salida = [];

  /** Un solo préstamo lleva directo a su ficha; varios, a la lista. */
  function agregar(id, filas, { uno, varios, detalle, to, tono = "aviso" }) {
    if (filas.length === 0) return;
    const unico = filas.length === 1 && filas[0].folio ? filas[0] : null;
    salida.push({
      id,
      cantidad: filas.length,
      titulo: plural(filas.length, uno, varios),
      detalle: unico ? [unico.folio, unico.motivo].filter(Boolean).join(" · ") : detalle,
      to: unico ? `/equipos/prestamo/${unico.folio}` : to,
      tono,
    });
  }

  /** Las colas de aprobación mandan siempre a Aprobaciones: ahí está el botón. */
  function agregarCola(id, accion, filas, { uno, varios, detalle }) {
    if (!puede("equipos_aprobacion", accion) || filas.length === 0) return;
    salida.push({
      id,
      cantidad: filas.length,
      titulo: plural(filas.length, uno, varios),
      detalle,
      to: "/equipos/aprobaciones",
      tono: "aviso",
    });
  }

  agregar("prestamos-atrasados", tramitables.filter((l) => l.atrasado), {
    uno: verGlobal ? "Préstamo atrasado" : "Tienes un préstamo atrasado",
    varios: verGlobal ? "Préstamos atrasados" : "Tienes préstamos atrasados",
    detalle: "Ya pasó su fecha de regreso.",
    to: lista,
    tono: "urgente",
  });

  agregar(
    "mi-firma",
    tramitables.filter((l) => l.firma_responsable_pendiente && l.responsable?.user_id === user?.id),
    {
      uno: "Carta responsiva por firmar",
      varios: "Cartas responsivas por firmar",
      detalle: "Falta tu firma como persona que recibe el equipo.",
      to: lista,
    }
  );

  if (esTitular) {
    agregar("firma-titular", tramitables.filter((l) => l.firma_entrega_pendiente), {
      uno: "Carta que espera tu firma de entrega",
      varios: "Cartas que esperan tu firma de entrega",
      detalle: "Solo tú puedes firmar la entrega.",
      to: puedeAprobar ? "/equipos/aprobaciones" : lista,
    });
  }

  agregarCola("entregas-por-autorizar", "autorizar_entrega", tramitables.filter((l) => !l.entrega_autorizada), {
    uno: "Entrega por autorizar",
    varios: "Entregas por autorizar",
    detalle: "Préstamos que siguen sin visto bueno.",
  });
  agregarCola(
    "devoluciones-por-confirmar",
    "confirmar_devolucion",
    loans.filter((l) => l.estado === "pendiente_confirmacion"),
    {
      uno: "Devolución por confirmar",
      varios: "Devoluciones por confirmar",
      detalle: "El equipo regresó; falta revisarlo.",
    }
  );
  agregarCola("incidencias", "cerrar_incidencia", loans.filter((l) => l.estado === "incompleto"), {
    uno: "Incidencia abierta",
    varios: "Incidencias abiertas",
    detalle: "Devoluciones incompletas o con daño.",
  });

  if (borradores > 0 && puede("equipos_prestamos", "solicitar")) {
    salida.push({
      id: "borradores",
      cantidad: borradores,
      titulo: plural(borradores, "Préstamo a medio capturar", "Préstamos a medio capturar"),
      detalle: "Sin confirmar no hay folio ni carta responsiva.",
      to: "/equipos/nuevo",
      tono: "neutro",
    });
  }

  return salida;
}

/** Lo urgente primero; lo demás conserva su orden. */
export function ordenarPendientes(items) {
  return [...items].sort((a, b) => Number(b.tono === "urgente") - Number(a.tono === "urgente"));
}

/** Un renglón por préstamo abierto, con su motivo más grave. Los atrasados
 * primero, del más viejo al más reciente. */
export function requiereAtencion(loans = []) {
  return loans
    .filter((l) => ABIERTOS.includes(l.estado))
    .map((l) => {
      let motivo = null;
      if (l.atrasado) motivo = `Atrasado ${l.dias_atraso} ${plural(l.dias_atraso, "día", "días")}`;
      else if (l.estado === "pendiente_confirmacion") motivo = "Devolución por confirmar";
      else if (l.estado === "incompleto") motivo = "Incidencia abierta";
      else if (!l.entrega_autorizada) motivo = "Entrega sin autorizar";
      return motivo && { ...l, motivoAtencion: motivo };
    })
    .filter(Boolean)
    .sort((a, b) => (b.dias_atraso || 0) - (a.dias_atraso || 0));
}

/** Acciones principales de la portada; la primera es la destacada. `accion:
 * "ticket"` abre el formulario de ticket, las demás navegan. */
export function accionesDeInicio({ user, puede }) {
  const rol = user?.role;
  const acciones = [];
  if (PRESUPUESTOS_ROLES.includes(rol)) {
    acciones.push({ id: "gasto", label: "Nuevo gasto", to: "/gastos-generales?nuevo=1" });
  }
  if (TICKETS_ROLES.includes(rol)) acciones.push({ id: "ticket", label: "Nuevo ticket", accion: "ticket" });
  if (puede("equipos_prestamos", "solicitar")) {
    acciones.push({ id: "prestamo", label: "Nuevo préstamo", to: "/equipos/nuevo" });
  }
  return acciones;
}

const ICONOS = {
  dashboard:
    "M4 5a1 1 0 011-1h14a1 1 0 011 1v2a1 1 0 01-1 1H5a1 1 0 01-1-1V5zm0 8a1 1 0 011-1h6a1 1 0 011 1v6a1 1 0 01-1 1H5a1 1 0 01-1-1v-6zm12 0a1 1 0 011-1h2a1 1 0 011 1v6a1 1 0 01-1 1h-2a1 1 0 01-1-1v-6z",
  gastos:
    "M9 7h6m0 10v-3m-3 3h.01M9 17h.01M9 14h.01M12 14h.01M15 11h.01M12 11h.01M9 11h.01M7 21h10a2 2 0 002-2V5a2 2 0 00-2-2H7a2 2 0 00-2 2v14a2 2 0 002 2z",
  transacciones:
    "M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z",
  validacion: "M9 12.75L11.25 15 15 9.75M21 12a9 9 0 11-18 0 9 9 0 0118 0z",
  creadores:
    "M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z",
};

/** Tarjetas de la portada de Presupuestos. Administración no tiene tarjeta a
 * propósito: es la vista más destructiva y se llega por el menú. */
export function tarjetasDePresupuestos(user) {
  const rol = user?.role;
  const consulta = PRESUPUESTOS_ROLES.includes(rol);
  const soloPropias = rol === "creador" || rol === "marketing_basico";
  return [
    consulta && {
      to: "/dashboard",
      title: "Dashboard",
      description: "Gastos, metas y tendencias por periodo.",
      icon: ICONOS.dashboard,
    },
    consulta && {
      to: "/gastos-generales",
      title: "Gastos Generales",
      description: "Gastos generales y operativos, sin creador.",
      icon: ICONOS.gastos,
    },
    (TICKETS_ROLES.includes(rol) || puedeValidarTickets(user)) && {
      to: "/transacciones",
      title: soloPropias ? "Mis Transacciones" : "Transacciones",
      description: soloPropias ? "Tus tickets, su estado y comprobantes." : "Historial de tickets y comprobantes.",
      icon: ICONOS.transacciones,
    },
    puedeValidarTickets(user) && {
      to: "/validacion",
      title: "Validación",
      description: "Aprobar o rechazar tickets de creadores.",
      icon: ICONOS.validacion,
    },
    consulta && {
      to: "/creadores",
      title: "Creadores",
      description: "Presupuesto y avance de cada creador.",
      icon: ICONOS.creadores,
    },
  ].filter(Boolean);
}

/** Tarjetas de la portada de Equipos: lo mismo que el menú, sin «Inicio» ni
 * «Nuevo préstamo» (ese ya es la acción principal). */
export function tarjetasDeEquipos(user, puede) {
  return equiposVisibles(user, puede)
    .filter((i) => i.to !== "/equipos" && i.to !== "/equipos/nuevo")
    .map((i) => ({
      to: i.to,
      title: i.to === "/equipos/activos" ? "Préstamos activos" : i.label,
      description: i.description,
      icon: i.icon,
    }));
}

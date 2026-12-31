/**
 * Qué muestra la barra inferior del celular a cada persona: hasta tres secciones
 * y la acción principal del módulo; «Menú» lo pone el componente. Lógica pura:
 * `node --test src/shell/barra/logica.test.mjs`.
 *
 * No decide permisos: refleja los de las rutas y los menús.
 */
import { PRESUPUESTOS_ROLES, TICKETS_ROLES, puedeValidarTickets } from "../../modules/presupuestos/roles.js";
import { equiposVisibles } from "../../modules/equipos/navegacion.js";
import { accesoAModulos, rutaDeEquipos } from "../navItems.js";

const ICONOS = {
  inicio: "M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6",
  validacion: "M9 12.75L11.25 15 15 9.75M21 12a9 9 0 11-18 0 9 9 0 0118 0z",
  tickets: "M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z",
  dashboard: "M4 5a1 1 0 011-1h14a1 1 0 011 1v2a1 1 0 01-1 1H5a1 1 0 01-1-1V5zm0 8a1 1 0 011-1h6a1 1 0 011 1v6a1 1 0 01-1 1H5a1 1 0 01-1-1v-6zm12 0a1 1 0 011-1h2a1 1 0 011 1v6a1 1 0 01-1 1h-2a1 1 0 01-1-1v-6z",
  equipos: "M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4",
  presupuestos: "M12 6v12m3-9.5c-.5-1-1.6-1.5-3-1.5-1.7 0-3 .9-3 2.2 0 3.1 6 1.6 6 4.8 0 1.3-1.3 2.3-3 2.3-1.4 0-2.6-.6-3-1.7M21 12a9 9 0 11-18 0 9 9 0 0118 0z",
  perfil: "M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z",
};

function dePresupuestos({ user, acceso }) {
  const rol = user?.role;
  const veReportes = PRESUPUESTOS_ROLES.includes(rol);
  const tickets = { to: "/gastos", label: veReportes ? "Gastos" : "Tickets", icon: ICONOS.tickets };
  const validacion = { to: "/validacion", label: "Validar", icon: ICONOS.validacion, insignia: "validacion" };

  const secciones = [{ to: "/", end: true, label: "Inicio", icon: ICONOS.inicio }];
  if (puedeValidarTickets(user)) secciones.push(validacion);
  else if (TICKETS_ROLES.includes(rol)) secciones.push(tickets);

  if (acceso.equipos) secciones.push({ to: rutaDeEquipos(user?.permisos), label: "Equipos", icon: ICONOS.equipos });
  if (veReportes) secciones.push({ to: "/dashboard", label: "Dashboard", icon: ICONOS.dashboard });
  if (TICKETS_ROLES.includes(rol) && !secciones.some((s) => s.to === tickets.to)) secciones.push(tickets);

  return {
    secciones,
    accion: TICKETS_ROLES.includes(rol) ? { id: "ticket", label: "Nuevo ticket" } : null,
  };
}

/** Orden de preferencia de las secciones de Equipos en la barra. */
const ORDEN_EQUIPOS = ["/equipos", "/equipos/aprobaciones", "/equipos/historial", "/equipos/inventario", "/equipos/activos", "/equipos/dashboard"];
const CORTOS = { "/equipos/aprobaciones": "Aprobar" };

function deEquipos({ user, puede, acceso }) {
  const visibles = equiposVisibles(user, puede);
  const secciones = ORDEN_EQUIPOS.map((to) => visibles.find((item) => item.to === to))
    .filter(Boolean)
    .map((item) => ({
      to: item.to,
      end: item.end,
      label: CORTOS[item.to] || item.label,
      icon: item.icon,
      insignia: item.badgeKey ? "aprobaciones" : undefined,
    }));
  // El otro módulo ocupa el tercer lugar: es el cambio que se hace a un toque.
  if (acceso.presupuestos) secciones.splice(2, 0, { to: "/", end: true, label: "Presupuestos", icon: ICONOS.presupuestos });
  const nuevo = visibles.some((item) => item.to === "/equipos/nuevo");
  return { secciones, accion: nuevo ? { id: "prestamo", label: "Nuevo préstamo", to: "/equipos/nuevo" } : null };
}

export function barraDe({ modulo, user, puede }) {
  const acceso = accesoAModulos(user?.permisos);
  // Las pantallas del sistema (/perfil) viven en el layout de Presupuestos: quien
  // solo tiene Equipos ve ahí la barra de Equipos.
  const esEquipos = modulo === "equipos" || (!acceso.presupuestos && acceso.equipos);
  let barra = esEquipos ? deEquipos({ user, puede, acceso }) : dePresupuestos({ user, acceso });
  if (!acceso.presupuestos && !acceso.equipos) {
    barra = { secciones: [{ to: "/perfil", label: "Mi perfil", icon: ICONOS.perfil }], accion: null };
  }
  return { secciones: barra.secciones.slice(0, 3), accion: barra.accion };
}

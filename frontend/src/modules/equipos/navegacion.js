/**
 * Destinos del módulo Equipos: fuente única para el menú lateral
 * (`EquiposSidebar.jsx`) y las tarjetas de la portada (`pages/InicioPage.jsx`),
 * para que la portada no ofrezca una puerta que el menú esconde. Sin imports:
 * también lo carga la lógica pura de la portada (`shell/inicio/logica.js`).
 */
export const EQUIPOS_NAV_ITEMS = [
  {
    to: "/equipos",
    end: true,
    label: "Inicio",
    icon: "M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6",
    permiso: ["equipos_inventario", "ver"],
  },
  {
    to: "/equipos/dashboard",
    label: "Dashboard",
    description: "KPIs, gráficas y tendencias de préstamos.",
    icon: "M4 5a1 1 0 011-1h14a1 1 0 011 1v2a1 1 0 01-1 1H5a1 1 0 01-1-1V5zm0 8a1 1 0 011-1h6a1 1 0 011 1v6a1 1 0 01-1 1H5a1 1 0 01-1-1v-6zm12 0a1 1 0 011-1h2a1 1 0 011 1v6a1 1 0 01-1 1h-2a1 1 0 01-1-1v-6z",
    permiso: ["equipos_inventario", "ver"],
    // Comparte permiso con Inicio/Inventario a propósito (mismo dato, KPIs
    // globales) — pero un creador solo debe ver lo suyo, así que se oculta
    // por rol y no por permiso (I9, 07/09/2026).
    ocultoParaRoles: ["creador"],
  },
  {
    to: "/equipos/inventario",
    label: "Inventario",
    description: "Catálogo de equipos y su disponibilidad.",
    icon: "M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4",
    permiso: ["equipos_inventario", "ver"],
  },
  {
    to: "/equipos/nuevo",
    label: "Nuevo préstamo",
    description: "Solicitar equipo con firma y fotos.",
    icon: "M12 9v3m0 0v3m0-3h3m-3 0H9m12 0a9 9 0 11-18 0 9 9 0 0118 0z",
    permiso: ["equipos_prestamos", "solicitar"],
  },
  {
    to: "/equipos/activos",
    label: "Activos",
    description: "Equipos prestados en este momento.",
    icon: "M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z",
    permiso: ["equipos_prestamos", "ver_propios"],
    // Comparte permiso con Historial (mismo `ver_propios`) — un creador ve
    // sus préstamos solo desde Historial, sin esta pestaña aparte.
    ocultoParaRoles: ["creador"],
  },
  {
    to: "/equipos/aprobaciones",
    label: "Aprobaciones",
    description: "Firmar, autorizar entregas y confirmar devoluciones.",
    icon: "M9 12.75L11.25 15 15 9.75M21 12a9 9 0 11-18 0 9 9 0 0118 0z",
    // OR: la pestaña se muestra si el usuario puede cualquiera de las tres
    // colas de Aprobaciones — dentro, cada cola ya se esconde por su cuenta.
    permiso: [
      ["equipos_aprobacion", "autorizar_entrega"],
      ["equipos_aprobacion", "confirmar_devolucion"],
      ["equipos_aprobacion", "cerrar_incidencia"],
    ],
    badgeKey: "pendingCount",
  },
  {
    to: "/equipos/historial",
    label: "Historial",
    description: "Registro completo de préstamos.",
    icon: "M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z",
    permiso: ["equipos_prestamos", "ver_propios"],
  },
];

/** Items que este usuario puede ver. Cada item lista su (modulo, accion); un
 * array de pares es un OR. `puede` viene de `usePermisos()`. */
export function equiposVisibles(user, puede) {
  return EQUIPOS_NAV_ITEMS.filter((item) => {
    if (item.ocultoParaRoles?.includes(user?.role)) return false;
    if (Array.isArray(item.permiso[0])) {
      return item.permiso.some(([mod, acc]) => puede(mod, acc));
    }
    return puede(item.permiso[0], item.permiso[1]);
  });
}

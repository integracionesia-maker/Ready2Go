/**
 * Lo que la tarjeta de título muestra en cada ruta mientras la pantalla no
 * diga otra cosa (cargando, error, sin datos): título, descripción e ícono. El
 * ícono es el mismo del menú lateral.
 */
import { EQUIPOS_NAV_ITEMS } from "@/modules/equipos/navegacion";
import { NAV_ITEMS, PROFILE_ITEM } from "@/modules/presupuestos/navegacion";

const ICONOS = Object.fromEntries(
  [...NAV_ITEMS, PROFILE_ITEM, ...EQUIPOS_NAV_ITEMS].map((i) => [i.to, i.icon])
);

const SECCIONES = {
  "/": ["Inicio", "Control de Presupuestos"],
  "/dashboard": ["Dashboard", "Gastos, metas y tendencias por periodo."],
  "/creadores": ["Creadores", "Presupuesto y avance de cada creador."],
  "/transacciones": ["Historial de transacciones", "Tickets, su estado y comprobantes."],
  "/validacion": ["Validación de tickets", "Aprobar o rechazar tickets de creadores."],
  "/gastos-generales": ["Gastos generales", "Gastos generales y operativos, sin creador."],
  "/todos-los-gastos": ["Todos los gastos", "Tickets, gastos generales y operativos en una sola lista."],
  "/administracion": ["Administración", "Creadores, marcas y ciclos de presupuesto."],
  "/administracion-sistema": ["Administración del sistema", "Cuentas, roles y avisos."],
  "/auditoria": ["Auditoría del sistema", "Quién hizo qué y cuándo."],
  "/perfil": ["Mi perfil", "Tu cuenta, contraseña y firma."],
  "/equipos": ["Inicio", "Control de Equipos"],
  "/equipos/dashboard": ["Dashboard", "KPIs, gráficas y tendencias de préstamos."],
  "/equipos/inventario": ["Inventario", "Catálogo de equipos y su disponibilidad."],
  "/equipos/nuevo": ["Nuevo préstamo", "Solicitar equipo con firma y fotos."],
  "/equipos/activos": ["Préstamos activos", "Equipos prestados en este momento."],
  "/equipos/aprobaciones": ["Aprobaciones", "Firmar, autorizar entregas y confirmar devoluciones."],
  "/equipos/historial": ["Historial", "Registro completo de préstamos."],
};

const ICONOS_AJENOS = {
  "/administracion-sistema": ICONOS["/administracion"],
  "/auditoria": ICONOS["/transacciones"],
};

/** `null` en las rutas sin tarjeta de título (403, 404). */
export function seccionDe(pathname) {
  const ruta = pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;
  if (ruta.startsWith("/equipos/prestamo/")) {
    return { titulo: "Ficha de préstamo", icono: ICONOS["/equipos/historial"] };
  }
  const datos = SECCIONES[ruta];
  if (!datos) return null;
  return { titulo: datos[0], subtitulo: datos[1], icono: ICONOS[ruta] || ICONOS_AJENOS[ruta] };
}

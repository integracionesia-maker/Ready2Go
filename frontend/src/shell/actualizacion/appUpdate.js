/**
 * Detector de «hay una versión nueva de GOCreate» (04/12/2026). Base: la actualización automática de Radar (`go_radar/frontend/src/lib/appUpdate.js`).
 *
 * Cada compilación lleva su identificador dentro del código (`VITE_APP_BUILD`, ver `vite.config.js`) y publica el mismo en `/version.json` (el servidor lo manda SIN caché). Si lo que dice
 * el servidor ya no es lo que trae esta pestaña, la pestaña (o la app instalada, que puede llevar días abierta) está vieja.
 *
 * Aquí vive lo que se puede probar solo (`appUpdate.test.mjs`): consultar la versión, decidir si es nueva, decidir si es buen momento para recargar y no entrar en ciclos de recarga.
 * `AppUpdater.jsx` lo usa. Nada de esto toca el DOM salvo `isBusy`, que recibe el documento.
 */

// En desarrollo y en las pruebas la versión es «dev» y no se compara con nada. `import.meta.env` no existe fuera de Vite (pruebas con `node --test`): de ahí el `?.`.
const BUILD_INCRUSTADO = import.meta.env?.VITE_APP_BUILD;
let actual = typeof BUILD_INCRUSTADO === "string" && BUILD_INCRUSTADO ? BUILD_INCRUSTADO : "dev";

export const currentBuild = () => actual;
export const _setBuildForTests = (valor) => {
  actual = valor;
};

const ID = /^[A-Za-z0-9._-]{1,64}$/;

/** La versión que tiene el servidor ahora, o `null` si no se pudo saber (sin red, no existe el archivo, la respuesta no es lo esperado): ante la duda, no se hace nada. */
export async function fetchLatestBuild(fetcher = (...args) => fetch(...args)) {
  try {
    const respuesta = await fetcher(`/version.json?t=${Date.now()}`, {
      cache: "no-store",
      headers: { Accept: "application/json" },
      credentials: "omit",
    });
    if (!respuesta.ok) return null;
    const cuerpo = await respuesta.json();
    return cuerpo && typeof cuerpo.id === "string" && ID.test(cuerpo.id) ? cuerpo.id : null;
  } catch {
    return null;
  }
}

export function isNewBuild(ultima) {
  return Boolean(ultima) && actual !== "dev" && ultima !== actual;
}

// Pantallas donde una recarga a media tarea haría perder lo que la persona ya capturó y no se guarda hasta el final: el asistente de Nuevo préstamo (fotos, firma y accesorios
// viven en la memoria de la pestaña hasta confirmar). Ahí solo se actualiza al CAMBIAR de pantalla, nunca por inactividad ni al esconder la pestaña.
const RUTAS_PROTEGIDAS = /^\/equipos\/nuevo(\/|$)/;
export const isGuardedRoute = (ruta) => RUTAS_PROTEGIDAS.test(ruta || "");

/** Mientras la persona esté escribiendo o tenga una ventana abierta (editar, crear, firmar, confirmar), no se recarga. */
export function isBusy(doc = document) {
  const activo = doc.activeElement;
  if (activo && activo !== doc.body) {
    const etiqueta = activo.tagName;
    if (etiqueta === "INPUT" || etiqueta === "TEXTAREA" || etiqueta === "SELECT" || activo.isContentEditable) return true;
  }
  return Boolean(doc.querySelector('[role="dialog"], [role="alertdialog"], [aria-modal="true"]'));
}

// Tope de recargas automáticas (si por algo el servidor sigue diciendo otra versión después de recargar, no se queda recargando sin fin): 2 cada 10 minutos por pestaña.
const CLAVE_REGISTRO = "gocreate_recargas_auto";
const VENTANA_MS = 10 * 60 * 1000;
const MAX_RECARGAS = 2;

function leerRegistro(ahora, almacen) {
  try {
    const lista = JSON.parse(almacen.getItem(CLAVE_REGISTRO) || "[]");
    return Array.isArray(lista) ? lista.filter((t) => typeof t === "number" && ahora - t < VENTANA_MS) : [];
  } catch {
    return [];
  }
}

export function canAutoReload(ahora = Date.now(), almacen = window.sessionStorage) {
  return leerRegistro(ahora, almacen).length < MAX_RECARGAS;
}

export function noteAutoReload(ahora = Date.now(), almacen = window.sessionStorage) {
  try {
    almacen.setItem(CLAVE_REGISTRO, JSON.stringify([...leerRegistro(ahora, almacen), ahora]));
  } catch {
    /* sin almacenamiento no hay cómo llevar la cuenta y el tope queda sin efecto */
  }
}

export function reloadPage() {
  window.location.reload();
}

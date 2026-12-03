/**
 * GOCreate se puede instalar como aplicación: es la misma web, con su ícono y en
 * su propia ventana.
 *
 * Chrome, Edge y Android avisan con `beforeinstallprompt` que se puede instalar,
 * y entonces hay un botón que lo hace. El aviso puede llegar **antes** de que
 * React pinte la pantalla, así que se captura al arrancar (`main.jsx`). Donde no
 * existe (iPhone, Safari de Mac, Firefox), la pantalla explica los pasos.
 */
import { useSyncExternalStore } from "react";
import { equipoDe } from "./dispositivo";

let estado = { aviso: null, recienInstalada: false };
const oyentes = new Set();

function cambiar(parte) {
  estado = { ...estado, ...parte };
  oyentes.forEach((avisar) => avisar());
}

function suscribir(avisar) {
  oyentes.add(avisar);
  return () => oyentes.delete(avisar);
}

export function useInstalacion() {
  return useSyncExternalStore(suscribir, () => estado);
}

export function iniciarInstalacion(registrarElTrabajador = import.meta.env.PROD) {
  window.addEventListener("beforeinstallprompt", (evento) => {
    evento.preventDefault(); // sin la barra del navegador: se ofrece desde «Descargar aplicación»
    cambiar({ aviso: evento });
  });
  window.addEventListener("appinstalled", () => cambiar({ aviso: null, recienInstalada: true }));
  // Solo en producción: en desarrollo un service worker estorba.
  if (registrarElTrabajador && "serviceWorker" in navigator) {
    window.addEventListener("load", () => {
      // Sin él la aplicación funciona igual; algún navegador podría no ofrecer instalarla.
      navigator.serviceWorker.register("/sw.js").catch(() => undefined);
    });
  }
}

/** Abre el cuadro de instalación del navegador. */
export async function instalar() {
  const { aviso } = estado;
  if (!aviso) return "no_disponible";
  cambiar({ aviso: null }); // el navegador solo deja usarlo una vez
  try {
    await aviso.prompt();
    return (await aviso.userChoice).outcome === "accepted" ? "aceptada" : "rechazada";
  } catch {
    return "no_disponible";
  }
}

/** ¿Ya se está usando como aplicación instalada y no en una pestaña del navegador? */
export function estaInstalada() {
  try {
    return window.matchMedia?.("(display-mode: standalone)").matches === true || window.navigator.standalone === true;
  } catch {
    return false;
  }
}

export function equipoActual() {
  return equipoDe(navigator.userAgent, navigator.maxTouchPoints ?? 0);
}

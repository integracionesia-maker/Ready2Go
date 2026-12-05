import { useCallback, useEffect, useRef, useState } from "react";
import { useLocation } from "react-router-dom";

import { canAutoReload, currentBuild, fetchLatestBuild, isBusy, isGuardedRoute, isNewBuild, noteAutoReload, reloadPage } from "./appUpdate";

// Cada cuánto se pregunta al servidor si hay una versión nueva (solo con la pestaña a la vista), cuánto debe llevar quieta la persona para recargar sin avisar y cada cuánto se revisa eso.
export const CHECK_EVERY_MS = 60_000;
export const IDLE_MS = 30_000;
const TICK_MS = 5_000;

/**
 * Actualiza GOCreate SOLA cuando hay una versión nueva (04/12/2026): antes había que avisar a la gente que recargara después de cada despliegue, y quien dejaba GOCreate abierta
 * (o instalada en el teléfono) seguía con el código viejo, y con pantallas que ya no existían en el servidor, hasta recargar a mano.
 *
 * Cuándo pregunta: al abrir, al volver a la pestaña o a la app (también al reanudar en el teléfono), al recuperar la red y cada minuto mientras la pestaña está a la vista.
 * Cuándo recarga, ya sabiendo que hay una versión nueva (y siempre con un tope de 2 recargas cada 10 minutos):
 *  - la pestaña está escondida (la persona no está mirando): en cuanto se detecta;
 *  - la persona cambia de pantalla: la nueva pantalla se abre ya con la versión nueva;
 *  - lleva 30 s sin tocar nada y no está escribiendo ni tiene una ventana abierta.
 * En el asistente de Nuevo préstamo (fotos y firma que viven en la memoria de la pestaña) solo se actualiza al cambiar de pantalla.
 * Mientras espera el momento oportuno se ve un aviso discreto con «Actualizar» (en el teléfono, arriba de la barra inferior).
 */
export default function AppUpdater() {
  const { pathname } = useLocation();
  const [pendiente, setPendiente] = useState(false);
  const ultimaActividad = useRef(Date.now());
  const rutaRef = useRef(pathname);
  const pendienteRef = useRef(false);
  const recargandoRef = useRef(false); // ya se pidió recargar: no se vuelve a pedir mientras el navegador termina de hacerlo
  const protegida = isGuardedRoute(pathname);

  const recargar = useCallback((manual = false) => {
    if (recargandoRef.current) return;
    if (!manual) {
      if (!canAutoReload()) return;
      noteAutoReload();
    }
    recargandoRef.current = true;
    reloadPage();
  }, []);

  // Pregunta al servidor.
  const revisar = useCallback(async () => {
    if (pendienteRef.current || currentBuild() === "dev") return; // en desarrollo no hay nada que comparar ni se hace la consulta
    if (isNewBuild(await fetchLatestBuild())) {
      pendienteRef.current = true;
      setPendiente(true);
      if (document.hidden && !isGuardedRoute(rutaRef.current)) recargar();
    }
  }, [recargar]);

  useEffect(() => {
    const primera = setTimeout(revisar, 4_000); // no compite con la carga inicial
    const cadaMinuto = setInterval(() => {
      if (!document.hidden) revisar();
    }, CHECK_EVERY_MS);
    const volvio = () => {
      if (!document.hidden) revisar();
    };
    document.addEventListener("visibilitychange", volvio);
    window.addEventListener("focus", volvio);
    window.addEventListener("online", volvio);
    window.addEventListener("pageshow", volvio);
    return () => {
      clearTimeout(primera);
      clearInterval(cadaMinuto);
      document.removeEventListener("visibilitychange", volvio);
      window.removeEventListener("focus", volvio);
      window.removeEventListener("online", volvio);
      window.removeEventListener("pageshow", volvio);
    };
  }, [revisar]);

  // Si la pestaña se esconde con una versión nueva ya detectada, se recarga ahí (en el asistente protegido, no).
  useEffect(() => {
    const alEsconder = () => {
      if (document.hidden && pendienteRef.current && !isGuardedRoute(rutaRef.current)) recargar();
    };
    document.addEventListener("visibilitychange", alEsconder);
    return () => document.removeEventListener("visibilitychange", alEsconder);
  }, [recargar]);

  // Actividad de la persona (para saber si lleva quieta).
  useEffect(() => {
    const tocar = () => {
      ultimaActividad.current = Date.now();
    };
    const eventos = ["pointerdown", "keydown", "touchstart", "wheel"];
    eventos.forEach((nombre) => window.addEventListener(nombre, tocar, { passive: true }));
    return () => eventos.forEach((nombre) => window.removeEventListener(nombre, tocar));
  }, []);

  // Quieta y sin escribir: se recarga sola.
  useEffect(() => {
    if (!pendiente || protegida) return undefined;
    const reloj = setInterval(() => {
      if (Date.now() - ultimaActividad.current >= IDLE_MS && !isBusy()) recargar();
    }, TICK_MS);
    return () => clearInterval(reloj);
  }, [pendiente, protegida, recargar]);

  // Cambió de pantalla con una versión nueva esperando: la pantalla nueva se abre ya actualizada.
  useEffect(() => {
    const cambio = rutaRef.current !== pathname;
    rutaRef.current = pathname;
    if (cambio && pendienteRef.current) recargar();
  }, [pathname, recargar]);

  if (!pendiente || document.hidden) return null;
  return (
    <div
      role="status"
      aria-live="polite"
      data-testid="aviso-version-nueva"
      className="fixed bottom-[calc(5.5rem+env(safe-area-inset-bottom))] left-4 z-[46] flex max-w-[min(22rem,calc(100vw-2rem))] items-center gap-3 rounded-go-xl border px-4 py-3 sm:bottom-4"
      style={{
        background: "var(--go-surface-raised)",
        borderColor: "var(--go-border)",
        color: "var(--go-text-primary)",
        boxShadow: "0 8px 24px rgba(0,0,0,0.35)",
      }}
    >
      <svg viewBox="0 0 24 24" className="h-4 w-4 flex-none" fill="none" stroke="var(--go-orange)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M21 12a9 9 0 1 1-3-6.7L21 8M21 3v5h-5" />
      </svg>
      <span className="min-w-0 flex-1 font-body text-sm">
        {protegida ? "Hay una versión nueva de GOCreate. Se aplicará al cambiar de pantalla." : "Hay una versión nueva de GOCreate. Se actualizará sola en un momento."}
      </span>
      <button type="button" className="btn-go-ghost min-h-11 flex-none px-3" onClick={() => recargar(true)} data-testid="aviso-version-actualizar">
        Actualizar
      </button>
    </div>
  );
}

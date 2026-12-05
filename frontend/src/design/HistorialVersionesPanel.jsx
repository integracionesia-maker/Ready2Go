import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import GlassModal from "./GlassModal";
import { APP_VERSION, COMMIT_HASH } from "./buildInfo";

/**
 * Historial de versiones (04/12/2026): lo que cambió en GOCreate y cuándo, de lo más reciente a lo más antiguo. Sale de `historial-versiones.json`, que `vite.config.js` arma al
 * compilar desde `CHANGELOG.md` (sin caché en el servidor: siempre es el de la versión que está sirviendo). La primera entrada es la versión actual.
 *
 * Portal por la misma razón que `AboutPanel.jsx`: el `<header>` que contiene el menú de perfil tiene `backdrop-filter`, y eso encierra a los descendientes `fixed`.
 * Cero datos de negocio: es texto del CHANGELOG, el mismo para cualquier rol.
 */

const FORMATO_FECHA = new Intl.DateTimeFormat("es-MX", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

export function fechaLegible(aaaaMmDd) {
  const fecha = new Date(`${aaaaMmDd}T00:00:00Z`);
  return Number.isNaN(fecha.getTime()) ? aaaaMmDd : FORMATO_FECHA.format(fecha);
}

export default function HistorialVersionesPanel({ open, onClose }) {
  const [estado, setEstado] = useState({ cargando: true, entradas: [], error: false });

  useEffect(() => {
    if (!open) return undefined;
    let vigente = true;
    setEstado({ cargando: true, entradas: [], error: false });
    fetch(`/historial-versiones.json?t=${Date.now()}`, { cache: "no-store", credentials: "omit" })
      .then((respuesta) => (respuesta.ok ? respuesta.json() : Promise.reject(new Error(String(respuesta.status)))))
      .then((cuerpo) => {
        if (vigente) setEstado({ cargando: false, entradas: Array.isArray(cuerpo?.entradas) ? cuerpo.entradas : [], error: false });
      })
      .catch(() => {
        if (vigente) setEstado({ cargando: false, entradas: [], error: true });
      });
    return () => {
      vigente = false;
    };
  }, [open]);

  if (typeof document === "undefined") return null;

  return createPortal(
    <GlassModal open={open} onClose={onClose} title="Historial de versiones" className="!max-w-2xl">
      <div className="space-y-4" data-testid="historial-versiones">
        <p className="font-mono text-[11px]" style={{ color: "var(--go-text-muted)" }}>
          Estás en v{APP_VERSION} · {COMMIT_HASH}. GOCreate se actualiza sola cuando hay una versión nueva.
        </p>

        {estado.cargando && (
          <p className="font-body text-sm" style={{ color: "var(--go-text-secondary)" }}>
            Cargando…
          </p>
        )}
        {estado.error && (
          <p role="alert" className="font-body text-sm" style={{ color: "var(--go-error)" }}>
            No se pudo cargar el historial. Intenta de nuevo en un momento.
          </p>
        )}
        {!estado.cargando && !estado.error && estado.entradas.length === 0 && (
          <p className="font-body text-sm" style={{ color: "var(--go-text-secondary)" }}>
            Esta versión no trae historial.
          </p>
        )}

        <ol className="max-h-[60vh] space-y-2 overflow-y-auto pr-1">
          {estado.entradas.map((entrada, indice) => (
            <li key={`${entrada.fecha}-${indice}`} className="rounded-go border px-3 py-2.5" style={{ borderColor: "var(--go-border)" }}>
              <details open={indice === 0}>
                <summary className="cursor-pointer list-none">
                  <span className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                    <span className="font-mono text-[11px]" style={{ color: "var(--go-text-muted)" }}>
                      {fechaLegible(entrada.fecha)}
                    </span>
                    {indice === 0 && (
                      <span className="rounded-full px-2 py-0.5 font-display text-[10px] font-semibold uppercase tracking-wide" style={{ background: "var(--go-orange)", color: "#fff" }}>
                        Versión actual
                      </span>
                    )}
                  </span>
                  <span className="mt-0.5 block font-display text-sm font-semibold" style={{ color: "var(--go-text-primary)" }}>
                    {entrada.titulo}
                  </span>
                </summary>
                <div className="mt-2 space-y-2">
                  {entrada.secciones.map((seccion, i) => (
                    <div key={`${seccion.nombre}-${i}`}>
                      {seccion.nombre && (
                        <p className="go-eyebrow mb-1">{seccion.nombre}</p>
                      )}
                      <ul className="list-disc space-y-1 pl-5 font-body text-[13px] leading-snug" style={{ color: "var(--go-text-secondary)" }}>
                        {seccion.puntos.map((punto, j) => (
                          <li key={j}>{punto}</li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              </details>
            </li>
          ))}
        </ol>
      </div>
    </GlassModal>,
    document.body,
  );
}

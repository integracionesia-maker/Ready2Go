import { useId } from "react";
import { motion } from "motion/react";
import { springSnappy } from "./motion";

/** Pestañas de sección: la marca de la elegida se desliza hasta la nueva. */
export default function Pestanas({ etiqueta, opciones, actual, onCambiar }) {
  const marca = useId();
  return (
    <nav aria-label={etiqueta} className="flex flex-wrap items-center gap-1 rounded-go p-1" style={{ background: "var(--go-surface)" }}>
      {opciones.map((o) => {
        const activa = o.key === actual;
        return (
          <button
            key={o.key}
            type="button"
            aria-current={activa ? "true" : undefined}
            onClick={() => onCambiar(o.key)}
            className="relative rounded-go px-3 py-1.5 font-display text-xs font-semibold tracking-wide transition-colors duration-200 sm:px-4 sm:text-sm"
            style={{ color: activa ? "var(--go-orange)" : "var(--go-text-secondary)" }}
          >
            {activa && (
              <motion.span
                layoutId={marca}
                aria-hidden="true"
                className="absolute inset-0 z-0"
                style={{ background: "var(--go-surface-sunken)", borderRadius: "var(--go-radius)" }}
                transition={springSnappy}
              />
            )}
            <span className="relative z-10">{o.label}</span>
          </button>
        );
      })}
    </nav>
  );
}

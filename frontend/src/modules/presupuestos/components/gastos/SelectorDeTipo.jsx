import { useId } from "react";
import { motion } from "motion/react";
import { formatMXN, useCuentaAnimada } from "@/design";
import { springSnappy } from "@/design/motion";
import SkeletonShimmer from "@/design/SkeletonShimmer";
import { PESTANAS } from "../../utils/gastos";

const ACENTOS = { todo: "var(--go-text-primary)", tickets: "#8B6FE8", generales: "var(--go-orange)", operativos: "#00A3B6" };

function Cifra({ valor }) {
  return formatMXN(useCuentaAnimada(valor));
}

/**
 * El interruptor de la pantalla «Gastos»: cambia la lista y de paso dice cuánto suma cada tipo
 * con los filtros puestos. Lo elegido se levanta sobre un riel neutro, sin relleno de color,
 * para que no se confunda con los botones naranjas.
 */
export default function SelectorDeTipo({ actual, resumen, cargando = false, onCambiar }) {
  const marca = useId();
  return (
    <div role="group" aria-label="Qué gastos ver" className="go-segmentos grid grid-cols-2 gap-1 lg:grid-cols-4">
      {PESTANAS.map((p) => {
        const { total, cuantos } = resumen[p.id];
        return (
          <button
            key={p.id}
            type="button"
            aria-pressed={p.id === actual}
            onClick={() => onCambiar(p.id)}
            data-testid={`ver-${p.id}`}
            className="go-segmento min-w-0 px-3.5 py-2.5 text-left"
            style={{ "--go-segmento-acento": ACENTOS[p.id] }}
          >
            {p.id === actual && (
              <motion.span layoutId={marca} aria-hidden="true" className="go-segmento-marca" style={{ borderRadius: "var(--go-radius)" }} transition={springSnappy} />
            )}
            <span className="relative z-10 flex flex-wrap items-center justify-between gap-x-2">
              <span className="flex items-center gap-2 font-display text-sm font-bold tracking-wide">
                <span aria-hidden="true" className="h-2 w-2 flex-shrink-0 rounded-full" style={{ background: ACENTOS[p.id] }} />
                {p.titulo}
              </span>
              <span className="font-body text-xs" style={{ color: "var(--go-text-muted)" }}>
                {cargando ? "" : cuantos === 1 ? "1 movimiento" : `${cuantos} movimientos`}
              </span>
            </span>
            <span className="relative z-10 mt-0.5 block truncate font-display text-lg font-bold tracking-tight sm:text-xl">
              {cargando ? <SkeletonShimmer className="my-1 h-5 w-28 max-w-full" /> : <Cifra valor={total} />}
            </span>
          </button>
        );
      })}
    </div>
  );
}

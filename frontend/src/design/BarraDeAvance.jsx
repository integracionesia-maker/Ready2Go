import { motion } from "motion/react";
import { EASE_OUT } from "./motion";

/**
 * Barra que se llena desde cero al aparecer y se ajusta cuando cambia el valor.
 * Se mueve con `transform` (no anima el ancho); con «reducir movimiento» salta al valor.
 */
export default function BarraDeAvance({ pct, color, fondo = "var(--go-border)", className = "h-2 rounded-full", retraso = 0 }) {
  const lleno = Math.min(Math.max(Number(pct) || 0, 0), 100);
  return (
    <div className={`w-full overflow-hidden ${className}`} style={{ background: fondo }} aria-hidden="true">
      <motion.div
        className="h-full w-full"
        style={{ background: color, borderRadius: "inherit" }}
        initial={{ x: "-100%" }}
        animate={{ x: `${lleno - 100}%` }}
        transition={{ duration: 0.7, ease: EASE_OUT, delay: retraso }}
      />
    </div>
  );
}

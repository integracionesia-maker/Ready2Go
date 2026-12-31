import { useEffect, useRef, useState } from "react";
import { animate, useReducedMotion } from "motion/react";
import { EASE_OUT } from "./motion";

/** La cifra sube (o baja) desde la anterior hasta la nueva; sin movimiento, salta. */
export function useCuentaAnimada(valor) {
  const sinMovimiento = useReducedMotion();
  const [mostrado, setMostrado] = useState(sinMovimiento ? valor : 0);
  const desde = useRef(sinMovimiento ? valor : 0);

  useEffect(() => {
    if (sinMovimiento) {
      desde.current = valor;
      setMostrado(valor);
      return undefined;
    }
    const control = animate(desde.current, valor, {
      duration: 0.6,
      ease: EASE_OUT,
      onUpdate: (v) => {
        desde.current = v;
        setMostrado(v);
      },
    });
    return () => control.stop();
  }, [valor, sinMovimiento]);

  return mostrado;
}

import { useCallback, useState } from "react";

// Lo que tarda la fila en salir (ver `go-fila-sale` en index.css).
export const SALIDA_MS = 420;
const espera = (ms) => new Promise((listo) => setTimeout(listo, ms));

/** Clases de una fila según su marca: resaltada y, después, saliendo. */
export const claseDeFila = (marca) => (marca ? `go-fila-resuelta${marca.sale ? " go-fila-sale" : ""}` : "");

/**
 * Filas sobre las que ya se decidió y siguen un momento en pantalla:
 * primero quedan marcadas y luego salen, antes de recargar la lista.
 */
export default function useFilasResueltas() {
  const [resueltas, setResueltas] = useState({});

  const marcar = useCallback((clave, datos) => {
    setResueltas((actual) => {
      const nuevas = { ...actual };
      if (datos) nuevas[clave] = datos;
      else delete nuevas[clave];
      return nuevas;
    });
  }, []);

  /** Deja ver la marca durante `pausa` y anima la salida; resuelve al terminar. */
  const despedir = useCallback(
    async (clave, datos, { pausa = 0 } = {}) => {
      marcar(clave, datos);
      if (pausa) await espera(pausa);
      marcar(clave, { ...datos, sale: true });
      await espera(SALIDA_MS);
    },
    [marcar]
  );

  return { resueltas, marcar, despedir };
}

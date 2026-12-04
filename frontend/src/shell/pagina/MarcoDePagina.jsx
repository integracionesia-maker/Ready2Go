import { createContext, useCallback, useContext, useLayoutEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { useLocation } from "react-router-dom";
import TarjetaDeTitulo from "./TarjetaDeTitulo";
import { seccionDe } from "./secciones";

const Marco = createContext(null);

/**
 * El marco de todas las pantallas: la tarjeta de título arriba y, debajo, un
 * panel con TODO el contenido. Son dos paneles hermanos, separados entre sí y de
 * la cabecera y el menú por el mismo hueco (`--go-hueco`), así ninguna pantalla
 * acomoda sus márgenes a mano.
 *
 * Si la pantalla no dibuja su `CabeceraDePagina` (cargando, error), el marco
 * pone la de la ruta.
 */
export default function MarcoDePagina({ contraido, children }) {
  const { pathname } = useLocation();
  const [ranura, setRanura] = useState(null);
  const [propias, setPropias] = useState(0);
  const registrar = useCallback(() => {
    setPropias((n) => n + 1);
    return () => setPropias((n) => n - 1);
  }, []);
  const valor = useMemo(() => ({ ranura, registrar }), [ranura, registrar]);
  const seccion = seccionDe(pathname);

  return (
    <main className={`go-main ${contraido ? "es-contraido" : ""}`}>
      {propias === 0 && seccion && <TarjetaDeTitulo {...seccion} />}
      <div ref={setRanura} className="empty:hidden" />
      <div className="go-panel" data-testid="panel-de-contenido">
        <div className="mx-auto w-full max-w-7xl">
          <Marco.Provider value={valor}>{children}</Marco.Provider>
        </div>
      </div>
    </main>
  );
}

/**
 * Lo que una pantalla le pone a su tarjeta de título. Se escribe junto al
 * contenido y se dibuja fuera del panel. Lo que no se pase sale de la ruta.
 */
export function CabeceraDePagina(props) {
  const marco = useContext(Marco);
  const { pathname } = useLocation();
  const registrar = marco?.registrar;
  useLayoutEffect(() => registrar?.(), [registrar]);

  const dados = Object.fromEntries(Object.entries(props).filter(([, v]) => v !== undefined));
  const tarjeta = <TarjetaDeTitulo {...seccionDe(pathname)} {...dados} />;

  if (!marco) return tarjeta;
  return marco.ranura ? createPortal(tarjeta, marco.ranura) : null;
}

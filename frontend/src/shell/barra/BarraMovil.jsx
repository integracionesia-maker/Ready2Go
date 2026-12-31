import { useEffect, useState } from "react";
import { Link, NavLink } from "react-router-dom";
import { motion } from "motion/react";
import { MarcaDeMenu } from "@/design";
import { useAuth } from "@/context/AuthContext";
import { usePermisos } from "@/modules/equipos/permisos/usePermisos";
import { barraDe } from "./logica";

const CAMPOS = "input:not([type=checkbox]):not([type=radio]):not([type=file]):not([type=button]), textarea, select";

/** Con el teclado abierto la barra estorba: se esconde mientras se escribe. */
function useEscribiendo() {
  const [escribiendo, setEscribiendo] = useState(false);
  useEffect(() => {
    const revisar = () => setEscribiendo(Boolean(document.activeElement?.matches?.(CAMPOS)));
    // En `focusout` el foco todavía no llega a su destino: se revisa después.
    const alSalir = () => setTimeout(revisar, 0);
    document.addEventListener("focusin", revisar);
    document.addEventListener("focusout", alSalir);
    return () => {
      document.removeEventListener("focusin", revisar);
      document.removeEventListener("focusout", alSalir);
    };
  }, []);
  return escribiendo;
}

function Icono({ d, className = "h-5 w-5" }) {
  return (
    <svg aria-hidden="true" className={className} fill="none" stroke="currentColor" strokeWidth={1.8} viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" d={d} />
    </svg>
  );
}

function Seccion({ item, cuenta, onClick, grupo }) {
  return (
    <NavLink to={item.to} end={item.end} onClick={onClick} className="go-barra-item">
      {({ isActive }) => (
        <>
          {isActive && <MarcaDeMenu grupo={grupo} />}
          <span className="relative">
            <Icono d={item.icon} />
            {cuenta > 0 && (
              <span
                className="absolute -right-3 -top-1.5 flex h-4 min-w-[1rem] items-center justify-center rounded-full px-1 font-display text-[9px] font-bold text-white"
                style={{ background: "var(--go-orange)" }}
              >
                {cuenta > 99 ? "99+" : cuenta}
              </span>
            )}
          </span>
          <span className="max-w-full truncate">{item.label}</span>
        </>
      )}
    </NavLink>
  );
}

/**
 * Barra inferior del celular (<768px, donde el menú lateral es un cajón): las
 * secciones principales de cada rol, la acción del módulo al centro y «Menú»
 * para todo lo demás. Queda sobre los cajones (z-40) y bajo los modales (z-50).
 */
export default function BarraMovil({ modulo, menuAbierto, onMenu, onCerrarMenu, onTicket, insignias = {} }) {
  const { user } = useAuth();
  const { puede } = usePermisos();
  const escribiendo = useEscribiendo();
  if (!user) return null;

  const { secciones, accion } = barraDe({ modulo, user, puede });
  // La acción va al centro: antes de ella caben dos secciones.
  const antes = accion ? secciones.slice(0, 2) : secciones;
  const despues = accion ? secciones.slice(2) : [];
  const seccion = (item) => <Seccion key={item.to} item={item} cuenta={insignias[item.insignia]} onClick={onCerrarMenu} grupo={`barra-${modulo}`} />;
  const alAccionar = () => {
    onCerrarMenu?.();
    if (accion.id === "ticket") onTicket?.();
  };
  const claseAccion = "flex h-12 w-12 flex-shrink-0 items-center justify-center self-center rounded-full text-white";

  return (
    <motion.nav layoutScroll aria-label="Barra inferior" className={`glass glass--cromo glass--sobre-contenido go-barra md:hidden ${escribiendo ? "!hidden" : ""}`}>
      {antes.map(seccion)}

      {accion &&
        (accion.to ? (
          <Link to={accion.to} onClick={alAccionar} aria-label={accion.label} className={claseAccion} style={{ background: "var(--go-orange)" }}>
            <Icono d="M12 4v16m8-8H4" className="h-6 w-6" />
          </Link>
        ) : (
          <button type="button" onClick={alAccionar} aria-label={accion.label} className={claseAccion} style={{ background: "var(--go-orange)" }}>
            <Icono d="M12 4v16m8-8H4" className="h-6 w-6" />
          </button>
        ))}

      {despues.map(seccion)}

      <button
        type="button"
        onClick={onMenu}
        aria-expanded={menuAbierto}
        aria-label={menuAbierto ? "Cerrar menú" : "Abrir menú"}
        className="go-barra-item"
      >
        <Icono d={menuAbierto ? "M6 6l12 12M18 6L6 18" : "M4 6h16M4 12h16M4 18h16"} />
        <span>Menú</span>
      </button>
    </motion.nav>
  );
}

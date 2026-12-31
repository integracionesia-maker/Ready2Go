import { motion } from "motion/react";
import { springSnappy } from "./motion";

/**
 * Fondo de la sección activa de un menú; se desliza hasta la siguiente. `grupo`
 * distingue cada menú; el elemento fijo que lo contenga debe llevar `layoutScroll`.
 */
export default function MarcaDeMenu({ grupo }) {
  return <motion.span layoutId={grupo} aria-hidden="true" className="go-menu-marca" style={{ borderRadius: "inherit" }} transition={springSnappy} />;
}

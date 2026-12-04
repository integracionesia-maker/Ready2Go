import { forwardRef } from "react";

/**
 * Superficie de cristal genérica — receta única de DESIGN_SYSTEM.md (.glass en
 * glass.css). Panel de la página (`.glass--liso`): translúcido y sin desenfoque,
 * deja ver el punteado del fondo. El prop `veiled` se mantiene por compatibilidad
 * con usos legacy que aún requieren capa separada (LoginPage, modales viejos).
 *
 * No usar en filas de tabla, listas largas ni contenedores con scroll.
 */
const GlassPanel = forwardRef(function GlassPanel(
  { as: Component = "div", refract = false, veiled = false, className = "", veilClassName = "", children, ...rest },
  ref,
) {
  return (
    <Component ref={ref} className={`glass glass--liso ${refract ? "glass--refract" : ""} ${className}`.trim()} {...rest}>
      {veiled ? <div className={`veil h-full w-full ${veilClassName}`.trim()}>{children}</div> : children}
    </Component>
  );
});

export default GlassPanel;

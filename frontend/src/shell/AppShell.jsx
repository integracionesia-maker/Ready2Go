import { Outlet } from "react-router-dom";
import GlassFilterDefs from "@/design/GlassFilterDefs";

/**
 * Chrome genérico del shell (B-I04).
 * ModuleTabs vive en el header; en celular el cambio de módulo está en la barra
 * inferior que monta cada layout (shell/barra/BarraMovil.jsx).
 * GlassFilterDefs se monta una sola vez aquí.
 */
export default function AppShell() {
  return (
    <>
      <GlassFilterDefs />
      <Outlet />
    </>
  );
}

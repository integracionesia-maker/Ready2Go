import { useMemo } from "react";
import GlassNav from "@/design/GlassNav";
import { MODULE_NAV_ITEMS, accesoAModulos, rutaDeEquipos } from "./navItems";
import { useAuth } from "@/context/AuthContext";

/**
 * Switch Presupuestos / Equipos.
 * Solo muestra los tabs de los módulos a los que el usuario tiene acceso; si
 * solo tiene uno, el switch no se renderiza.
 *
 * Para marketing_basico, el tab de Equipos apunta a /equipos/nuevo
 * (no tienen dashboard de Equipos, solo pueden solicitar préstamos).
 */
export default function ModuleTabs() {
  const { user } = useAuth();
  const permisos = user?.permisos || {};

  const items = useMemo(() => {
    const acceso = accesoAModulos(permisos);
    const equipos = rutaDeEquipos(permisos);
    return MODULE_NAV_ITEMS.filter((item) => acceso[item.moduleKey]).map((item) =>
      item.moduleKey === "equipos" ? { ...item, to: equipos } : item
    );
  }, [permisos]);

  // Con acceso a un solo módulo, no hay nada que conmutar.
  if (items.length < 2) return null;

  return <GlassNav items={items} ariaLabel="Navegacion principal" transparent />;
}

import { motion } from "motion/react";
import { MarcaDeMenu } from "@/design";
import { NavLink, Link } from "react-router-dom";
import { usePermisos } from "../permisos/usePermisos";
import { useAuth } from "@/context/AuthContext";
import RequierePermiso from "../permisos/RequierePermiso";
import { equiposVisibles } from "../navegacion";

const PROFILE_ITEM = {
  to: "/perfil",
  label: "Mi Perfil",
  icon: "M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z",
};

/**
 * Sidebar de Equipos — estructuralmente idéntico al Sidebar de Presupuestos
 * (mismas dimensiones, mismo drawer móvil, mismo toggle de colapso).
 * Filtra por `usePermisos` en vez de `roles`: cada item lista su
 * (modulo, accion); "Aprobaciones" acepta un array de pares (OR).
 */
export default function EquiposSidebar({ collapsed, onToggle, mobileOpen, onCloseMobile, pendingCount = 0 }) {
  const { puede } = usePermisos();
  const { user } = useAuth();

  const labelClass = collapsed ? "md:hidden" : "";

  const visibleItems = equiposVisibles(user, puede);

  return (
    <>
      {/* ── Backdrop móvil ────────────────────────────────────────────── */}
      {mobileOpen && (
        <div
          className="fixed inset-0 !m-0 z-30 md:hidden"
          style={{ background: "var(--go-overlay)" }}
          onClick={onCloseMobile}
        />
      )}

      {/* `layoutScroll` en el fijo: sin él la marca del menú salta si la página está desplazada. */}
      <motion.aside
        layoutScroll
        className={`glass glass--cromo glass--cajon fixed left-2 sm:left-3 bottom-[calc(5rem+env(safe-area-inset-bottom))] md:bottom-3 top-[72px] sm:top-20 z-40 flex w-60 flex-col transition-all duration-300 ${
          mobileOpen ? "translate-x-0" : "-translate-x-[calc(100%+0.5rem)]"
        } md:translate-x-0 ${collapsed ? "md:w-16" : "md:w-60"}`}
      >
        {/* ── Navigation ────────────────────────────────────────────────── */}
        <motion.nav layoutScroll aria-label="Navegación de Equipos" className="go-nav-lateral flex-1 space-y-1 overflow-y-auto px-2.5 py-4">
          {visibleItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              title={item.label}
              onClick={onCloseMobile}
            >
              {({ isActive }) => (
                <>
                  {isActive && <MarcaDeMenu grupo="menu-equipos" />}
                  <svg
                    className="h-5 w-5 flex-shrink-0"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={1.7}
                    viewBox="0 0 24 24"
                  >
                    <path strokeLinecap="round" strokeLinejoin="round" d={item.icon} />
                  </svg>
                  <span className={`${labelClass} truncate flex-1`}>{item.label}</span>
                  {item.badgeKey === "pendingCount" && pendingCount > 0 && (
                    collapsed ? (
                      <span
                        className="absolute right-1.5 top-1.5 h-2.5 w-2.5 rounded-full"
                        style={{ background: "var(--go-orange)" }}
                        aria-label={`${pendingCount} pendientes`}
                      />
                    ) : (
                      <span
                        className="flex h-5 min-w-[1.25rem] flex-shrink-0 items-center justify-center rounded-full px-1 font-display text-[10px] font-bold text-white"
                        style={{ background: "var(--go-orange)" }}
                      >
                        {pendingCount}
                      </span>
                    )
                  )}
                </>
              )}
            </NavLink>
          ))}

          <NavLink
            to={PROFILE_ITEM.to}
            title={PROFILE_ITEM.label}
            onClick={onCloseMobile}
            className="md:!hidden"
          >
            {({ isActive }) => (
              <>
                {isActive && <MarcaDeMenu grupo="menu-equipos" />}
                <svg
                  className="h-5 w-5 flex-shrink-0"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={1.7}
                  viewBox="0 0 24 24"
                >
                  <path strokeLinecap="round" strokeLinejoin="round" d={PROFILE_ITEM.icon} />
                </svg>
                <span className="truncate">{PROFILE_ITEM.label}</span>
              </>
            )}
          </NavLink>
        </motion.nav>

        {/* ── Nuevo préstamo ────────────────────────────────────────────── */}
        <div className="px-2.5 pb-3">
          <RequierePermiso modulo="equipos_prestamos" accion="solicitar">
            <Link
              to="/equipos/nuevo"
              title="Nuevo préstamo"
              className={`btn-go w-full ${collapsed ? "justify-center px-0" : "justify-center px-0 md:justify-start md:px-5"}`}
              onClick={onCloseMobile}
            >
              <svg className="h-4 w-4 flex-shrink-0" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
              </svg>
              <span className={labelClass}>Nuevo préstamo</span>
            </Link>
          </RequierePermiso>
        </div>

        {/* ── Collapse toggle (solo escritorio) ──────────────────────────── */}
        <button
          onClick={onToggle}
          title={collapsed ? "Expandir menú" : "Minimizar menú"}
          className="relative z-10 hidden items-center justify-center border-t py-3 transition-colors hover:bg-[var(--go-hover-bg)] md:flex"
          style={{ borderColor: "var(--go-border)", color: "var(--go-text-secondary)" }}
        >
          <svg
            className={`h-4 w-4 transition-transform duration-300 ${collapsed ? "rotate-180" : ""}`}
            fill="none"
            stroke="currentColor"
            strokeWidth={2}
            viewBox="0 0 24 24"
          >
            <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
          </svg>
        </button>
      </motion.aside>
    </>
  );
}

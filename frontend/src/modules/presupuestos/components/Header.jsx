import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import ProfilePopover from "./ProfilePopover";
import ThemeToggle from "./ThemeToggle";
import BrandLogo from "./BrandLogo";
import ModuleTabs from "../../../shell/ModuleTabs";

/** Barra superior fija global (R1): logo + Grupo Ortiz, switch de módulo,
 * botón de tema y popover de perfil.
 * Compartida entre módulos (Presupuestos/Equipos) — cada Layout pasa su
 * propio `subtitle`. En celular no lleva hamburguesa: el menú se abre desde la
 * barra inferior; `onToggleMobileMenu` solo cierra el cajón al abrir el perfil.
 *
 * Estilo NeoFilms (2026-12-03): cristal translúcido sin degradados ni
 * resplandor. Al desplazar aparece la franja que desvanece el contenido que
 * pasa por debajo. */
export default function Header({ onToggleMobileMenu, mobileMenuOpen = false, subtitle = "GOCreate" }) {
  // Logo consciente del módulo: lleva al inicio del módulo donde estás, no
  // siempre a Presupuestos. Rutas del sistema (/perfil, /auditoria, ...) caen
  // al inicio de Presupuestos, que es el default de la app.
  const { pathname } = useLocation();
  const inicioModulo = pathname.startsWith("/equipos") ? "/equipos" : "/";
  const [desplazado, setDesplazado] = useState(false);

  useEffect(() => {
    const revisar = () => setDesplazado(window.scrollY > 4);
    revisar();
    window.addEventListener("scroll", revisar, { passive: true });
    return () => window.removeEventListener("scroll", revisar);
  }, []);

  return (
    <>
    <div aria-hidden="true" className={`go-franja ${desplazado ? "es-visible" : ""}`} />
    <header className="glass glass--cromo fixed left-2 right-2 top-2 sm:left-3 sm:right-3 sm:top-3 z-40 flex h-14 items-center justify-between px-3 sm:px-5">
      <div className="flex min-w-0 items-center gap-3">
        {/* Logo + marca navegan al inicio del módulo actual (inicioModulo). En
            celular el menú se abre desde la barra inferior. */}
        <Link
          to={inicioModulo}
          className="flex items-center gap-3 rounded-go transition-opacity hover:opacity-80"
          title="Ir al inicio"
          aria-label="Ir al inicio del módulo"
        >
          <BrandLogo variant="isotipo" className="h-8 w-auto flex-shrink-0" />
          {/* Entre sm y md el switch Presupuestos/Equipos ocupa el centro: el
               texto se acorta y el subtítulo se oculta para no chocar. */}
          <div className="min-w-0 max-w-[180px] sm:max-w-[100px] md:max-w-[180px] lg:max-w-none">
            <h1 className="truncate font-display text-sm font-bold uppercase tracking-[0.08em]" style={{ color: "var(--go-text-primary)" }}>
              Grupo Ortiz
            </h1>
            <p className="truncate font-body text-[10px] tracking-wide sm:hidden md:block" style={{ color: "var(--go-text-secondary)" }}>
              {subtitle}
            </p>
          </div>
        </Link>
      </div>

      {/* ── Module switch (center, desktop) ─────────────────────────── */}
      <div className="hidden sm:block">
        <ModuleTabs />
      </div>

      <div className="flex items-center gap-2">
        <ThemeToggle />
        <ProfilePopover onBeforeToggle={() => { if (mobileMenuOpen) onToggleMobileMenu(); }} />
      </div>
    </header>
    </>
  );
}

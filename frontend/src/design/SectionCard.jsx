import { Link } from "react-router-dom";

/**
 * Tarjeta de acceso rápido — compartida entre las portadas de Presupuestos y
 * Equipos. Si `to` viene, navega con `Link`; si no, actúa como botón
 * (`onClick`). Plana a propósito: una portada con varias tarjetas de cristal
 * rebasa el tope de superficies de `DESIGN_SYSTEM.md`.
 */
export default function SectionCard({ to, onClick, title, description, icon }) {
  const Tag = to ? Link : "button";
  return (
    <Tag
      {...(to ? { to } : { type: "button", onClick })}
      className="go-card group flex h-full min-h-[64px] w-full min-w-0 items-center gap-4 !p-4 text-left transition-colors hover:!border-[var(--go-orange)]"
      style={{ textDecoration: "none" }}
    >
      <span
        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-go-lg transition-colors group-hover:!bg-[var(--go-orange-tint)]"
        style={{ background: "var(--go-surface-sunken)" }}
      >
        <svg
          aria-hidden="true"
          className="h-5 w-5 transition-colors group-hover:!text-[var(--go-orange)]"
          style={{ color: "var(--go-text-secondary)" }}
          fill="none"
          stroke="currentColor"
          strokeWidth={1.5}
          viewBox="0 0 24 24"
        >
          <path strokeLinecap="round" strokeLinejoin="round" d={icon} />
        </svg>
      </span>
      <span className="min-w-0">
        <span
          className="block font-display text-sm font-bold uppercase tracking-[0.06em]"
          style={{ color: "var(--go-text-primary)" }}
        >
          {title}
        </span>
        <span className="mt-0.5 block font-body text-xs" style={{ color: "var(--go-text-secondary)" }}>
          {description}
        </span>
      </span>
    </Tag>
  );
}

import Ilustracion from "./Ilustracion";

/**
 * Estado vacío: ilustración propia + texto centrado. `ilustracion` elige el
 * dibujo (vacio, busqueda, acceso, equipo, listo); `icon` lo sustituye.
 * Sin dependencia de BrandLogo (vive en modules/presupuestos): src/design/ no
 * importa de un módulo específico.
 */
export default function EmptyState({ title = "Nada por aquí todavía", message, action, icon, ilustracion }) {
  return (
    <div className="flex flex-col items-center justify-center gap-4 py-16 text-center">
      {icon ? <div className="opacity-40 grayscale">{icon}</div> : <Ilustracion nombre={ilustracion} />}
      <div className="flex flex-col items-center gap-1">
        <p className="font-display text-sm font-bold uppercase tracking-[0.06em]" style={{ color: "var(--go-text-primary)" }}>
          {title}
        </p>
        {message && (
          <p className="max-w-sm font-body text-sm" style={{ color: "var(--go-text-secondary)" }}>
            {message}
          </p>
        )}
      </div>
      {action}
    </div>
  );
}

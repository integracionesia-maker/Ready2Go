const TONOS = {
  exito: { color: "var(--go-success)", trazo: "M7.5 12.5l3 3 6-6.5" },
  aviso: { color: "var(--go-warning)", trazo: "M8.5 8.5l7 7M15.5 8.5l-7 7" },
  error: { color: "var(--go-error)", trazo: "M8.5 8.5l7 7M15.5 8.5l-7 7" },
};

/** Palomita (o cruz) que se dibuja sola: la confirmación de que algo quedó hecho. */
export default function Palomita({ tono = "exito", className = "h-5 w-5" }) {
  const { color, trazo } = TONOS[tono] || TONOS.exito;
  return (
    <svg
      className={`go-palomita flex-shrink-0 ${className}`}
      viewBox="0 0 24 24"
      fill="none"
      stroke={color}
      strokeWidth={2.2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="10" pathLength="1" />
      <path d={trazo} pathLength="1" />
    </svg>
  );
}

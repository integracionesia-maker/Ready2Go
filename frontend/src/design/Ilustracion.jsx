// Dibujos propios para las pantallas vacías: línea en gris y un solo acento naranja.
// Cada trazo lleva `pathLength="1"` para que se pueda dibujar solo (ver index.css).
const DIBUJOS = {
  vacio: {
    linea: ["M30 42h60v32H30z", "M30 42 20 30h30l10 12", "M90 42l10-12H70L60 42", "M60 42v32"],
    acento: ["M60 12v12M54 18h12", "M38 14l5 5", "M82 14l-5 5"],
  },
  busqueda: {
    linea: ["M32 14h34l14 14v48H32z", "M66 14v14h14", "M42 32h16", "M42 42h28", "M42 52h14"],
    acento: ["M74 46a13 13 0 1 0 .1 0z", "M83 69l11 11"],
  },
  acceso: {
    linea: ["M36 42h48v34H36z", "M45 42V30a15 15 0 0 1 30 0v12"],
    acento: ["M60 53a5 5 0 1 0 .1 0z", "M60 63v6"],
  },
  equipo: {
    linea: ["M24 30h72v46H24z", "M44 30l5-10h22l5 10", "M32 39h10"],
    acento: ["M60 39a14 14 0 1 0 .1 0z", "M55 53a5 5 0 0 1 5-5"],
  },
  listo: {
    linea: ["M60 16a29 29 0 1 0 .1 0z", "M28 82h64"],
    acento: ["M47 46l9 9 18-19", "M96 20v10M91 25h10", "M22 30l5 5"],
  },
};

export default function Ilustracion({ nombre = "vacio", className = "h-20 w-auto" }) {
  const { linea, acento } = DIBUJOS[nombre] || DIBUJOS.vacio;
  return (
    <svg
      className={`go-ilustracion ${className}`}
      viewBox="0 0 120 90"
      fill="none"
      strokeWidth={2.2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <g stroke="var(--go-text-muted)">
        {linea.map((d) => (
          <path key={d} d={d} pathLength="1" />
        ))}
      </g>
      <g stroke="var(--go-orange)">
        {acento.map((d) => (
          <path key={d} d={d} pathLength="1" />
        ))}
      </g>
    </svg>
  );
}

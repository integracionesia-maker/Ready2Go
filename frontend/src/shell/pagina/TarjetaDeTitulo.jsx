/**
 * Tarjeta de título (estilo NeoFilms): sobretítulo, título con sus etiquetas,
 * descripción y datos a la izquierda; acciones y el ícono de la sección a la
 * derecha. Siempre del mismo alto mínimo.
 */
export default function TarjetaDeTitulo({ titulo, sobretitulo, subtitulo, etiquetas, datos, acciones, icono }) {
  return (
    <header className="go-titulo" data-testid="titulo-de-pagina">
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-4 md:flex-row md:items-center md:gap-5">
        <div className="flex min-w-0 flex-1 flex-col justify-center gap-1">
          {sobretitulo && <p className="go-eyebrow">{sobretitulo}</p>}
          <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
            <h1 className="go-titulo-texto">{titulo}</h1>
            {etiquetas}
          </div>
          {subtitulo && (
            <p className="max-w-3xl font-body text-sm" style={{ color: "var(--go-text-secondary)" }}>
              {subtitulo}
            </p>
          )}
          {datos}
        </div>

        {acciones && (
          <div className="flex min-w-0 flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center md:max-w-[62%] md:justify-end [&>a]:justify-center [&>button]:justify-center">
            {acciones}
          </div>
        )}

        {icono && (
          <span aria-hidden="true" className="relative hidden h-16 w-16 shrink-0 lg:block">
            <span className="absolute inset-0 rotate-[7deg] rounded-[28%]" style={{ background: "rgba(251,103,11,0.25)" }} />
            <span
              className="absolute inset-0 flex -rotate-[6deg] items-center justify-center rounded-[28%] text-white"
              style={{ background: "var(--go-orange)", boxShadow: "0 20px 34px -18px rgba(251,103,11,0.9)" }}
            >
              <svg className="h-8 w-8" fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d={icono} />
              </svg>
            </span>
          </span>
        )}
      </div>
    </header>
  );
}

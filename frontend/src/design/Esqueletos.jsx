/**
 * Esqueletos: la forma de cada pantalla, en gris, mientras llegan sus datos.
 * `EsqueletoDePantalla` arma el de una pantalla completa; las piezas sirven
 * para un bloque suelto. No se ven si la carga dura menos de 150 ms.
 */
import SkeletonShimmer from "./SkeletonShimmer";

const veces = (n) => Array.from({ length: n }, (_, i) => i);

export function Esqueleto({ texto = "Cargando...", barra = false, className = "", children }) {
  return (
    <div className={`go-esqueleto space-y-5 ${className}`.trim()} role="status" aria-busy="true">
      <span className="sr-only">{texto}</span>
      {barra && (
        <div className="fixed left-0 right-0 top-0 z-[60] h-[3px] overflow-hidden" aria-hidden="true">
          <div
            className="go-progress-fill h-full w-2/5"
            style={{ background: "linear-gradient(90deg, transparent, var(--go-orange), transparent)" }}
          />
        </div>
      )}
      {children}
    </div>
  );
}

export function EsqueletoLineas({ n = 3, texto = "Cargando..." }) {
  return (
    <Esqueleto texto={texto} className="!space-y-3 py-2">
      {veces(n).map((i) => (
        <SkeletonShimmer key={i} className={`h-4 ${i % 3 === 2 ? "w-1/2" : i % 3 === 1 ? "w-5/6" : "w-full"}`} />
      ))}
    </Esqueleto>
  );
}

export function EsqueletoCifras({ n = 4, columnas = "sm:grid-cols-2 lg:grid-cols-4" }) {
  return (
    <div className={`grid gap-4 ${columnas}`} aria-hidden="true">
      {veces(n).map((i) => (
        <div key={i} className="go-card flex flex-col gap-3">
          <SkeletonShimmer className="h-3 w-24" />
          <SkeletonShimmer className="h-7 w-36" />
          <SkeletonShimmer className="h-3 w-20" />
        </div>
      ))}
    </div>
  );
}

export function EsqueletoFilas({ n = 3 }) {
  return (
    <div className="space-y-3" aria-hidden="true">
      {veces(n).map((i) => (
        <div key={i} className="go-card flex items-center gap-4 !p-4">
          <SkeletonShimmer className="h-11 w-11 shrink-0" rounded="rounded-go-lg" />
          <div className="min-w-0 flex-1 space-y-2">
            <SkeletonShimmer className="h-4 w-1/3" />
            <SkeletonShimmer className="h-3 w-2/3" />
          </div>
          <SkeletonShimmer className="hidden h-8 w-20 sm:block" />
        </div>
      ))}
    </div>
  );
}

export function EsqueletoTarjetas({ n = 8, foto = false, columnas = "sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4" }) {
  return (
    <div className={`grid grid-cols-1 gap-4 ${columnas}`} aria-hidden="true">
      {veces(n).map((i) => (
        <div key={i} className="go-card flex flex-col gap-3 !p-4">
          {foto && <SkeletonShimmer className="h-32 w-full" />}
          <div className="flex items-center gap-3">
            {!foto && <SkeletonShimmer className="h-10 w-10 shrink-0" rounded="rounded-full" />}
            <div className="min-w-0 flex-1 space-y-2">
              <SkeletonShimmer className="h-4 w-3/4" />
              <SkeletonShimmer className="h-3 w-1/2" />
            </div>
          </div>
          <SkeletonShimmer className="h-2 w-full" rounded="rounded-full" />
        </div>
      ))}
    </div>
  );
}

export function EsqueletoTabla({ filas = 6, columnas = 5 }) {
  const rejilla = { display: "grid", gridTemplateColumns: `repeat(${columnas}, minmax(0, 1fr))`, gap: "1rem" };
  return (
    <div className="overflow-hidden rounded-go border" style={{ borderColor: "var(--go-border)" }} aria-hidden="true">
      <div className="px-4 py-4" style={{ ...rejilla, borderBottom: "1px solid var(--go-border)" }}>
        {veces(columnas).map((c) => (
          <SkeletonShimmer key={c} className="h-3 w-2/3" />
        ))}
      </div>
      {veces(filas).map((f) => (
        <div key={f} className="px-4 py-4" style={{ ...rejilla, borderTop: f ? "1px solid var(--go-border)" : "none" }}>
          {veces(columnas).map((c) => (
            <SkeletonShimmer key={c} className={`h-4 ${(f + c) % 3 === 0 ? "w-1/2" : "w-4/5"}`} />
          ))}
        </div>
      ))}
    </div>
  );
}

const ALTURAS = [45, 70, 55, 85, 40, 65, 95, 60, 75, 50, 80, 35];

export function EsqueletoGrafica() {
  return (
    <div className="go-card flex flex-col gap-4" aria-hidden="true">
      <SkeletonShimmer className="h-4 w-40" />
      <div className="flex h-48 items-end gap-2">
        {ALTURAS.map((alto, i) => (
          <div key={i} className="flex-1" style={{ height: `${alto}%` }}>
            <SkeletonShimmer className="h-full w-full" />
          </div>
        ))}
      </div>
    </div>
  );
}

function Campos({ n = 4 }) {
  return (
    <div className="go-card grid gap-4 sm:grid-cols-2" aria-hidden="true">
      {veces(n).map((i) => (
        <div key={i} className="space-y-2">
          <SkeletonShimmer className="h-3 w-24" />
          <SkeletonShimmer className="h-10 w-full" />
        </div>
      ))}
    </div>
  );
}

function Pestanas({ n = 4 }) {
  return (
    <div className="flex flex-wrap gap-2" aria-hidden="true">
      {veces(n).map((i) => (
        <SkeletonShimmer key={i} className="h-9 w-28" />
      ))}
    </div>
  );
}

function Interruptor() {
  return (
    <div className="go-segmentos grid grid-cols-2 gap-1 lg:grid-cols-4" aria-hidden="true">
      {veces(4).map((i) => (
        <div key={i} className="space-y-2 px-3.5 py-2.5">
          <SkeletonShimmer className="h-3 w-20" />
          <SkeletonShimmer className="h-6 w-32 max-w-full" />
        </div>
      ))}
    </div>
  );
}

function Filtros() {
  return (
    <div className="go-card flex flex-wrap gap-2 !p-3" aria-hidden="true">
      {veces(4).map((i) => (
        <SkeletonShimmer key={i} className="h-10 min-w-[140px] flex-1" />
      ))}
    </div>
  );
}

const PANTALLAS = {
  inicio: () => (
    <>
      <EsqueletoFilas n={2} />
      <EsqueletoTarjetas n={3} columnas="sm:grid-cols-2 lg:grid-cols-3" />
    </>
  ),
  dashboard: () => (
    <>
      <EsqueletoCifras n={2} columnas="sm:grid-cols-2" />
      <EsqueletoCifras />
      <div className="grid gap-4 lg:grid-cols-2">
        <EsqueletoGrafica />
        <EsqueletoGrafica />
      </div>
    </>
  ),
  dashboardEquipos: () => (
    <>
      <EsqueletoCifras n={5} columnas="grid-cols-2 lg:grid-cols-5" />
      <div className="grid gap-6 lg:grid-cols-2">
        <EsqueletoGrafica />
        <EsqueletoGrafica />
      </div>
    </>
  ),
  gastos: () => (
    <>
      <Interruptor />
      <Filtros />
      <EsqueletoTabla />
    </>
  ),
  creadores: () => <EsqueletoTarjetas n={6} columnas="sm:grid-cols-2 lg:grid-cols-3" />,
  administracion: () => (
    <>
      <Pestanas />
      <EsqueletoTabla />
    </>
  ),
  tabla: () => <EsqueletoTabla />,
  inventario: () => (
    <>
      <Filtros />
      <EsqueletoTarjetas foto />
    </>
  ),
  lista: () => <EsqueletoFilas n={4} />,
  ficha: () => (
    <>
      <SkeletonShimmer className="h-9 w-64" />
      <div className="grid gap-4 lg:grid-cols-2">
        <Campos />
        <EsqueletoFilas />
      </div>
    </>
  ),
  asistente: () => (
    <>
      <Pestanas />
      <Campos n={6} />
    </>
  ),
};

export default function EsqueletoDePantalla({ tipo = "tabla", texto }) {
  const Forma = PANTALLAS[tipo] || PANTALLAS.tabla;
  return (
    <Esqueleto texto={texto} barra>
      <Forma />
    </Esqueleto>
  );
}

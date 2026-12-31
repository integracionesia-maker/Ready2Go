import { useEffect, useState } from "react";
import { RowActions, ICONS, SortableHeaderCell, useSortable, formatMXN } from "@/design";
import { PRIORITY_BADGE_CLASS, PRIORITY_LABELS } from "../../utils/priority";
import { diaLocal } from "../../utils/listas";
import { ESTADOS, TIPOS, cuentaEnTotal, ordenDeFecha, usaEstado, usaPrioridad } from "../../utils/gastos";

const PAGE_SIZES = [10, 25, 50, 100];

const ESTILO_TIPO = {
  ticket: { background: "rgba(167,139,250,0.14)", color: "#8B6FE8" },
  general: { background: "rgba(251,103,11,0.12)", color: "var(--go-orange)" },
  operativo: { background: "rgba(0,163,182,0.12)", color: "#00A3B6" },
};

const CLASE_ESTADO = {
  aprobado: "go-badge-success",
  registrado: "go-badge-success",
  pendiente: "go-badge-warning",
  rechazado: "go-badge-error",
};

const CONCEPTO = { todo: "Marca / Rubro", tickets: "Marca", generales: "Marca", operativos: "Rubro" };
const DETALLE = { todo: "Creador / Descripción", tickets: "Creador", generales: "Descripción", operativos: "Descripción" };

const ORDENABLES = [
  { key: "tipo", type: "string" },
  { key: "fecha", type: "string", getValue: ordenDeFecha },
  { key: "concepto", type: "string" },
  { key: "detalle", type: "string", getValue: (f) => f.creador || f.descripcion },
  { key: "monto", type: "number" },
];

function formatFecha(f) {
  if (!diaLocal(f.fecha)) return "—";
  const dia = { year: "numeric", month: "short", day: "numeric" };
  // Un operativo es solo día: sin la hora, `new Date` lo leería como UTC y mostraría la víspera.
  if (f.tipo === "operativo") return new Date(`${f.fecha}T00:00:00`).toLocaleDateString("es-MX", dia);
  return new Date(f.fecha).toLocaleDateString("es-MX", { ...dia, hour: "2-digit", minute: "2-digit" });
}

/**
 * Tabla ordenable y paginada de la pantalla «Gastos». `reinicio` cambia cuando cambian los
 * filtros, para volver a la primera página. `acciones(fila)` decide los botones de cada fila.
 */
export default function TablaDeGastos({ filas, pestana, reinicio, acciones }) {
  const { sortedItems, sortKey, sortDir, cycleSort } = useSortable(filas, ORDENABLES);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  useEffect(() => setPage(1), [reinicio, sortKey, sortDir]);

  const totalPages = Math.max(1, Math.ceil(sortedItems.length / pageSize));
  const actual = Math.min(page, totalPages);
  const visibles = sortedItems.slice((actual - 1) * pageSize, actual * pageSize);
  const desde = (actual - 1) * pageSize + 1;
  const hasta = Math.min(actual * pageSize, sortedItems.length);

  const verTipo = pestana === "todo";
  const verEstado = usaEstado(pestana);
  const cabecera = (key, label, align) => (
    <SortableHeaderCell label={label} columnKey={key} activeKey={sortKey} dir={sortDir} onSort={cycleSort} align={align} />
  );

  return (
    <div className="min-w-0">
      <div className="go-table-scroll-wrapper">
        <div className="overflow-x-auto rounded-go-lg border go-table-scroll" style={{ borderColor: "var(--go-border)" }}>
          <table className="go-table">
            <thead>
              <tr>
                {verTipo && cabecera("tipo", "Tipo")}
                {cabecera("fecha", "Fecha")}
                {cabecera("concepto", CONCEPTO[pestana])}
                {cabecera("detalle", DETALLE[pestana])}
                {cabecera("monto", "Monto", "right")}
                {verEstado && <th className="text-center">Estado</th>}
                <th className="text-center">Acciones</th>
              </tr>
            </thead>
            <tbody>
              {visibles.map((f) => (
                <tr key={f.key}>
                  {verTipo && (
                    <td>
                      <span className="go-badge whitespace-nowrap" style={ESTILO_TIPO[f.tipo]}>{TIPOS[f.tipo]}</span>
                    </td>
                  )}
                  <td style={{ color: "var(--go-text-secondary)" }}>{formatFecha(f)}</td>
                  <td>
                    <div className="flex items-center gap-2">
                      <span className="font-display text-sm font-semibold" style={{ color: "var(--go-text-primary)" }}>
                        {f.concepto}
                      </span>
                      {usaPrioridad(pestana) && f.prioridad && (
                        <span className={`go-badge ${PRIORITY_BADGE_CLASS[f.prioridad] || "go-badge-warning"}`}>
                          {PRIORITY_LABELS[f.prioridad] || f.prioridad}
                        </span>
                      )}
                    </div>
                  </td>
                  <td style={{ color: "var(--go-text-primary)" }}>
                    {f.creador || f.descripcion || "—"}
                    {f.creador && f.descripcion && (
                      <span className="block font-body text-xs" style={{ color: "var(--go-text-secondary)" }}>
                        {f.descripcion}
                      </span>
                    )}
                  </td>
                  <td
                    className="num text-right font-semibold"
                    style={{ color: cuentaEnTotal(f) ? "var(--go-warning)" : "var(--go-text-muted)" }}
                  >
                    {formatMXN(f.monto)}
                  </td>
                  {verEstado && (
                    <td className="text-center">
                      <span
                        className={`go-badge ${CLASE_ESTADO[f.estado] || "go-badge-warning"}`}
                        title={f.estado === "rechazado" && f.raw.rejection_reason ? `Motivo: ${f.raw.rejection_reason}` : undefined}
                      >
                        {ESTADOS[f.estado] || f.estado}
                      </span>
                    </td>
                  )}
                  <td className="text-center">
                    <RowActions actions={acciones(f).map((a) => ({ ...a, icon: ICONS[a.key] }))} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3" style={{ borderTop: "1px solid var(--go-border)" }}>
            <span className="font-body text-xs" style={{ color: "var(--go-text-secondary)" }}>
              Mostrando {desde}–{hasta} de {sortedItems.length}
            </span>
            <div className="flex flex-wrap items-center gap-3">
              <label className="hidden font-body text-xs sm:inline" style={{ color: "var(--go-text-secondary)" }}>
                Filas por página
              </label>
              <select
                value={pageSize}
                onChange={(e) => {
                  setPageSize(Number(e.target.value));
                  setPage(1);
                }}
                className="go-select w-auto py-1.5 text-xs"
                aria-label="Filas por página"
              >
                {PAGE_SIZES.map((n) => (
                  <option key={n} value={n}>{n}</option>
                ))}
              </select>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPage(actual - 1)}
                  disabled={actual === 1}
                  className="btn-go-ghost px-2.5 py-1.5 disabled:pointer-events-none disabled:opacity-40"
                  title="Página anterior"
                >
                  ‹
                </button>
                <span className="font-body text-xs tabular-nums" style={{ color: "var(--go-text-secondary)" }}>
                  Página {actual} de {totalPages}
                </span>
                <button
                  type="button"
                  onClick={() => setPage(actual + 1)}
                  disabled={actual === totalPages}
                  className="btn-go-ghost px-2.5 py-1.5 disabled:pointer-events-none disabled:opacity-40"
                  title="Página siguiente"
                >
                  ›
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

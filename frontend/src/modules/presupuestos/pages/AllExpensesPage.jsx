import { useEffect, useMemo, useState } from "react";
import DateRangeFilter from "../components/DateRangeFilter";
import KpiCard from "../components/KpiCard";
import MediaViewerModal from "../components/MediaViewerModal";
import {
  fetchTickets,
  fetchGeneralExpenses,
  listOperationalExpenses,
  generalExpenseFileUrl,
  operationalExpenseFileUrl,
} from "@/api";
import { RowActions, ICONS, MediaViewer, usePageTitle, SortableHeaderCell, useSortable, formatMXN } from "@/design";
import { CabeceraDePagina } from "@/shell/pagina/MarcoDePagina";
import { armarCsv, descargarCsv, diaLocal, fechaHoraParaCsv, montoParaCsv, nombreDeArchivo } from "../utils/listas";
import { ESTADOS, TIPOS, cuentaEnTotal, filtrar, totales, unificar } from "../utils/todosLosGastos";

const SORTABLE_COLUMNS = [
  { key: "tipo", label: "Tipo", type: "string" },
  { key: "fecha", label: "Fecha", type: "date", getValue: (f) => (f.tipo === "operativo" ? `${f.fecha}T00:00:00` : f.fecha) },
  { key: "concepto", label: "Marca / Rubro", type: "string" },
  { key: "detalle", label: "Creador / Descripción", type: "string", getValue: (f) => f.creador || f.descripcion },
  { key: "monto", label: "Monto", type: "number", align: "right" },
];

const COLUMNAS_CSV = [
  { titulo: "Tipo", valor: (f) => TIPOS[f.tipo] },
  { titulo: "Fecha", valor: (f) => (f.tipo === "operativo" ? f.fecha : fechaHoraParaCsv(f.fecha)) },
  { titulo: "Marca / Rubro", valor: (f) => f.concepto },
  { titulo: "Creador", valor: (f) => f.creador },
  { titulo: "Descripción", valor: (f) => f.descripcion },
  { titulo: "Monto", valor: (f) => montoParaCsv(f.monto) },
  { titulo: "Estado", valor: (f) => ESTADOS[f.estado] || f.estado },
  { titulo: "Suma al total", valor: (f) => (cuentaEnTotal(f) ? "Sí" : "No") },
];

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

function formatFecha(fila) {
  if (!diaLocal(fila.fecha)) return "—";
  // Un operativo es solo día: sin la hora, `new Date` lo leería como UTC y mostraría la víspera.
  const soloDia = fila.tipo === "operativo";
  return new Date(soloDia ? `${fila.fecha}T00:00:00` : fila.fecha).toLocaleDateString("es-MX", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

function esteMes() {
  const hoy = new Date();
  return {
    start: new Date(hoy.getFullYear(), hoy.getMonth(), 1),
    end: new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate()),
  };
}

export default function AllExpensesPage() {
  usePageTitle("Todos los gastos");
  const [filas, setFilas] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [dateRange, setDateRange] = useState(esteMes);
  const [tipo, setTipo] = useState("");
  const [estado, setEstado] = useState("");
  const [texto, setTexto] = useState("");
  const [viewer, setViewer] = useState(null);

  useEffect(() => {
    let cancelled = false;
    // Las tres o ninguna: con una lista a medias el total saldría mal sin avisar.
    Promise.all([fetchTickets(), fetchGeneralExpenses(), listOperationalExpenses()])
      .then(([tickets, generales, operativos]) => {
        if (!cancelled) setFilas(unificar(tickets, generales, operativos));
      })
      .catch((e) => {
        if (!cancelled) setError(e.message);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const visibles = useMemo(
    () => filtrar(filas, { inicio: dateRange.start, fin: dateRange.end, tipo, estado, texto }),
    [filas, dateRange, tipo, estado, texto]
  );
  const suma = useMemo(() => totales(visibles), [visibles]);
  const { sortedItems, sortKey, sortDir, cycleSort } = useSortable(visibles, SORTABLE_COLUMNS);

  return (
    <div className="go-pagina">
      <CabeceraDePagina
        acciones={
          <button
            type="button"
            onClick={() =>
              descargarCsv(nombreDeArchivo("todos-los-gastos", dateRange.start, dateRange.end), armarCsv(COLUMNAS_CSV, sortedItems))
            }
            disabled={loading || sortedItems.length === 0}
            className="btn-go-ghost w-full disabled:pointer-events-none disabled:opacity-40 sm:w-auto"
            data-testid="descargar-todos"
          >
            <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
            </svg>
            Descargar lista
          </button>
        }
      />

      <DateRangeFilter
        startDate={dateRange.start}
        endDate={dateRange.end}
        onChange={(start, end) => setDateRange({ start, end })}
      />

      <div className="flex flex-wrap gap-4">
        <div className="min-w-0 flex-1 sm:min-w-[220px]">
          <label className="go-eyebrow mb-1.5 block" htmlFor="todos-buscar">Buscar</label>
          <input
            id="todos-buscar"
            type="text"
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            placeholder="Marca, rubro, creador o descripción..."
            className="go-input"
          />
        </div>
        <div className="min-w-0 sm:min-w-[170px]">
          <label className="go-eyebrow mb-1.5 block" htmlFor="todos-tipo">Tipo</label>
          <select id="todos-tipo" value={tipo} onChange={(e) => setTipo(e.target.value)} className="go-select">
            <option value="">Todos</option>
            <option value="ticket">Tickets</option>
            <option value="general">Generales</option>
            <option value="operativo">Operativos</option>
          </select>
        </div>
        <div className="min-w-0 sm:min-w-[170px]">
          <label className="go-eyebrow mb-1.5 block" htmlFor="todos-estado">Estado</label>
          <select id="todos-estado" value={estado} onChange={(e) => setEstado(e.target.value)} className="go-select">
            <option value="">Todos</option>
            <option value="cuenta">Solo lo que suma</option>
            <option value="pendiente">Pendientes</option>
            <option value="rechazado">Rechazados</option>
          </select>
        </div>
      </div>

      {error && (
        <div
          className="rounded-go border px-4 py-3 font-body text-sm"
          style={{ background: "rgba(229,62,62,0.08)", borderColor: "rgba(229,62,62,0.25)", color: "var(--go-error)" }}
        >
          {error}
        </div>
      )}

      {loading && (
        <div className="py-16 text-center font-body text-sm" style={{ color: "var(--go-text-secondary)" }}>
          Cargando gastos...
        </div>
      )}

      {!loading && !error && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <div data-testid="total-gastado">
            <KpiCard
              title="Total gastado"
              value={formatMXN(suma.total)}
              subtitle={
                suma.pendiente > 0
                  ? `Sin contar ${formatMXN(suma.pendiente)} en tickets pendientes`
                  : `${visibles.length} movimientos en la lista`
              }
            />
          </div>
          <KpiCard title="Tickets aprobados" value={formatMXN(suma.ticket)} accent="violet" />
          <KpiCard title="Gastos generales" value={formatMXN(suma.general)} />
          <KpiCard title="Gastos operativos" value={formatMXN(suma.operativo)} accent="turquoise" />
        </div>
      )}

      {!loading && !error && sortedItems.length === 0 && (
        <p className="py-16 text-center font-body text-sm" style={{ color: "var(--go-text-secondary)" }}>
          {filas.length === 0 ? "No hay gastos registrados." : "No hay gastos con estos filtros."}
        </p>
      )}

      {!loading && sortedItems.length > 0 && (
        <div className="min-w-0">
          <div className="go-table-scroll-wrapper">
            <div className="overflow-x-auto rounded-go-lg border go-table-scroll" style={{ borderColor: "var(--go-border)" }}>
              <table className="go-table">
                <thead>
                  <tr>
                    {SORTABLE_COLUMNS.map((col) => (
                      <SortableHeaderCell
                        key={col.key}
                        label={col.label}
                        columnKey={col.key}
                        activeKey={sortKey}
                        dir={sortDir}
                        onSort={cycleSort}
                        align={col.align}
                      />
                    ))}
                    <th className="text-center">Estado</th>
                    <th className="text-center">Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {sortedItems.map((f) => (
                    <tr key={f.key}>
                      <td>
                        <span className="go-badge whitespace-nowrap" style={ESTILO_TIPO[f.tipo]}>
                          {TIPOS[f.tipo]}
                        </span>
                      </td>
                      <td className="whitespace-nowrap" style={{ color: "var(--go-text-secondary)" }}>{formatFecha(f)}</td>
                      <td>
                        <span className="font-display text-sm font-semibold" style={{ color: "var(--go-text-primary)" }}>
                          {f.concepto}
                        </span>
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
                      <td className="text-center">
                        <span className={`go-badge ${CLASE_ESTADO[f.estado] || "go-badge-warning"}`}>
                          {ESTADOS[f.estado] || f.estado}
                        </span>
                      </td>
                      <td className="text-center">
                        <RowActions actions={[{ key: "ver", label: "Ver", icon: ICONS.ver, onClick: () => setViewer(f) }]} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {viewer?.tipo === "ticket" && <MediaViewerModal ticket={viewer.raw} onClose={() => setViewer(null)} />}

      {viewer && viewer.tipo !== "ticket" && (
        <MediaViewer
          url={viewer.tipo === "general" ? generalExpenseFileUrl(viewer.raw.id) : operationalExpenseFileUrl(viewer.raw.id)}
          fileName={viewer.raw.file_name}
          mimeType={viewer.raw.mime_type || ""}
          title={`Comprobante — ${viewer.descripcion}`}
          onClose={() => setViewer(null)}
        />
      )}
    </div>
  );
}

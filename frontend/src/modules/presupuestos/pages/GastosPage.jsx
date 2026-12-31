/**
 * Gastos: tickets, gastos generales y gastos operativos en una sola pantalla. Sustituye a
 * Transacciones, Gastos Generales y Todos los gastos.
 *
 * Quién ve qué (espejo del backend): los roles de Presupuestos ven los tres tipos; `creador` y
 * `marketing_basico` solo sus tickets, y ni siquiera se piden los otros dos.
 */
import { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import DeleteConfirmModal from "../components/DeleteConfirmModal";
import GeneralExpenseModal from "../components/GeneralExpenseModal";
import GeneralExpensesExportModal from "../components/GeneralExpensesExportModal";
import MediaViewerModal from "../components/MediaViewerModal";
import RubrosManagerModal from "../components/RubrosManagerModal";
import FiltrosDeGastos from "../components/gastos/FiltrosDeGastos";
import SelectorDeTipo from "../components/gastos/SelectorDeTipo";
import TablaDeGastos from "../components/gastos/TablaDeGastos";
import {
  fetchTickets,
  softDeleteTicket,
  hardDeleteTicket,
  fetchGeneralExpenses,
  softDeleteGeneralExpense,
  hardDeleteGeneralExpense,
  generalExpenseFileUrl,
  listOperationalExpenses,
  softDeleteOperationalExpense,
  operationalExpenseFileUrl,
  listRubros,
} from "@/api";
import { MediaViewer, usePageTitle, formatMXN } from "@/design";
import { useAuth } from "@/context/AuthContext";
import { CabeceraDePagina } from "@/shell/pagina/MarcoDePagina";
import { ADMIN_ROLES, PRESUPUESTOS_ROLES } from "../roles";
import { PRIORITY_LABELS } from "../utils/priority";
import { armarCsv, descargarCsv, fechaHoraParaCsv, montoParaCsv, nombreDeArchivo } from "../utils/listas";
import { ESTADOS, PESTANAS, TIPOS, cuentaEnTotal, unificar, vista } from "../utils/gastos";

const COLUMNAS_CSV = [
  { titulo: "Tipo", valor: (f) => TIPOS[f.tipo] },
  { titulo: "Fecha", valor: (f) => (f.tipo === "operativo" ? f.fecha : fechaHoraParaCsv(f.fecha)) },
  { titulo: "Marca / Rubro", valor: (f) => f.concepto },
  { titulo: "Prioridad", valor: (f) => PRIORITY_LABELS[f.prioridad] || "" },
  { titulo: "Creador", valor: (f) => f.creador },
  { titulo: "Descripción", valor: (f) => f.descripcion },
  { titulo: "Monto", valor: (f) => montoParaCsv(f.monto) },
  { titulo: "Estado", valor: (f) => ESTADOS[f.estado] || f.estado },
  { titulo: "Motivo de rechazo", valor: (f) => f.raw.rejection_reason },
  { titulo: "Suma al total", valor: (f) => (cuentaEnTotal(f) ? "Sí" : "No") },
];

const SIN_FILTROS = { texto: "", etiqueta: "", estado: "", prioridad: "" };
const TODAS_LAS_FECHAS = { start: null, end: null };

function esteMes() {
  const hoy = new Date();
  return {
    start: new Date(hoy.getFullYear(), hoy.getMonth(), 1),
    end: new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate()),
  };
}

function rangoLegible({ start, end }) {
  const dia = (d) => d.toLocaleDateString("es-MX", { day: "numeric", month: "short", year: "numeric" });
  if (start && end) return `${dia(start)} – ${dia(end)}`;
  if (start) return `desde ${dia(start)}`;
  if (end) return `hasta ${dia(end)}`;
  return "todas las fechas";
}

function IconoDescarga() {
  return (
    <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
    </svg>
  );
}

export default function GastosPage({ brands = [], onChange }) {
  usePageTitle("Gastos");
  const { user } = useAuth();
  const completo = PRESUPUESTOS_ROLES.includes(user?.role);
  const puedeBorrarTickets = ADMIN_ROLES.includes(user?.role);

  const [params, setParams] = useSearchParams();
  const pedida = PESTANAS.find((p) => p.id === params.get("ver"))?.id;
  const pestana = completo ? pedida || "todo" : "tickets";

  const [filas, setFilas] = useState([]);
  const [rubros, setRubros] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [version, setVersion] = useState(0);
  const recargar = useCallback(() => setVersion((n) => n + 1), []);

  // Quien solo ve sus tickets abre con todo su historial; para el corte, el resto abre en el mes.
  const inicial = completo ? esteMes : () => TODAS_LAS_FECHAS;
  const [dateRange, setDateRange] = useState(inicial);
  const [filtros, setFiltros] = useState(SIN_FILTROS);
  const poner = (campo) => (e) => setFiltros((previos) => ({ ...previos, [campo]: e.target.value }));

  const [creando, setCreando] = useState(false);
  const [exportando, setExportando] = useState(false);
  const [rubrosAbiertos, setRubrosAbiertos] = useState(false);
  const [viendo, setViendo] = useState(null);
  const [editando, setEditando] = useState(null);
  const [borrando, setBorrando] = useState(null);

  // `?nuevo=1` (acción «Nuevo gasto» de la portada) abre el formulario; el
  // parámetro se retira para que recargar no lo vuelva a abrir.
  useEffect(() => {
    if (params.get("nuevo") !== "1") return;
    if (completo) setCreando(true);
    const limpios = new URLSearchParams(params);
    limpios.delete("nuevo");
    setParams(limpios, { replace: true });
  }, [params, setParams, completo]);

  const cambiarPestana = (id) => {
    const nuevos = new URLSearchParams(params);
    nuevos.set("ver", id);
    setParams(nuevos, { replace: true });
  };

  useEffect(() => {
    let cancelled = false;
    // Las tres o ninguna: con una lista a medias los totales saldrían mal sin avisar.
    Promise.all([
      fetchTickets(),
      completo ? fetchGeneralExpenses() : [],
      completo ? listOperationalExpenses() : [],
    ])
      .then(([tickets, generales, operativos]) => {
        if (cancelled) return;
        setFilas(unificar(tickets, generales, operativos));
        setError(null);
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
  }, [completo, version]);

  const cargarRubros = useCallback(() => {
    if (!completo) return;
    listRubros(false)
      .then(setRubros)
      .catch(() => {}); // el filtro y el formulario quedan sin rubros si falla
  }, [completo]);

  useEffect(() => {
    cargarRubros();
  }, [cargarRubros]);

  const { resumen, lista, suma } = useMemo(
    () => vista(filas, pestana, { ...filtros, inicio: dateRange.start, fin: dateRange.end }),
    [filas, pestana, filtros, dateRange]
  );
  const reinicio = JSON.stringify([pestana, filtros, dateRange]);
  const titulo = completo ? PESTANAS.find((p) => p.id === pestana).titulo : "Mis tickets";

  const base = inicial();
  const hayFiltros =
    Object.values(filtros).some(Boolean) ||
    dateRange.start?.getTime() !== base.start?.getTime() ||
    dateRange.end?.getTime() !== base.end?.getTime();

  const descargar = () => {
    const archivo = !completo ? "mis-tickets" : pestana === "todo" ? "gastos-todos" : `gastos-${pestana}`;
    descargarCsv(nombreDeArchivo(archivo, dateRange.start, dateRange.end), armarCsv(COLUMNAS_CSV, lista));
  };

  const accionesDe = (fila) => {
    const esTicket = fila.tipo === "ticket";
    return [
      { key: "ver", label: "Ver", onClick: () => setViendo(fila) },
      !esTicket && { key: "editar", label: "Editar", onClick: () => setEditando(fila) },
      (!esTicket || puedeBorrarTickets) && {
        key: "eliminar",
        label: "Eliminar",
        variant: "danger",
        onClick: () => setBorrando(fila),
      },
    ].filter(Boolean);
  };

  const borrar = async (accion) => {
    await accion(borrando.id);
    recargar();
    if (borrando.tipo === "ticket") onChange?.(); // contador de validación y ciclos
  };
  const BORRADO_LOGICO = { ticket: softDeleteTicket, general: softDeleteGeneralExpense, operativo: softDeleteOperationalExpense };
  // Los operativos solo tienen borrado lógico: sin `onHardDelete` el diálogo no ofrece el otro.
  const BORRADO_FISICO = { ticket: hardDeleteTicket, general: hardDeleteGeneralExpense };

  return (
    <div className="go-pagina">
      <CabeceraDePagina
        subtitulo={completo ? undefined : "Tus tickets, su estado y comprobantes."}
        acciones={
          completo ? (
            <button type="button" onClick={() => setCreando(true)} className="btn-go w-full sm:w-auto">
              <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
              </svg>
              Nuevo Gasto
            </button>
          ) : undefined
        }
      />

      {completo && !error && <SelectorDeTipo actual={pestana} resumen={resumen} onCambiar={cambiarPestana} />}

      {/* ── Filtros y, debajo, lo que se va a descargar ─────────────── */}
      <section className="go-card flex flex-col gap-2.5 !p-3" aria-label="Filtros">
        <FiltrosDeGastos
          pestana={pestana}
          completo={completo}
          brands={brands}
          rubros={rubros}
          rango={dateRange}
          onRango={setDateRange}
          filtros={filtros}
          poner={poner}
          hayFiltros={hayFiltros}
          onLimpiar={() => {
            setFiltros(SIN_FILTROS);
            setDateRange(inicial());
          }}
        />

        <div
          className="flex flex-col gap-2 pt-2.5 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between"
          style={{ borderTop: "1px solid var(--go-border)" }}
        >
          <p className="px-1 font-body text-xs" style={{ color: "var(--go-text-secondary)" }} data-testid="resumen-lista">
            <strong style={{ color: "var(--go-text-primary)" }}>{titulo}</strong> · {rangoLegible(dateRange)} ·{" "}
            {lista.length === 1 ? "1 movimiento" : `${lista.length} movimientos`} ·{" "}
            <strong style={{ color: "var(--go-text-primary)" }}>{formatMXN(suma.total)}</strong>
            {suma.pendiente > 0 && ` · más ${formatMXN(suma.pendiente)} en tickets pendientes, sin sumar`}
          </p>
          <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
            {completo && pestana === "operativos" && (
              <button type="button" onClick={() => setRubrosAbiertos(true)} className="btn-go-ghost justify-center px-3 py-1.5 text-xs">
                Gestionar rubros
              </button>
            )}
            {completo && pestana === "generales" && (
              <button type="button" onClick={() => setExportando(true)} className="btn-go-ghost justify-center px-3 py-1.5 text-xs">
                <IconoDescarga />
                Reporte PDF
              </button>
            )}
            <button
              type="button"
              onClick={descargar}
              disabled={loading || Boolean(error) || lista.length === 0}
              className="btn-go justify-center px-3.5 py-2 text-xs"
              data-testid="descargar-lista"
            >
              <IconoDescarga />
              Descargar lista
            </button>
          </div>
        </div>
      </section>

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

      {!loading && !error && lista.length === 0 && (
        <p className="py-16 text-center font-body text-sm" style={{ color: "var(--go-text-secondary)" }}>
          {filas.length === 0 ? "No hay movimientos registrados." : "No hay movimientos con estos filtros."}
        </p>
      )}

      {!loading && lista.length > 0 && (
        <TablaDeGastos filas={lista} pestana={pestana} reinicio={reinicio} acciones={accionesDe} />
      )}

      {creando && (
        <GeneralExpenseModal
          brands={brands}
          rubros={rubros}
          tipoInicial={pestana === "operativos" ? "operativo" : "general"}
          onClose={() => setCreando(false)}
          onSuccess={() => {
            setCreando(false);
            recargar();
          }}
        />
      )}

      {editando && (
        <GeneralExpenseModal
          brands={brands}
          rubros={rubros}
          gasto={editando}
          onClose={() => setEditando(null)}
          onSuccess={() => {
            setEditando(null);
            recargar();
          }}
        />
      )}

      {exportando && <GeneralExpensesExportModal onClose={() => setExportando(false)} />}

      {rubrosAbiertos && (
        <RubrosManagerModal
          onClose={() => setRubrosAbiertos(false)}
          onChange={() => {
            cargarRubros();
            recargar(); // un rubro renombrado cambia las filas
          }}
        />
      )}

      {viendo?.tipo === "ticket" && <MediaViewerModal ticket={viendo.raw} onClose={() => setViendo(null)} />}

      {viendo && viendo.tipo !== "ticket" && (
        <MediaViewer
          url={viendo.tipo === "general" ? generalExpenseFileUrl(viendo.id) : operationalExpenseFileUrl(viendo.id)}
          fileName={viendo.raw.file_name}
          mimeType={viendo.raw.mime_type || ""}
          title={`Comprobante — ${viendo.descripcion}`}
          onClose={() => setViendo(null)}
        />
      )}

      {borrando && (
        <DeleteConfirmModal
          itemLabel={
            borrando.tipo === "ticket"
              ? `el ticket de ${borrando.creador} por ${formatMXN(borrando.monto)}`
              : `"${borrando.descripcion}" (${formatMXN(borrando.monto)})`
          }
          onClose={() => setBorrando(null)}
          onSoftDelete={() => borrar(BORRADO_LOGICO[borrando.tipo])}
          onHardDelete={BORRADO_FISICO[borrando.tipo] ? () => borrar(BORRADO_FISICO[borrando.tipo]) : undefined}
        />
      )}
    </div>
  );
}

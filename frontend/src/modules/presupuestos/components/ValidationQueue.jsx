import { useCallback, useEffect, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import { approveTicket, fetchTickets, hardDeleteTicket, rejectTicket, softDeleteTicket } from "@/api";
import { PRIORITY_BADGE_CLASS, PRIORITY_LABELS } from "../utils/priority";
import DeleteConfirmModal from "./DeleteConfirmModal";
import MediaViewerModal from "./MediaViewerModal";
import Modal from "./Modal";
import { RowActions, ICONS, usePageTitle, SortableHeaderCell, useSortable, EsqueletoTabla, Palomita, useFilasResueltas, claseDeFila } from "@/design";

import { formatMXN } from "@/design";
import { CabeceraDePagina } from "@/shell/pagina/MarcoDePagina";

function formatDate(iso) {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString("es-MX", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

// Lo que escribió el creador al subir el ticket: quien decide debe verlo antes
// de aprobar o rechazar (hallazgo de QA). Sin observaciones no se pinta nada.
function ObservacionesDelCreador({ notes }) {
  const texto = (notes || "").trim();
  if (!texto) return null;
  return (
    <div
      className="rounded-go border px-4 py-3"
      style={{ background: "var(--go-surface)", borderColor: "var(--go-border)" }}
      data-testid="observaciones-ticket"
    >
      <p className="go-eyebrow mb-1">Observaciones del creador</p>
      <p className="whitespace-pre-wrap break-words font-body text-sm" style={{ color: "var(--go-text-primary)" }}>
        {texto}
      </p>
    </div>
  );
}

const UNDO_SECONDS = 5;
const RESUELTOS = {
  aprobado: { tono: "exito", texto: "Aprobado" },
  rechazado: { tono: "aviso", texto: "Rechazado" },
  eliminado: { tono: "error", texto: "Eliminado" },
};

const SORTABLE_COLUMNS = [
  { key: "creator_name", label: "Creador", type: "string" },
  { key: "brand_name", label: "Marca", type: "string" },
  { key: "amount", label: "Monto", type: "number", align: "right" },
  { key: "upload_date", label: "Fecha", type: "date" },
  {
    key: "cycle_remaining",
    label: "Ciclo restante",
    type: "number",
    align: "right",
    getValue: (t) => (t.cycle_amount != null ? t.cycle_amount - t.cycle_spent : null),
  },
];

export default function ValidationQueue({ onChange }) {
  usePageTitle("Validación");
  const [tickets, setTickets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [viewerTicket, setViewerTicket] = useState(null);
  const [approveTarget, setApproveTarget] = useState(null);
  const [rejectTarget, setRejectTarget] = useState(null);
  const [rejectReason, setRejectReason] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const { sortedItems: sortedTickets, sortKey, sortDir, cycleSort } = useSortable(tickets, SORTABLE_COLUMNS);

  // ── Undo toast ──────────────────────────────────────────────────────
  const location = useLocation();
  const [undo, setUndo] = useState(null); // { ticket, action, label, fn }
  const undoRef = useRef(null);
  const [undoLeft, setUndoLeft] = useState(0);

  // Expira al cambiar de ruta
  useEffect(() => { if (undo) ejecutarUndo(); }, [location.pathname]); // eslint-disable-line

  const ejecutarUndo = useCallback(() => {
    if (!undoRef.current) return;
    const pendiente = undoRef.current;
    undoRef.current = null;
    setUndo(null);
    pendiente.fn();
  }, []);

  const programarUndo = useCallback((ticket, action, label, fn) => {
    // Si ya hay un undo pendiente, ejecutarlo antes de programar el nuevo
    if (undoRef.current) ejecutarUndo();
    undoRef.current = { ticket, action, label, fn };
    setUndo({ ticket, action, label });
    setUndoLeft(UNDO_SECONDS);
  }, [ejecutarUndo]);

  // Countdown
  useEffect(() => {
    if (!undo || undoLeft <= 0) return;
    const id = setInterval(() => {
      setUndoLeft((prev) => {
        if (prev <= 0.1) { clearInterval(id); ejecutarUndo(); return 0; }
        return prev - 0.1;
      });
    }, 100);
    return () => clearInterval(id);
  }, [undo, undoLeft, ejecutarUndo]);

  const cancelarUndo = () => {
    undoRef.current = null;
    setUndo(null);
    setUndoLeft(0);
  };

  // Tickets ya decididos que siguen en pantalla: { id: { accion, sale } }.
  const { resueltas: resueltos, marcar, despedir } = useFilasResueltas();

  // En silencio tras decidir un ticket: la tabla no debe volver al esqueleto.
  const load = async ({ silencioso = false } = {}) => {
    if (!silencioso) setLoading(true);
    setError(null);
    try {
      setTickets(await fetchTickets({ status: "pendiente" }));
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  // Aplica la decisión y, ya confirmada por el servidor, la fila sale de la cola.
  const resolver = async (ticket, accion, aplicar) => {
    setSubmitting(true); setError(null);
    marcar(ticket.id, { accion });
    try {
      await aplicar();
      await despedir(ticket.id, { accion });
      await load({ silencioso: true });
      if (onChange) onChange();
    } catch (err) { setError(err.message); }
    finally { marcar(ticket.id, null); setSubmitting(false); }
  };

  const doApprove = (ticket) => resolver(ticket, "aprobado", () => approveTicket(ticket.id));
  const doReject = (ticket, reason) =>
    resolver(ticket, "rechazado", async () => {
      await rejectTicket(ticket.id, reason);
      setRejectReason("");
    });
  const doSoftDelete = (ticket) => resolver(ticket, "eliminado", () => softDeleteTicket(ticket.id));

  const handleApprove = () => {
    if (!approveTarget) return;
    programarUndo(approveTarget, "aprobado", "Aprobado", () => doApprove(approveTarget));
    setApproveTarget(null);
  };

  const handleReject = () => {
    if (!rejectTarget || !rejectReason.trim()) return;
    const ticket = rejectTarget;
    const reason = rejectReason.trim();
    programarUndo(ticket, "rechazado", "Rechazado", () => doReject(ticket, reason));
    setRejectTarget(null);
  };

  const errorBanner = error && (
    <div
      className="rounded-go border px-4 py-3 font-body text-sm"
      style={{ background: "rgba(229,62,62,0.08)", borderColor: "rgba(229,62,62,0.25)", color: "var(--go-error)" }}
    >
      {error}
    </div>
  );

  const wouldGoNegative =
    approveTarget && approveTarget.cycle_amount != null && approveTarget.amount > approveTarget.cycle_amount - approveTarget.cycle_spent;

  return (
    <div className="go-pagina">
      <CabeceraDePagina subtitulo={loading ? undefined : `${tickets.length} pendientes de validar`} />

      {errorBanner}

      {loading ? (
        <EsqueletoTabla />
      ) : tickets.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-24 font-body text-sm" style={{ color: "var(--go-text-secondary)" }}>
          <svg className="mb-4 h-12 w-12" fill="none" stroke="currentColor" strokeWidth={1} viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          <p>No hay tickets pendientes de validación.</p>
        </div>
      ) : (
        <div className="min-w-0">
        <div className="go-table-scroll-wrapper">
        <div className="overflow-x-auto go-table-scroll rounded-go-lg border" style={{ borderColor: "var(--go-border)" }}>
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
                <th className="text-right">Acciones</th>
              </tr>
            </thead>
            <tbody>
              {sortedTickets.map((t) => {
                const cycleRemaining = t.cycle_amount != null ? t.cycle_amount - t.cycle_spent : null;
                // Decidido: en la ventana de «Deshacer» o ya enviado al servidor.
                const accion = resueltos[t.id]?.accion ?? (undo?.ticket.id === t.id ? undo.action : null);
                return (
                  <tr key={t.id} className={accion ? claseDeFila(resueltos[t.id] ?? {}) : undefined}>
                    <td>
                      <span className="font-display text-sm font-semibold" style={{ color: "var(--go-text-primary)" }}>
                        {t.creator_name}
                      </span>
                    </td>
                    <td>
                      <div className="flex items-center gap-2">
                        <span>{t.brand_name}</span>
                        {t.brand_priority && (
                          <span className={`go-badge ${PRIORITY_BADGE_CLASS[t.brand_priority] || "go-badge-warning"}`}>
                            {PRIORITY_LABELS[t.brand_priority] || t.brand_priority}
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="num text-right font-semibold" style={{ color: "var(--go-warning)" }}>
                      {formatMXN(t.amount)}
                    </td>
                    <td style={{ color: "var(--go-text-secondary)" }}>{formatDate(t.upload_date)}</td>
                    <td
                      className="num text-right"
                      style={{ color: cycleRemaining != null && cycleRemaining < t.amount ? "var(--go-error)" : "var(--go-text-secondary)" }}
                    >
                      {cycleRemaining != null ? formatMXN(cycleRemaining) : "—"}
                    </td>
                    <td>
                      {accion ? (
                        <span className="flex items-center justify-end gap-2 font-body text-sm" data-testid="ticket-resuelto">
                          <Palomita tono={RESUELTOS[accion].tono} />
                          {RESUELTOS[accion].texto}
                        </span>
                      ) : (
                      <RowActions
                        actions={[
                          { key: "ver", label: "Ver comprobante", icon: ICONS.ver, onClick: () => setViewerTicket(t) },
                          { key: "aprobar", label: "Aprobar", icon: ICONS.aprobar, variant: "success", onClick: () => setApproveTarget(t) },
                          { key: "rechazar", label: "Rechazar", icon: ICONS.rechazar, variant: "warning", onClick: () => { setRejectTarget(t); setRejectReason(""); } },
                          { key: "eliminar", label: "Eliminar", icon: ICONS.eliminar, variant: "danger", onClick: () => setDeleteTarget(t) },
                        ]}
                      />
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        </div>
        </div>
      )}

      {viewerTicket && <MediaViewerModal ticket={viewerTicket} onClose={() => setViewerTicket(null)} />}

      {approveTarget && (
        <Modal title="Aprobar ticket" onClose={() => setApproveTarget(null)} submitting={submitting}>
          <div className="space-y-4 px-4 sm:px-6 py-5">
            <p className="font-body text-sm" style={{ color: "var(--go-text-primary)" }}>
              ¿Aprobar el ticket de <strong>{approveTarget.creator_name}</strong> por{" "}
              <strong>{formatMXN(approveTarget.amount)}</strong>?
            </p>
            <ObservacionesDelCreador notes={approveTarget.notes} />
            {wouldGoNegative && (
              <div
                className="rounded-go border px-4 py-3 font-body text-sm"
                style={{ background: "rgba(245,158,11,0.08)", borderColor: "rgba(245,158,11,0.25)", color: "var(--go-warning)" }}
              >
                Esto dejará el ciclo de {approveTarget.creator_name} en negativo. Puedes aprobar de todas formas.
              </div>
            )}
            {errorBanner}
            <div className="flex items-center justify-end gap-3 pt-2">
              <button type="button" onClick={() => setApproveTarget(null)} disabled={submitting} className="btn-go-ghost">
                Cancelar
              </button>
              <button type="button" onClick={handleApprove} disabled={submitting} className="btn-go">
                {submitting ? "Aprobando..." : "Aprobar"}
              </button>
            </div>
          </div>
        </Modal>
      )}

      {rejectTarget && (
        <Modal title="Rechazar ticket" onClose={() => setRejectTarget(null)} submitting={submitting}>
          <div className="space-y-4 px-4 sm:px-6 py-5">
            <p className="font-body text-sm" style={{ color: "var(--go-text-primary)" }}>
              Rechazar el ticket de <strong>{rejectTarget.creator_name}</strong> por{" "}
              <strong>{formatMXN(rejectTarget.amount)}</strong>. El motivo es obligatorio y lo verá el creador.
            </p>
            <ObservacionesDelCreador notes={rejectTarget.notes} />
            <div>
              <label className="go-eyebrow mb-1.5 block">Motivo del rechazo</label>
              <textarea
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                rows={3}
                placeholder="Ej. Comprobante ilegible, monto no coincide..."
                className="go-input resize-none"
                required
              />
            </div>
            {errorBanner}
            <div className="flex items-center justify-end gap-3 pt-2">
              <button type="button" onClick={() => setRejectTarget(null)} disabled={submitting} className="btn-go-ghost">
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleReject}
                disabled={submitting || !rejectReason.trim()}
                className="btn-go"
              >
                {submitting ? "Rechazando..." : "Rechazar"}
              </button>
            </div>
          </div>
        </Modal>
      )}

      {deleteTarget && (
        <DeleteConfirmModal
          itemLabel={`el ticket de ${deleteTarget.creator_name} por ${formatMXN(deleteTarget.amount)}`}
          onClose={() => setDeleteTarget(null)}
          onSoftDelete={() => {
            programarUndo(deleteTarget, "eliminado", "Eliminado", () => doSoftDelete(deleteTarget));
            setDeleteTarget(null);
          }}
          onHardDelete={async () => {
            await hardDeleteTicket(deleteTarget.id);
            setDeleteTarget(null);
            load();
            if (onChange) onChange();
          }}
        />
      )}

      {/* ── Undo toast ──────────────────────────────────────────────── */}
      {undo && (
        <div className="fixed bottom-24 left-1/2 z-50 -translate-x-1/2 md:bottom-6">
          <div
            className="flex items-center gap-4 rounded-go px-5 py-3 shadow-lg"
            style={{ background: "var(--go-surface-raised)", border: "1px solid var(--go-border)" }}
          >
            <Palomita key={`${undo.ticket.id}-${undo.action}`} tono={RESUELTOS[undo.action].tono} className="h-6 w-6" />
            <span className="font-body text-sm" style={{ color: "var(--go-text-primary)" }}>
              Ticket <strong>{undo.label.toLowerCase()}</strong> — {undo.ticket.creator_name} · {formatMXN(undo.ticket.amount)}
            </span>
            <button
              type="button"
              onClick={cancelarUndo}
              className="rounded-go px-3 py-1 font-display text-xs font-bold uppercase tracking-wide transition-colors hover:opacity-80"
              style={{ background: "var(--go-orange)", color: "#fff" }}
            >
              Deshacer
            </button>
          </div>
          {/* Barra de progreso */}
          <div className="mx-5 mt-1 h-1 overflow-hidden rounded-full" style={{ background: "var(--go-surface-sunken)" }}>
            <div
              className="h-full rounded-full transition-all duration-100"
              style={{
                width: `${(undoLeft / UNDO_SECONDS) * 100}%`,
                background: undo.action === "aprobado" ? "var(--go-success)" : undo.action === "rechazado" ? "var(--go-warning)" : "var(--go-error)",
              }}
            />
          </div>
        </div>
      )}
    </div>
  );
}

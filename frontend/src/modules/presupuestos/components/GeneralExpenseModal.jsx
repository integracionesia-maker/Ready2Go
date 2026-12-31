import { useState, useRef, useCallback } from "react";
import { createGeneralExpense, createOperationalExpense, updateGeneralExpense, updateOperationalExpense } from "@/api";
import { CameraCaptureButton, Palomita, useMobile } from "@/design";

function hoyISO() {
  const t = new Date();
  return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, "0")}-${String(t.getDate()).padStart(2, "0")}`;
}

const ALLOWED_EXTS = [".jpg", ".jpeg", ".png", ".pdf"];
const ALLOWED_MIME = [
  "image/jpeg",
  "image/png",
  "image/jpg",
  "application/pdf",
];
// Ver UploadTicketModal.jsx: con solo extensiones, varias versiones de Chrome
// en Android no ofrecen la cámara en el selector.
const ACCEPT = "image/jpeg,image/png,application/pdf,.jpg,.jpeg,.png,.pdf";

/** Extensión en minúsculas, o cadena vacía si el nombre no trae ninguna. */
function extensionDe(nombre) {
  const partes = (nombre || "").split(".");
  return partes.length > 1 ? `.${partes.pop().toLowerCase()}` : "";
}

/**
 * Alta y edición de un gasto (general u operativo). Con `gasto` (una fila del
 * listado: `{ tipo, id, raw }`) el modal edita ese gasto: el tipo ya no se
 * cambia, los campos salen con sus valores y el comprobante es opcional (si no
 * se elige otro, se conserva el actual).
 */
export default function GeneralExpenseModal({ brands, rubros, gasto, tipoInicial, onClose, onSuccess }) {
  const editando = Boolean(gasto);
  const actual = gasto?.raw;

  const [tipo, setTipo] = useState(gasto?.tipo ?? tipoInicial ?? "general"); // "general" | "operativo" — el distintivo
  const [brandId, setBrandId] = useState(actual?.brand_id != null ? String(actual.brand_id) : "");
  const [rubroId, setRubroId] = useState(actual?.rubro_id != null ? String(actual.rubro_id) : "");
  const [fechaGasto, setFechaGasto] = useState(actual?.fecha_gasto ?? hoyISO());
  const [description, setDescription] = useState(actual?.description ?? "");
  const [amount, setAmount] = useState(actual?.amount != null ? String(actual.amount) : "");
  const [file, setFile] = useState(null);
  const [dragOver, setDragOver] = useState(false);
  const esMovil = useMobile();

  // Al editar, la marca o el rubro actuales siguen eligiéndose aunque hoy estén
  // inactivos: de lo contrario el selector quedaría vacío y no se podría guardar.
  const activeBrands = (brands || []).filter((b) => b.is_active || (editando && b.id === actual?.brand_id));
  const activeRubros = (rubros || []).filter((r) => r.is_active || (editando && r.id === actual?.rubro_id));

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const [successMsg, setSuccessMsg] = useState(null);

  const fileInputRef = useRef(null);

  /* ── File validation ─────────────────────────────────────────────────── */

  const validateAndSet = useCallback((f) => {
    setError(null);
    if (!f) return;

    const ext = extensionDe(f.name);
    if (!ALLOWED_EXTS.includes(ext)) {
      setError(
        ext
          ? `Formato no permitido: ${ext}. Solo: ${ALLOWED_EXTS.join(", ")}`
          : `El archivo no tiene extensión. Solo: ${ALLOWED_EXTS.join(", ")}`
      );
      setFile(null);
      return;
    }
    if (!ALLOWED_MIME.includes(f.type)) {
      setError(`Tipo de archivo no permitido: ${f.type}`);
      setFile(null);
      return;
    }
    if (f.size > 10 * 1024 * 1024) {
      setError("El archivo supera los 10 MB.");
      setFile(null);
      return;
    }
    setFile(f);
  }, []);

  /* ── Drag & drop handlers ────────────────────────────────────────────── */

  const handleDragOver = (e) => {
    e.preventDefault();
    setDragOver(true);
  };

  const handleDragLeave = (e) => {
    e.preventDefault();
    setDragOver(false);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setDragOver(false);
    const f = e.dataTransfer.files[0];
    if (f) validateAndSet(f);
  };

  const handleFileSelect = (e) => {
    const f = e.target.files[0];
    // Ver UploadTicketModal.jsx: sin limpiar `value`, reelegir el mismo archivo
    // tras un error no vuelve a disparar `change`.
    e.target.value = "";
    if (f) validateAndSet(f);
  };

  /* ── Submit ──────────────────────────────────────────────────────────── */

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);

    if (tipo === "general" && !brandId) {
      setError("Selecciona una marca.");
      return;
    }
    if (tipo === "operativo" && !rubroId) {
      setError("Selecciona un rubro.");
      return;
    }
    if (tipo === "operativo" && !fechaGasto) {
      setError("La fecha del gasto es obligatoria.");
      return;
    }
    if (!description || description.trim().length < 1) {
      setError("La descripción es obligatoria.");
      return;
    }
    if (description.length > 500) {
      setError("La descripción no puede superar los 500 caracteres.");
      return;
    }
    if (!amount || Number(amount) <= 0) {
      setError("El monto debe ser mayor a $0.");
      return;
    }
    if (!file && !editando) {
      setError("Adjunta el comprobante del gasto.");
      return;
    }

    if (editando) {
      const sinCambios =
        !file &&
        description.trim() === (actual.description ?? "") &&
        Number(amount) === actual.amount &&
        (tipo === "general"
          ? Number(brandId) === actual.brand_id
          : Number(rubroId) === actual.rubro_id && fechaGasto === actual.fecha_gasto);
      if (sinCambios) {
        setError("No hiciste ningún cambio.");
        return;
      }
    }

    setSubmitting(true);
    try {
      if (editando) {
        if (tipo === "general") {
          await updateGeneralExpense(gasto.id, {
            brandId: Number(brandId),
            amount: Number(amount),
            description,
            file,
          });
          setSuccessMsg("Gasto general actualizado.");
        } else {
          await updateOperationalExpense(gasto.id, {
            rubroId: Number(rubroId),
            amount: Number(amount),
            description,
            fechaGasto,
            file,
          });
          setSuccessMsg("Gasto operativo actualizado.");
        }
      } else if (tipo === "general") {
        await createGeneralExpense({
          brandId: Number(brandId),
          amount: Number(amount),
          description,
          file,
        });
        setSuccessMsg("Gasto general registrado exitosamente.");
      } else {
        await createOperationalExpense({
          rubroId: Number(rubroId),
          amount: Number(amount),
          description,
          fechaGasto,
          file,
        });
        setSuccessMsg("Gasto operativo registrado exitosamente.");
      }
      setTimeout(() => {
        onSuccess();
      }, 800);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  /* ── Render ──────────────────────────────────────────────────────────── */

  return (
    <div className="fixed inset-0 !m-0 z-50 flex items-center justify-center p-4" style={{ background: "var(--go-overlay)" }} onClick={submitting ? undefined : onClose}>
      <div
        className="glass relative w-full max-w-lg overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
      <div className="veil">
        {/* ── Header ──────────────────────────────────────────────── */}
        <div
          className="flex items-center justify-between px-4 sm:px-6 py-3 sm:py-4"
          style={{ borderBottom: "1px solid var(--go-border)" }}
        >
          <h2
            className="font-display text-base font-bold uppercase tracking-[0.06em]"
            style={{ color: "var(--go-text-primary)" }}
          >
            {editando ? "Editar Gasto" : "Nuevo Gasto"}
          </h2>
          <button
            onClick={onClose}
            disabled={submitting}
            aria-label="Cerrar"
            className="rounded-go p-1.5 transition-colors hover:bg-white/5"
            style={{ color: "var(--go-text-secondary)" }}
          >
            <svg className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* ── Body ────────────────────────────────────────────────── */}
        <form onSubmit={handleSubmit} className="space-y-4 px-4 sm:px-6 py-5">
          {/* Distintivo: tipo de gasto (general = ligado a marca, operativo = ligado a rubro).
              Al editar no se cambia: un general y un operativo son tablas distintas. */}
          {!editando && (
          <div>
            <label className="go-eyebrow mb-1.5 block">Tipo de gasto</label>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setTipo("general")}
                className={tipo === "general" ? "btn-go flex-1" : "btn-go-ghost flex-1"}
              >
                General
              </button>
              <button
                type="button"
                onClick={() => setTipo("operativo")}
                className={tipo === "operativo" ? "btn-go flex-1" : "btn-go-ghost flex-1"}
              >
                Operativo
              </button>
            </div>
          </div>
          )}

          {tipo === "general" ? (
            /* Brand selector */
            <div>
              <label className="go-eyebrow mb-1.5 block">Marca</label>
              <select
                value={brandId}
                onChange={(e) => setBrandId(e.target.value)}
                className="go-select"
                required
              >
                <option value="">Seleccionar marca...</option>
                {activeBrands.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </div>
          ) : (
            /* Rubro selector + fecha del gasto */
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="go-eyebrow mb-1.5 block">Rubro</label>
                <select
                  value={rubroId}
                  onChange={(e) => setRubroId(e.target.value)}
                  className="go-select"
                  required
                >
                  <option value="">Seleccionar rubro...</option>
                  {activeRubros.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.nombre}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="go-eyebrow mb-1.5 block">Fecha del gasto</label>
                <input
                  type="date"
                  value={fechaGasto}
                  onChange={(e) => setFechaGasto(e.target.value)}
                  className="go-input"
                  required
                />
                <p className="mt-1 font-body text-[11px]" style={{ color: "var(--go-text-muted)" }}>
                  Define el mes al que cuenta el gasto.
                </p>
              </div>
            </div>
          )}

          {/* Description */}
          <div>
            <label className="go-eyebrow mb-1.5 block">Descripción</label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={3}
              maxLength={500}
              placeholder="Describe el gasto general..."
              className="go-input resize-none"
              required
            />
            <p className="mt-1 font-body text-xs" style={{ color: "var(--go-text-muted)" }}>
              {description.length}/500 caracteres
            </p>
          </div>

          {/* Amount */}
          <div>
            <label className="go-eyebrow mb-1.5 block">Monto</label>
            <div className="relative">
              <span
                className="absolute left-3.5 top-[10px] font-mono text-sm"
                style={{ color: "var(--go-text-secondary)" }}
              >
                $
              </span>
              <input
                type="number"
                step="0.01"
                min="0.01"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="0.00"
                className="go-input pl-7 font-mono"
                required
              />
            </div>
          </div>

          {/* File drop zone */}
          <div>
            <label className="go-eyebrow mb-1.5 block">Comprobante</label>
            {editando && (
              <p className="mb-2 font-body text-xs" style={{ color: "var(--go-text-muted)" }} data-testid="comprobante-actual">
                {file
                  ? "Se reemplazará el comprobante actual."
                  : `Se conserva el comprobante actual (${actual.file_name}). Sube otro solo si quieres reemplazarlo.`}
              </p>
            )}
            <div
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
              className="relative flex cursor-pointer flex-col items-center justify-center rounded-go-lg border-2 border-dashed px-6 py-4 sm:py-7 transition-colors"
              style={{
                borderColor: dragOver
                  ? "var(--go-orange)"
                  : file
                  ? "rgba(0,163,110,0.3)"
                  : "var(--go-surface-sunken)",
                background: dragOver
                  ? "var(--go-orange-tint)"
                  : file
                  ? "rgba(0,163,110,0.05)"
                  : "var(--go-bg)",
              }}
              onClick={() => fileInputRef.current?.click()}
            >
              {file ? (
                <div className="text-center">
                  <svg
                    className="mx-auto mb-1.5 h-8 w-8"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={1.5}
                    viewBox="0 0 24 24"
                    style={{ color: "var(--go-success)" }}
                  >
                    <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  <p
                    className="font-display text-sm font-semibold"
                    style={{ color: "var(--go-success)" }}
                  >
                    {file.name}
                  </p>
                  <p className="mt-0.5 font-body text-xs" style={{ color: "var(--go-text-secondary)" }}>
                    {(file.size / 1024).toFixed(0)} KB — Haz clic para cambiar
                  </p>
                </div>
              ) : (
                <div className="text-center">
                  <svg
                    className="mx-auto mb-2 h-8 w-8"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={1.5}
                    viewBox="0 0 24 24"
                    style={{ color: "var(--go-text-muted)" }}
                  >
                    <path strokeLinecap="round" strokeLinejoin="round" d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
                  </svg>
                  <p className="font-body text-sm" style={{ color: "var(--go-text-primary)" }}>
                    {esMovil ? (
                      <span className="font-semibold" style={{ color: "var(--go-orange)" }}>
                        Toca para elegir un archivo
                      </span>
                    ) : (
                      <>
                        Arrastra el archivo aquí o{" "}
                        <span className="font-semibold" style={{ color: "var(--go-orange)" }}>
                          haz clic para seleccionar
                        </span>
                      </>
                    )}
                  </p>
                  <p className="mt-1 font-body text-xs" style={{ color: "var(--go-text-muted)" }}>
                    PNG, JPG o PDF — Máx. 10 MB
                  </p>
                </div>
              )}
              <input
                ref={fileInputRef}
                type="file"
                accept={ACCEPT}
                onChange={handleFileSelect}
                className="hidden"
              />
            </div>

            {/* Solo en móvil (ver CameraCaptureButton). */}
            <div className="mt-2">
              <CameraCaptureButton onFile={validateAndSet} onError={setError} />
            </div>
          </div>

          {/* ── Notifications ──────────────────────────────────────── */}
          {error && (
            <div
              className="rounded-go border px-4 py-3 font-body text-sm"
              style={{
                background: "rgba(229,62,62,0.08)",
                borderColor: "rgba(229,62,62,0.25)",
                color: "var(--go-error)",
              }}
            >
              {error}
            </div>
          )}
          {successMsg && (
            <div
              className="flex items-center gap-3 rounded-go border px-4 py-3 font-body text-sm"
              style={{
                background: "rgba(0,163,110,0.08)",
                borderColor: "rgba(0,163,110,0.25)",
                color: "var(--go-success)",
              }}
            >
              <Palomita className="h-7 w-7" />
              {successMsg}
            </div>
          )}

          {/* ── Actions ────────────────────────────────────────────── */}
          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="btn-go-ghost"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="btn-go"
            >
              {submitting ? (
                <>
                  <div className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" />
                  {editando ? "Guardando..." : "Registrando..."}
                </>
              ) : editando ? (
                "Guardar cambios"
              ) : (
                "Registrar Gasto"
              )}
            </button>
          </div>
        </form>
      </div>
      </div>
    </div>
  );
}

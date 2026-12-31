import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { EmptyState, useToast, usePageTitle, EsqueletoDePantalla, Palomita, useFilasResueltas, claseDeFila } from "@/design";
import { esCodigo } from "@/api";
import { fetchLoans, fetchLoanById, authorizeDelivery, fetchTitularFirmaEquipo } from "../api";
import { usePermisos } from "../permisos/usePermisos";
import ConfirmarDevolucionModal from "../components/ConfirmarDevolucionModal";
import CerrarIncidenciaModal from "../components/CerrarIncidenciaModal";
import CompletarFirmaModal from "../components/CompletarFirmaModal";

const ESTADOS_ABIERTOS_NO_TERMINALES = ["borrador", "cancelado"];
// Lo que se alcanza a ver la palomita antes de que la fila salga de su cola.
const PAUSA_MS = 600;

function Hecho({ texto }) {
  return (
    <span className="flex items-center gap-2 font-body text-sm font-semibold" style={{ color: "var(--go-text-primary)" }} data-testid="fila-resuelta">
      <Palomita />
      {texto}
    </span>
  );
}

function ColaVacia({ mensaje }) {
  return (
    <p className="font-body text-sm" style={{ color: "var(--go-text-secondary)" }}>
      {mensaje}
    </p>
  );
}

export default function AprobacionesPage() {
  usePageTitle("Aprobaciones");
  const { puede } = usePermisos();
  const { push } = useToast();

  const [todos, setTodos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [permisosNoDisponibles, setPermisosNoDisponibles] = useState(false);
  const [error, setError] = useState(null);
  const [autorizandoId, setAutorizandoId] = useState(null);

  const [modalDevolucion, setModalDevolucion] = useState(null);
  const [modalIncidencia, setModalIncidencia] = useState(null);
  const [abriendoDevolucionId, setAbriendoDevolucionId] = useState(null);
  const [firmandoLoan, setFirmandoLoan] = useState(null); // Loan (fila) | null
  const [titular, setTitular] = useState(null); // { user_id, nombre, soy_titular } | null

  useEffect(() => {
    fetchTitularFirmaEquipo()
      .then(setTitular)
      .catch(() => {}); // informativo — si falla, el botón "Firmar" simplemente no aparece
  }, []);

  // GET /loans/ devuelve LoanRow (sin `items`) — ConfirmarDevolucionModal
  // necesita el detalle completo (LoanDetail) para decidir por renglon. El
  // mock nunca distinguio fila de ficha, por eso este desfase solo aparecio
  // al probar contra el servidor real (I8, lote 1/2).
  async function abrirConfirmarDevolucion(loan) {
    setAbriendoDevolucionId(loan.id);
    try {
      const detalle = await fetchLoanById(loan.id);
      setModalDevolucion(detalle);
    } catch (e) {
      push({ tone: "error", title: "No se pudo abrir la devolución", message: e.detail || e.message });
    } finally {
      setAbriendoDevolucionId(null);
    }
  }

  // Filas ya resueltas, mientras salen de su cola: { "cola:id": marca }.
  const { resueltas, marcar, despedir } = useFilasResueltas();

  /** Marca la fila, la deja salir y solo entonces vuelve a pedir la lista, sin esqueleto. */
  async function retirar(cola, id, texto) {
    const clave = `${cola}:${id}`;
    await despedir(clave, { texto }, { pausa: PAUSA_MS });
    await cargar({ silencioso: true });
    marcar(clave, null);
  }

  async function cargar({ silencioso = false } = {}) {
    if (!silencioso) setLoading(true);
    setError(null);
    setPermisosNoDisponibles(false);
    try {
      const data = await fetchLoans({ limit: 200 });
      setTodos(data.items);
    } catch (e) {
      if (esCodigo(e, "PERMISOS_NO_DISPONIBLES")) setPermisosNoDisponibles(true);
      else setError(e.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    cargar();
  }, []);

  // Colas SEPARADAS a propósito (regla dura del prompt) — mezclarlas en una
  // sola tabla escondería que son permisos y acciones distintas del
  // contrato (§4) / de §1b de loan_state.py.
  const firmasPendientes = useMemo(
    () => todos.filter((l) => l.firma_entrega_pendiente && !ESTADOS_ABIERTOS_NO_TERMINALES.includes(l.estado)),
    [todos]
  );
  const entregasPendientes = useMemo(
    () => todos.filter((l) => !l.entrega_autorizada && !ESTADOS_ABIERTOS_NO_TERMINALES.includes(l.estado)),
    [todos]
  );
  const devolucionesPendientes = useMemo(() => todos.filter((l) => l.estado === "pendiente_confirmacion"), [todos]);
  const incidencias = useMemo(() => todos.filter((l) => l.estado === "incompleto"), [todos]);

  async function handleAutorizar(loan) {
    setAutorizandoId(loan.id);
    try {
      await authorizeDelivery(loan.id);
      push({ tone: "success", title: `Entrega autorizada — ${loan.folio}` });
      retirar("autorizacion", loan.id, "Autorizada");
    } catch (e) {
      push({ tone: "error", title: "No se pudo autorizar", message: e.detail || e.message });
    } finally {
      setAutorizandoId(null);
    }
  }

  if (loading) {
    return <EsqueletoDePantalla tipo="lista" />;
  }

  if (permisosNoDisponibles) {
    return (
      <EmptyState
        ilustracion="acceso" title="No se pudieron resolver los permisos"
        message="Esto es temporal — reintenta en un momento. Tu sesión sigue activa."
        action={
          <button type="button" onClick={cargar} className="btn-go mt-2">
            Reintentar
          </button>
        }
      />
    );
  }

  if (error) {
    return (
      <div
        className="rounded-go border px-4 py-3 font-body text-sm"
        style={{ background: "rgba(229,62,62,0.08)", borderColor: "rgba(229,62,62,0.25)", color: "var(--go-error)" }}
      >
        {error}
      </div>
    );
  }

  const sinPermisoAlguno =
    !puede("equipos_aprobacion", "autorizar_entrega") &&
    !puede("equipos_aprobacion", "confirmar_devolucion") &&
    !puede("equipos_aprobacion", "cerrar_incidencia");

  if (sinPermisoAlguno) {
    return <EmptyState ilustracion="acceso" title="Sin acceso" message="Tu rol no tiene permisos de aprobación en Equipos." />;
  }

  return (
    <>
    <div className="go-pagina">
      {puede("equipos_aprobacion", "autorizar_entrega") && (
        <div data-testid="cola-firmas-pendientes">
          <h2 className="mb-3 font-display text-sm font-bold uppercase tracking-[0.06em]" style={{ color: "var(--go-text-primary)" }}>
            Firmas pendientes ({firmasPendientes.length})
          </h2>
          {firmasPendientes.length === 0 ? (
            <ColaVacia mensaje="Nada pendiente de tu firma." />
          ) : (
            <ul className="space-y-2">
              {firmasPendientes.map((loan) => (
                <li key={loan.id} className={`${claseDeFila(resueltas[`firma:${loan.id}`])} flex flex-wrap items-center justify-between gap-3 rounded-go border p-3`} style={{ borderColor: "var(--go-border)", background: "var(--go-surface-sunken)" }}>
                  <div>
                    <Link to={`/equipos/prestamo/${loan.folio}`} className="font-mono text-sm font-semibold" style={{ color: "var(--go-orange)" }}>
                      {loan.folio}
                    </Link>
                    <span className="ml-2 font-body text-sm" style={{ color: "var(--go-text-secondary)" }}>
                      {loan.responsable?.nombre} · {loan.motivo}
                    </span>
                  </div>
                  {resueltas[`firma:${loan.id}`] ? (
                    <Hecho texto={resueltas[`firma:${loan.id}`].texto} />
                  ) : (
                    <>
                      {titular?.soy_titular ? (
                        <button
                          type="button"
                          onClick={() => setFirmandoLoan(loan)}
                          className="btn-go text-xs px-3 py-1.5"
                        >
                          Firmar
                        </button>
                      ) : (
                        // La firma del aprobador es identidad, no permiso (ver
                        // routers/loans.py::subir_media): solo el titular del
                        // paquete singleton TITULAR_FIRMA_EQUIPO puede darla, ni
                        // siquiera otro APROBADOR_EQUIPO — se avisa quién es en
                        // vez de mostrar un botón que siempre daría 403.
                        <span className="font-body text-xs" style={{ color: "var(--go-text-muted)" }}>
                          {titular?.nombre ? `Solo puede firmar: ${titular.nombre}` : "Sin titular asignado"}
                        </span>
                      )}
                    </>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {puede("equipos_aprobacion", "autorizar_entrega") && (
        <div data-testid="cola-autorizaciones">
          <h2 className="mb-3 font-display text-sm font-bold uppercase tracking-[0.06em]" style={{ color: "var(--go-text-primary)" }}>
            Autorizaciones de entrega ({entregasPendientes.length})
          </h2>
          {entregasPendientes.length === 0 ? (
            <ColaVacia mensaje="Nada pendiente de autorizar." />
          ) : (
            <ul className="space-y-2">
              {entregasPendientes.map((loan) => (
                <li key={loan.id} className={`${claseDeFila(resueltas[`autorizacion:${loan.id}`])} flex flex-wrap items-center justify-between gap-3 rounded-go border p-3`} style={{ borderColor: "var(--go-border)", background: "var(--go-surface-sunken)" }}>
                  <div>
                    <Link to={`/equipos/prestamo/${loan.folio}`} className="font-mono text-sm font-semibold" style={{ color: "var(--go-orange)" }}>
                      {loan.folio}
                    </Link>
                    <span className="ml-2 font-body text-sm" style={{ color: "var(--go-text-secondary)" }}>
                      {loan.responsable?.nombre} · {loan.motivo}
                    </span>
                    {(loan.firma_entrega_pendiente || loan.firma_responsable_pendiente) && <span className="go-badge go-badge-warning ml-2">Firma pendiente</span>}
                  </div>
                  {resueltas[`autorizacion:${loan.id}`] ? (
                    <Hecho texto={resueltas[`autorizacion:${loan.id}`].texto} />
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleAutorizar(loan)}
                      disabled={autorizandoId === loan.id}
                      className="btn-go text-xs px-3 py-1.5"
                    >
                      {autorizandoId === loan.id ? "Autorizando..." : "Autorizar entrega"}
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {puede("equipos_aprobacion", "confirmar_devolucion") && (
        <div data-testid="cola-devoluciones">
          <h2 className="mb-3 font-display text-sm font-bold uppercase tracking-[0.06em]" style={{ color: "var(--go-text-primary)" }}>
            Devoluciones por confirmar ({devolucionesPendientes.length})
          </h2>
          {devolucionesPendientes.length === 0 ? (
            <ColaVacia mensaje="Nada pendiente de confirmar." />
          ) : (
            <ul className="space-y-2">
              {devolucionesPendientes.map((loan) => (
                <li key={loan.id} className={`${claseDeFila(resueltas[`devolucion:${loan.id}`])} flex flex-wrap items-center justify-between gap-3 rounded-go border p-3`} style={{ borderColor: "var(--go-border)", background: "var(--go-surface-sunken)" }}>
                  <div>
                    <Link to={`/equipos/prestamo/${loan.folio}`} className="font-mono text-sm font-semibold" style={{ color: "var(--go-orange)" }}>
                      {loan.folio}
                    </Link>
                    <span className="ml-2 font-body text-sm" style={{ color: "var(--go-text-secondary)" }}>
                      {loan.responsable?.nombre}
                    </span>
                    {!loan.entrega_autorizada && <span className="go-badge go-badge-warning ml-2">Entrega no autorizada</span>}
                    {(loan.firma_entrega_pendiente || loan.firma_responsable_pendiente) && <span className="go-badge go-badge-warning ml-2">Firma pendiente</span>}
                  </div>
                  {resueltas[`devolucion:${loan.id}`] ? (
                    <Hecho texto={resueltas[`devolucion:${loan.id}`].texto} />
                  ) : (
                    <button
                      type="button"
                      onClick={() => abrirConfirmarDevolucion(loan)}
                      disabled={abriendoDevolucionId === loan.id}
                      className="btn-go text-xs px-3 py-1.5"
                    >
                      {abriendoDevolucionId === loan.id ? "Abriendo..." : "Confirmar devolución"}
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {puede("equipos_aprobacion", "cerrar_incidencia") && (
        <div data-testid="cola-incidencias">
          <h2 className="mb-3 font-display text-sm font-bold uppercase tracking-[0.06em]" style={{ color: "var(--go-text-primary)" }}>
            Incidencias abiertas ({incidencias.length})
          </h2>
          {incidencias.length === 0 ? (
            <ColaVacia mensaje="Sin incidencias abiertas." />
          ) : (
            <ul className="space-y-2">
              {incidencias.map((loan) => (
                <li key={loan.id} className={`${claseDeFila(resueltas[`incidencia:${loan.id}`])} flex flex-wrap items-center justify-between gap-3 rounded-go border p-3`} style={{ borderColor: "var(--go-border)", background: "var(--go-surface-sunken)" }}>
                  <div>
                    <Link to={`/equipos/prestamo/${loan.folio}`} className="font-mono text-sm font-semibold" style={{ color: "var(--go-orange)" }}>
                      {loan.folio}
                    </Link>
                    <span className="ml-2 font-body text-sm" style={{ color: "var(--go-text-secondary)" }}>
                      {loan.responsable?.nombre}
                    </span>
                    {(loan.firma_entrega_pendiente || loan.firma_responsable_pendiente) && <span className="go-badge go-badge-warning ml-2">Firma pendiente</span>}
                  </div>
                  {resueltas[`incidencia:${loan.id}`] ? (
                    <Hecho texto={resueltas[`incidencia:${loan.id}`].texto} />
                  ) : (
                    <button type="button" onClick={() => setModalIncidencia(loan)} className="btn-go-ghost text-xs px-3 py-1.5" style={{ color: "var(--go-error)" }}>
                      Cerrar incidencia
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>

      {firmandoLoan && (
        <CompletarFirmaModal
          loanId={firmandoLoan.id}
          kind="firma_entrega"
          permiteFirmaGuardada
          onClose={() => setFirmandoLoan(null)}
          onSuccess={() => {
            setFirmandoLoan(null);
            push({ tone: "success", title: `Firma registrada — ${firmandoLoan.folio}` });
            retirar("firma", firmandoLoan.id, "Firmada");
          }}
        />
      )}
      {modalDevolucion && (
        <ConfirmarDevolucionModal
          loan={modalDevolucion}
          onClose={() => setModalDevolucion(null)}
          onSuccess={() => {
            setModalDevolucion(null);
            push({ tone: "success", title: "Devolución confirmada" });
            retirar("devolucion", modalDevolucion.id, "Confirmada");
          }}
        />
      )}
      {modalIncidencia && (
        <CerrarIncidenciaModal
          loan={modalIncidencia}
          onClose={() => setModalIncidencia(null)}
          onSuccess={() => {
            setModalIncidencia(null);
            push({ tone: "success", title: "Incidencia cerrada" });
            retirar("incidencia", modalIncidencia.id, "Cerrada");
          }}
        />
      )}
    </>
  );
}

import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { fetchTickets } from "@/api";
import { SectionCard, formatMXN, usePageTitle } from "@/design";
import { usePermisos } from "@/modules/equipos/permisos/usePermisos";
import { Acciones, Pendientes, Saludo } from "@/shell/inicio/Portada";
import {
  accionesDeInicio,
  ordenarPendientes,
  pendientesDeEquipos,
  pendientesDeTickets,
  tarjetasDePresupuestos,
} from "@/shell/inicio/logica";
import { usePendientesEquipos } from "@/shell/inicio/usePendientesEquipos";

/** Para quien entra aquí sin nada de Presupuestos pero con Equipos. */
const TARJETA_EQUIPOS = {
  to: "/equipos",
  title: "Control de Equipos",
  description: "Inventario y préstamos de equipo.",
  icon: "M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4",
};

function formatDateShort(iso) {
  if (!iso) return "—";
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("es-MX", {
    day: "numeric",
    month: "short",
  });
}

/* ── Rol creador: su presupuesto y sus tickets por estado ──────────────── */
function MiPresupuesto({ creator }) {
  const [counts, setCounts] = useState(null);
  const [fallo, setFallo] = useState(false);

  const cargar = useCallback(() => {
    setFallo(false);
    fetchTickets()
      .then((tickets) =>
        setCounts({
          pendiente: tickets.filter((t) => t.status === "pendiente").length,
          aprobado: tickets.filter((t) => t.status === "aprobado").length,
          rechazado: tickets.filter((t) => t.status === "rechazado").length,
        })
      )
      .catch(() => setFallo(true));
  }, []);

  useEffect(() => {
    cargar();
  }, [cargar]);

  const hasCycle = creator && creator.cycle_amount != null;
  const spent = hasCycle ? creator.cycle_spent || 0 : 0;
  const amount = hasCycle ? creator.cycle_amount || 0 : 0;
  const remaining = hasCycle ? creator.cycle_remaining || 0 : 0;
  const pct = amount > 0 ? Math.min((spent / amount) * 100, 100) : 0;
  const barColor =
    remaining <= 0 ? "var(--go-error)" : pct >= 75 ? "var(--go-warning)" : "var(--go-success)";

  return (
    <section className="space-y-3" aria-label="Mi presupuesto">
      <div className="go-card">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="go-eyebrow">Mi presupuesto</span>
          {hasCycle && (
            <span className="go-badge go-badge-warning">
              Ciclo {creator.cycle_period === "semanal" ? "semanal" : "mensual"}
              {creator.cycle_end_date ? ` · termina el ${formatDateShort(creator.cycle_end_date)}` : ""}
            </span>
          )}
        </div>

        {hasCycle ? (
          <>
            <div className="mt-4 grid grid-cols-1 gap-3 min-[420px]:grid-cols-3">
              {[
                { label: "Disponible", value: remaining, color: remaining <= 0 ? "var(--go-error)" : "var(--go-success)" },
                { label: "Gastado", value: spent, color: "var(--go-text-primary)" },
                { label: "Asignado", value: amount, color: "var(--go-text-primary)" },
              ].map((c) => (
                <div key={c.label} className="flex min-w-0 items-baseline justify-between gap-3 min-[420px]:block">
                  <p className="font-body text-xs" style={{ color: "var(--go-text-secondary)" }}>
                    {c.label}
                  </p>
                  <p className="break-words font-mono text-base font-semibold sm:text-xl" style={{ color: c.color }}>
                    {formatMXN(c.value)}
                  </p>
                </div>
              ))}
            </div>

            <div className="mt-4">
              <div className="h-2.5 w-full overflow-hidden rounded-full" style={{ background: "var(--go-surface-sunken)" }}>
                <div className="h-full rounded-full transition-all duration-500" style={{ width: `${pct}%`, background: barColor }} />
              </div>
              <p className="mt-1.5 font-body text-xs" style={{ color: "var(--go-text-secondary)" }}>
                {pct.toFixed(0)}% del ciclo utilizado
              </p>
            </div>
          </>
        ) : (
          <p className="mt-3 font-body text-sm" style={{ color: "var(--go-text-secondary)" }}>
            Aún no tienes un ciclo de presupuesto asignado. Contacta a tu administrador.
          </p>
        )}
      </div>

      {fallo && (
        <p role="alert" className="font-body text-sm" style={{ color: "var(--go-error)" }}>
          No se pudieron cargar tus tickets.{" "}
          <button type="button" onClick={cargar} className="underline">
            Reintentar
          </button>
        </p>
      )}
      {counts && (
        <div className="grid grid-cols-3 gap-2 sm:gap-3">
          {[
            { label: "Pendientes", value: counts.pendiente, punto: "var(--go-warning)" },
            { label: "Aprobados", value: counts.aprobado, punto: "var(--go-success)" },
            { label: "Rechazados", value: counts.rechazado, punto: "var(--go-error)" },
          ].map((c) => (
            <div key={c.label} className="go-card go-alzable flex min-w-0 flex-col items-center !p-3">
              <span className="font-mono text-2xl font-semibold" style={{ color: "var(--go-text-primary)" }}>
                {c.value}
              </span>
              <span className="flex items-center gap-1.5 font-body text-xs" style={{ color: "var(--go-text-secondary)" }}>
                <span aria-hidden="true" className="h-2 w-2 shrink-0 rounded-full" style={{ background: c.punto }} />
                {c.label}
              </span>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

/**
 * Portada: las acciones principales y lo pendiente de cada quien, y debajo los
 * accesos. `cargando` y `fallo` vienen de la carga del layout: mientras no haya
 * datos no se afirma que no hay tickets por validar.
 */
export default function HomePage({
  creators = [],
  onNewTicket,
  ticketsPendientes = 0,
  puedeValidar = false,
  cargando = false,
  fallo = false,
  onReintentar,
}) {
  usePageTitle("Inicio");
  const { user } = useAuth();
  const { puede } = usePermisos();
  const equipos = usePendientesEquipos();
  const isCreator = user?.role === "creador";
  const myCreator = isCreator ? creators.find((c) => c.id === user.creator_id) || creators[0] || null : null;
  const sinDatos = cargando || fallo;

  const items = ordenarPendientes([
    ...pendientesDeTickets({ user, ticketsPendientes: sinDatos ? null : ticketsPendientes }),
    ...(equipos.activo ? pendientesDeEquipos({ user, puede, ...equipos }) : []),
  ]);

  const errores = [];
  if (fallo && (puedeValidar || isCreator)) {
    errores.push({ mensaje: "No se pudieron cargar los datos de Presupuestos.", onReintentar });
  }
  if (equipos.error) errores.push({ mensaje: equipos.error, onReintentar: equipos.recargar });

  const acciones = accionesDeInicio({ user, puede });
  let tarjetas = tarjetasDePresupuestos(user);
  if (tarjetas.length === 0 && equipos.activo) tarjetas = [TARJETA_EQUIPOS];
  const sinModulos = acciones.length === 0 && tarjetas.length === 0;

  return (
    <div className="go-pagina">
      <Saludo
        nombre={user?.full_name}
        subtitulo={sinModulos ? null : "Control de Presupuestos"}
        acciones={acciones.length > 0 ? <Acciones acciones={acciones} onTicket={onNewTicket} /> : null}
      />
      {sinModulos ? (
        <p className="go-card font-body text-sm" style={{ color: "var(--go-text-secondary)" }}>
          Tu cuenta todavía no tiene módulos asignados. Pide acceso a un administrador.
        </p>
      ) : (
        <Pendientes items={items} cargando={equipos.cargando || (puedeValidar && cargando)} errores={errores} />
      )}
      {isCreator && !sinDatos && <MiPresupuesto creator={myCreator} />}
      {tarjetas.length > 0 && (
        <nav aria-label="Accesos" className="go-cascada grid grid-cols-1 gap-3 sm:grid-cols-2">
          {tarjetas.map((s) => (
            <SectionCard key={s.to} {...s} />
          ))}
        </nav>
      )}
    </div>
  );
}

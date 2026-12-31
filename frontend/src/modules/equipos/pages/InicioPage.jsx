import { Link } from "react-router-dom";
import { SectionCard, usePageTitle } from "@/design";
import { useAuth } from "@/context/AuthContext";
import { Acciones, Pendientes, Saludo } from "@/shell/inicio/Portada";
import {
  ordenarPendientes,
  pendientesDeEquipos,
  requiereAtencion,
  tarjetasDeEquipos,
} from "@/shell/inicio/logica";
import { usePendientesEquipos } from "@/shell/inicio/usePendientesEquipos";
import { usePermisos } from "../permisos/usePermisos";

const MAXIMO_EN_LISTA = 8;

/**
 * Inicio de Equipos: la acción principal, los pendientes y los mismos accesos
 * que muestra el menú. «Requiere atención» sale del listado de préstamos, que el
 * servidor acota a lo que la persona puede ver (el resumen del dashboard trae
 * los de todos). El contenido analítico vive en DashboardEquiposPage.
 */
export default function InicioPage() {
  usePageTitle("Equipos");
  const { user } = useAuth();
  const { puede } = usePermisos();
  const equipos = usePendientesEquipos();

  const items = equipos.activo ? ordenarPendientes(pendientesDeEquipos({ user, puede, ...equipos })) : [];
  const atencion = requiereAtencion(equipos.loans);
  const tarjetas = tarjetasDeEquipos(user, puede);
  const acciones = puede("equipos_prestamos", "solicitar")
    ? [{ id: "prestamo", label: "Nuevo préstamo", to: "/equipos/nuevo" }]
    : [];

  return (
    <div className="go-pagina">
      <Saludo
        nombre={user?.full_name}
        subtitulo="Control de Equipos"
        acciones={acciones.length > 0 ? <Acciones acciones={acciones} /> : null}
      />
      <Pendientes
        items={items}
        cargando={equipos.cargando}
        errores={equipos.error ? [{ mensaje: equipos.error, onReintentar: equipos.recargar }] : []}
      />

      {atencion.length > 0 && (
        <section className="go-card !p-4 sm:!p-6" aria-labelledby="inicio-atencion">
          <h2
            id="inicio-atencion"
            className="mb-2 font-display text-sm font-bold uppercase tracking-[0.08em]"
            style={{ color: "var(--go-text-primary)" }}
          >
            Requiere atención
          </h2>
          <ul className="flex flex-col divide-y" style={{ borderColor: "var(--go-border)" }}>
            {atencion.slice(0, MAXIMO_EN_LISTA).map((l) => (
              <li key={l.id} className="py-2" style={{ borderColor: "var(--go-border)" }}>
                <Link
                  to={`/equipos/prestamo/${l.folio}`}
                  className="flex min-h-[44px] flex-col justify-center gap-1 font-body text-sm transition-colors hover:!text-[var(--go-orange)] sm:flex-row sm:items-center sm:justify-between sm:gap-3"
                  style={{ color: "var(--go-text-primary)" }}
                >
                  <span className="min-w-0 break-words">
                    <span className="font-mono font-semibold" style={{ color: "var(--go-orange)" }}>
                      {l.folio}
                    </span>{" "}
                    — {l.motivoAtencion} ({l.responsable?.nombre || "sin responsable"})
                  </span>
                  <span className="min-w-0 break-words text-xs sm:text-right" style={{ color: "var(--go-text-secondary)" }}>
                    {(l.equipos || []).join(", ")}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
          {atencion.length > MAXIMO_EN_LISTA && (
            <p className="pt-2 font-body text-xs" style={{ color: "var(--go-text-secondary)" }}>
              Y {atencion.length - MAXIMO_EN_LISTA} más en Historial.
            </p>
          )}
        </section>
      )}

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

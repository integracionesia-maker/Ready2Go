/**
 * Piezas comunes de las portadas de Presupuestos y Equipos: saludo, acciones
 * principales y pendientes. El saludo y las acciones van en la tarjeta de
 * título; los pendientes, en el panel de contenido.
 */
import { Link } from "react-router-dom";
import { SkeletonShimmer } from "@/design";
import { primerNombre, saludoDe } from "./logica";
import { CabeceraDePagina } from "@/shell/pagina/MarcoDePagina";

// El tono va en el borde y el fondo; el número usa siempre el color de texto
// (ámbar sobre claro no alcanza contraste).
const TONOS = {
  urgente: { borde: "var(--go-error)", fondo: "rgba(229,62,62,0.14)" },
  aviso: { borde: "var(--go-warning)", fondo: "rgba(236,153,34,0.14)" },
  neutro: { borde: "var(--go-border)", fondo: "var(--go-surface-sunken)" },
};

export function Saludo({ nombre, subtitulo, acciones }) {
  const ahora = new Date();
  const primero = primerNombre(nombre);
  const fecha = ahora.toLocaleDateString("es-MX", { weekday: "long", day: "numeric", month: "long" });
  return (
    <CabeceraDePagina
      sobretitulo={fecha}
      titulo={`${saludoDe(ahora.getHours())}${primero ? `, ${primero}` : ""}`}
      subtitulo={subtitulo}
      acciones={acciones}
    />
  );
}

/** La primera acción es la destacada; en móvil van apiladas a todo el ancho. */
export function Acciones({ acciones, onTicket }) {
  if (acciones.length === 0) return null;
  return (
    <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:flex-wrap sm:justify-end" data-testid="inicio-acciones">
      {acciones.map((a, i) => {
        const clase = `${i === 0 ? "btn-go" : "btn-go-ghost"} w-full justify-center sm:w-auto`;
        const contenido = (
          <>
            <svg aria-hidden="true" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
            </svg>
            {a.label}
          </>
        );
        return a.accion === "ticket" ? (
          <button key={a.id} type="button" onClick={onTicket} className={clase}>
            {contenido}
          </button>
        ) : (
          <Link key={a.id} to={a.to} className={clase}>
            {contenido}
          </Link>
        );
      })}
    </div>
  );
}

/** `errores`: [{ mensaje, onReintentar }]. «No tienes pendientes» solo se dice
 * cuando de verdad se revisó todo. */
export function Pendientes({ items, cargando = false, errores = [] }) {
  return (
    <section aria-labelledby="inicio-pendientes" className="space-y-3" data-testid="inicio-pendientes">
      <h2
        id="inicio-pendientes"
        className="font-display text-sm font-bold uppercase tracking-[0.08em]"
        style={{ color: "var(--go-text-primary)" }}
      >
        Pendientes
      </h2>

      {errores.map((e) => (
        <div
          key={e.mensaje}
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-go border px-4 py-3 font-body text-sm"
          style={{ background: "rgba(229,62,62,0.08)", borderColor: "rgba(229,62,62,0.25)", color: "var(--go-error)" }}
        >
          <span className="min-w-0 break-words">{e.mensaje}</span>
          <button type="button" onClick={e.onReintentar} className="btn-go-ghost">
            Reintentar
          </button>
        </div>
      ))}

      {cargando && <SkeletonShimmer className="h-16 w-full" />}

      {!cargando && items.length === 0 && errores.length === 0 && (
        <p className="go-card font-body text-sm" style={{ color: "var(--go-text-secondary)" }}>
          No tienes pendientes.
        </p>
      )}

      {items.length > 0 && (
        <ul className="go-cascada grid grid-cols-1 gap-3 md:grid-cols-2">
          {items.map((p) => {
            const tono = TONOS[p.tono] || TONOS.neutro;
            return (
              <li key={p.id} className="min-w-0">
                <Link
                  to={p.to}
                  data-testid={`pendiente-${p.id}`}
                  className="go-card flex h-full min-h-[64px] items-center gap-4 !p-4 transition-colors hover:!border-[var(--go-orange)]"
                >
                  <span
                    className="flex h-11 min-w-[2.75rem] shrink-0 items-center justify-center rounded-go border px-2 font-mono text-lg font-semibold"
                    style={{ color: "var(--go-text-primary)", background: tono.fondo, borderColor: tono.borde }}
                  >
                    {p.cantidad}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-display text-sm font-bold" style={{ color: "var(--go-text-primary)" }}>
                      {p.titulo}
                    </span>
                    <span className="block break-words font-body text-xs" style={{ color: "var(--go-text-secondary)" }}>
                      {p.detalle}
                    </span>
                  </span>
                  <span aria-hidden="true" style={{ color: "var(--go-text-secondary)" }}>
                    ›
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

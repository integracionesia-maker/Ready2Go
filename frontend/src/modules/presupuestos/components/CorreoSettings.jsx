import { useCallback, useEffect, useMemo, useState } from "react";
import { fetchCorreo, fetchCorreoMensajes, retryCorreoMensaje, saveCorreo, sendCorreoPrueba } from "@/api";
import { useAuth } from "@/context/AuthContext";
import { EmptyState, RowActions, SkeletonShimmer, useToast } from "@/design";

const MODOS = [
  { key: "simulado", nombre: "Simulado", texto: "No sale ningún correo; solo queda anotado en la bandeja." },
  { key: "prueba", nombre: "Prueba", texto: "Solo llega a las direcciones de la lista de prueba." },
  { key: "produccion", nombre: "Producción", texto: "Los avisos llegan a sus destinatarios reales." },
];

const BADGE_MODO = { simulado: "go-badge-neutral", prueba: "go-badge-warning", produccion: "go-badge-success" };

const ESTADOS = {
  pendiente: { nombre: "En cola", clase: "go-badge-warning" },
  en_curso: { nombre: "Enviando", clase: "go-badge-warning" },
  enviado: { nombre: "Enviado", clase: "go-badge-success" },
  error: { nombre: "Error", clase: "go-badge-error" },
  simulado: { nombre: "Simulado", clase: "go-badge-neutral" },
  omitido: { nombre: "Omitido", clase: "go-badge-neutral" },
};

const POR_PAGINA = 15;
const ICONO_REINTENTAR = "M4 4v5h5M20 20v-5h-5M5.6 15A7 7 0 0018 17.5M18.4 9A7 7 0 006 6.5";

const separar = (texto) => texto.split(/[\s,;]+/).filter(Boolean);

function aFormulario(cfg) {
  return {
    api_key: "",
    remitente: cfg.remitente,
    nombre_remitente: cfg.nombre_remitente,
    responder_a: cfg.responder_a,
    copia_oculta: cfg.copia_oculta,
    url_publica: cfg.url_publica,
    modo: cfg.modo,
    permitidos: cfg.permitidos.join("\n"),
    avisos_tickets: cfg.avisos_tickets.join("\n"),
    avisos_apagados: cfg.avisos.filter((a) => !a.encendido).map((a) => a.clave),
  };
}

function aCambios(form) {
  const { api_key: key, permitidos, avisos_tickets: tickets, ...resto } = form;
  return {
    ...resto,
    ...(key.trim() ? { api_key: key.trim() } : {}),
    permitidos: separar(permitidos),
    avisos_tickets: separar(tickets),
  };
}

const fechaCorta = (iso) =>
  iso ? new Date(iso).toLocaleString("es-MX", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" }) : "—";

function Aviso({ tono = "warning", children }) {
  const rgb = { warning: "245,158,11", error: "229,62,62", success: "0,163,110" }[tono];
  return (
    <div
      role={tono === "error" ? "alert" : "status"}
      className="rounded-go border px-4 py-3 font-body text-sm"
      style={{ background: `rgba(${rgb},0.08)`, borderColor: `rgba(${rgb},0.28)`, color: "var(--go-text-primary)" }}
    >
      {children}
    </div>
  );
}

function Campo({ id, etiqueta, ayuda, children }) {
  return (
    <div>
      <label htmlFor={id} className="go-eyebrow mb-1.5 block">
        {etiqueta}
      </label>
      {children}
      {ayuda && (
        <p className="mt-1 font-body text-xs" style={{ color: "var(--go-text-secondary)" }}>
          {ayuda}
        </p>
      )}
    </div>
  );
}

function Seccion({ titulo, texto, children }) {
  return (
    <section className="go-card space-y-4">
      <div>
        <h3 className="font-display text-sm font-bold uppercase tracking-[0.08em]" style={{ color: "var(--go-text-primary)" }}>
          {titulo}
        </h3>
        {texto && (
          <p className="mt-1 font-body text-sm" style={{ color: "var(--go-text-secondary)" }}>
            {texto}
          </p>
        )}
      </div>
      {children}
    </section>
  );
}

function Bandeja({ nombres, version }) {
  const toast = useToast();
  const [datos, setDatos] = useState(null);
  const [error, setError] = useState(null);
  const [estado, setEstado] = useState("");
  const [limite, setLimite] = useState(POR_PAGINA);

  const cargar = useCallback(() => {
    setError(null);
    return fetchCorreoMensajes({ estado, limit: limite })
      .then(setDatos)
      .catch((err) => setError(err.message));
  }, [estado, limite]);

  useEffect(() => {
    cargar();
  }, [cargar, version]);

  const reintentar = async (id) => {
    try {
      await retryCorreoMensaje(id);
      toast.push({ tone: "success", title: "Mensaje de nuevo en cola" });
      cargar();
    } catch (err) {
      toast.push({ tone: "error", title: err.message });
    }
  };

  const resumen = datos?.resumen || {};

  return (
    <Seccion titulo="Bandeja de salida" texto="Los últimos correos. Las direcciones se muestran recortadas y el contenido no se guarda a la vista.">
      <div className="flex flex-wrap items-center gap-2">
        {Object.entries(ESTADOS).map(([key, e]) =>
          resumen[key] ? (
            <span key={key} className={`go-badge ${e.clase}`}>
              {e.nombre}: {resumen[key]}
            </span>
          ) : null
        )}
        <div className="ml-auto flex items-center gap-2">
          <select
            aria-label="Filtrar por estado"
            value={estado}
            onChange={(e) => {
              setEstado(e.target.value);
              setLimite(POR_PAGINA);
            }}
            className="go-select w-auto"
          >
            <option value="">Todos</option>
            {Object.entries(ESTADOS).map(([key, e]) => (
              <option key={key} value={key}>
                {e.nombre}
              </option>
            ))}
          </select>
          <button type="button" onClick={cargar} className="btn-go-ghost text-xs">
            Actualizar
          </button>
        </div>
      </div>

      {error && <Aviso tono="error">{error}</Aviso>}
      {!datos && !error && <SkeletonShimmer className="h-32 w-full" />}
      {datos && datos.items.length === 0 && (
        <EmptyState title="Sin correos todavía" message="Aquí aparecerán los avisos conforme se generen." />
      )}
      {datos && datos.items.length > 0 && (
        <div className="go-table-scroll-wrapper">
          <div className="go-table-scroll overflow-x-auto">
            <table className="go-table min-w-[640px]">
              <thead>
                <tr>
                  <th>Fecha</th>
                  <th>Correo</th>
                  <th>Para</th>
                  <th>Estado</th>
                  <th aria-label="Acciones" />
                </tr>
              </thead>
              <tbody>
                {datos.items.map((m) => {
                  const e = ESTADOS[m.estado] || ESTADOS.omitido;
                  return (
                    <tr key={m.id}>
                      <td className="num whitespace-nowrap text-xs">{fechaCorta(m.creado_en)}</td>
                      <td>
                        <div className="font-semibold">{m.asunto}</div>
                        <div className="text-xs" style={{ color: "var(--go-text-secondary)" }}>
                          {nombres[m.aviso] || "Correo de prueba"}
                        </div>
                        {m.error && (
                          <div className="mt-1 text-xs" style={{ color: m.estado === "error" ? "var(--go-error)" : "var(--go-text-secondary)" }}>
                            {m.error}
                          </div>
                        )}
                      </td>
                      <td className="num text-xs">{m.destinatario}</td>
                      <td>
                        <span className={`go-badge ${e.clase}`}>{e.nombre}</span>
                      </td>
                      <td>
                        <RowActions
                          actions={[
                            m.reintentable && {
                              key: "reintentar",
                              label: "Reintentar",
                              icon: ICONO_REINTENTAR,
                              onClick: () => reintentar(m.id),
                            },
                          ]}
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
      {datos && datos.total > datos.items.length && limite < 100 && (
        <button type="button" onClick={() => setLimite((v) => Math.min(100, v + POR_PAGINA))} className="btn-go-ghost text-xs">
          Ver más ({datos.total - datos.items.length} restantes)
        </button>
      )}
    </Seccion>
  );
}

/** Administración del Sistema → Correo (solo superadmin). */
export default function CorreoSettings() {
  const toast = useToast();
  const { user } = useAuth();
  const [cfg, setCfg] = useState(null);
  const [form, setForm] = useState(null);
  const [error, setError] = useState(null);
  const [guardando, setGuardando] = useState(false);
  const [quitando, setQuitando] = useState(false);
  const [destino, setDestino] = useState(user?.email || "");
  const [prueba, setPrueba] = useState({ enviando: false, resultado: null });
  const [version, setVersion] = useState(0);

  const aplicar = (datos) => {
    setCfg(datos);
    setForm(aFormulario(datos));
  };

  useEffect(() => {
    fetchCorreo()
      .then(aplicar)
      .catch((err) => setError(err.message));
  }, []);

  const hayCambios = useMemo(() => cfg && form && JSON.stringify(form) !== JSON.stringify(aFormulario(cfg)), [cfg, form]);

  if (!cfg || !form) {
    return error ? <Aviso tono="error">{error}</Aviso> : <SkeletonShimmer className="h-64 w-full" />;
  }

  const poner = (campo) => (e) => setForm((f) => ({ ...f, [campo]: e.target.value }));

  const alternar = (clave) =>
    setForm((f) => ({
      ...f,
      avisos_apagados: f.avisos_apagados.includes(clave)
        ? f.avisos_apagados.filter((c) => c !== clave)
        : [...f.avisos_apagados, clave].sort(),
    }));

  const guardar = async (e) => {
    e.preventDefault();
    setGuardando(true);
    setError(null);
    try {
      aplicar(await saveCorreo(aCambios(form)));
      toast.push({ tone: "success", title: "Configuración de correo guardada" });
    } catch (err) {
      setError(err.message);
    } finally {
      setGuardando(false);
    }
  };

  const quitarLlave = async () => {
    setError(null);
    try {
      aplicar(await saveCorreo({ quitar_api_key: true }));
      toast.push({ tone: "success", title: "API key quitada" });
    } catch (err) {
      setError(err.message);
    } finally {
      setQuitando(false);
    }
  };

  const probar = async () => {
    setPrueba({ enviando: true, resultado: null });
    try {
      const r = await sendCorreoPrueba(destino.trim());
      setPrueba({
        enviando: false,
        resultado: r.enviado
          ? { tono: "success", texto: `Correo de prueba enviado a ${destino.trim()}. Revisa tu bandeja (y la de spam).` }
          : { tono: "error", texto: r.detalle },
      });
    } catch (err) {
      setPrueba({ enviando: false, resultado: { tono: "error", texto: err.message } });
    }
    setVersion((v) => v + 1);
  };

  const grupos = [...new Set(cfg.avisos.map((a) => a.grupo))];
  const nombres = Object.fromEntries(cfg.avisos.map((a) => [a.clave, a.nombre]));
  const modoEfectivo = MODOS.find((m) => m.key === cfg.modo_efectivo);
  const listoParaProbar = cfg.tiene_key && cfg.remitente && !cfg.es_qa;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-3">
        <h2 className="font-display text-lg font-bold uppercase tracking-[0.06em]" style={{ color: "var(--go-text-primary)" }}>
          Correo
        </h2>
        <span className={`go-badge ${BADGE_MODO[cfg.modo_efectivo]}`} data-testid="correo-modo">
          Entregando en: {modoEfectivo?.nombre}
        </span>
      </div>

      {cfg.motivo_modo && <Aviso>{cfg.motivo_modo}</Aviso>}
      {cfg.key_ilegible && (
        <Aviso tono="error">La API key guardada ya no se puede leer (cambió el secreto del servidor). Vuelve a capturarla.</Aviso>
      )}

      <form onSubmit={guardar} className="space-y-5">
        <Seccion titulo="Conexión con Resend" texto="El remitente debe pertenecer a un dominio verificado en tu cuenta de Resend.">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <Campo
                id="correo-key"
                etiqueta="API key de Resend"
                ayuda={
                  cfg.tiene_key
                    ? `Hay una llave activa (${cfg.origen_key === "pantalla" ? "guardada aquí" : "viene del servidor"}), termina en ${cfg.key_terminacion}. Déjalo en blanco para conservarla.`
                    : "Se guarda cifrada y no se vuelve a mostrar."
                }
              >
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    id="correo-key"
                    name="resend-api-key"
                    type="password"
                    autoComplete="new-password"
                    spellCheck={false}
                    value={form.api_key}
                    onChange={poner("api_key")}
                    placeholder={cfg.tiene_key ? "••••••••••••••••" : "re_…"}
                    className="go-input min-w-0 flex-1 font-mono"
                  />
                  {cfg.origen_key === "pantalla" && !quitando && (
                    <button type="button" onClick={() => setQuitando(true)} className="btn-go-ghost text-xs">
                      Quitar
                    </button>
                  )}
                  {quitando && (
                    <>
                      <button type="button" onClick={quitarLlave} className="btn-go text-xs">
                        Sí, quitar la llave
                      </button>
                      <button type="button" onClick={() => setQuitando(false)} className="btn-go-ghost text-xs">
                        Cancelar
                      </button>
                    </>
                  )}
                </div>
              </Campo>
            </div>
            <Campo id="correo-remitente" etiqueta="Dirección remitente">
              <input id="correo-remitente" type="email" value={form.remitente} onChange={poner("remitente")} placeholder="avisos@tudominio.mx" className="go-input" />
            </Campo>
            <Campo id="correo-nombre" etiqueta="Nombre del remitente">
              <input id="correo-nombre" value={form.nombre_remitente} onChange={poner("nombre_remitente")} maxLength={80} placeholder="GOCreate" className="go-input" />
            </Campo>
            <Campo id="correo-responder" etiqueta="Responder a (opcional)">
              <input id="correo-responder" type="email" value={form.responder_a} onChange={poner("responder_a")} className="go-input" />
            </Campo>
            <Campo id="correo-copia" etiqueta="Copia oculta (opcional)" ayuda="Nunca se aplica a los correos que llevan contraseña.">
              <input id="correo-copia" type="email" value={form.copia_oculta} onChange={poner("copia_oculta")} className="go-input" />
            </Campo>
            <div className="sm:col-span-2">
              <Campo id="correo-url" etiqueta="Dirección de la app" ayuda="A dónde apuntan los botones de los correos.">
                <input id="correo-url" type="url" value={form.url_publica} onChange={poner("url_publica")} placeholder="https://gocreate.mx" className="go-input" />
              </Campo>
            </div>
          </div>
        </Seccion>

        <Seccion titulo="Modo de entrega">
          <div className="grid gap-3 sm:grid-cols-3" role="radiogroup" aria-label="Modo de entrega">
            {MODOS.map((m) => {
              const activo = form.modo === m.key;
              return (
                <label
                  key={m.key}
                  className="cursor-pointer rounded-go border p-3"
                  style={{
                    borderColor: activo ? "var(--go-orange)" : "var(--go-border)",
                    background: activo ? "var(--go-orange-tint)" : "transparent",
                  }}
                >
                  <span className="flex items-center gap-2 font-display text-sm font-semibold" style={{ color: "var(--go-text-primary)" }}>
                    <input type="radio" name="modo" value={m.key} checked={activo} onChange={poner("modo")} style={{ accentColor: "var(--go-orange)" }} />
                    {m.nombre}
                  </span>
                  <span className="mt-1 block font-body text-xs" style={{ color: "var(--go-text-secondary)" }}>
                    {m.texto}
                  </span>
                </label>
              );
            })}
          </div>
          <Campo id="correo-permitidos" etiqueta="Lista de prueba" ayuda="Una dirección por renglón. Solo se usa en modo prueba.">
            <textarea id="correo-permitidos" rows={3} value={form.permitidos} onChange={poner("permitidos")} className="go-input font-mono" />
          </Campo>
        </Seccion>

        <Seccion titulo="Avisos" texto="Apaga los que no quieras que salgan.">
          {grupos.map((grupo) => (
            <div key={grupo} className="space-y-2">
              <p className="go-eyebrow">{grupo}</p>
              {cfg.avisos
                .filter((a) => a.grupo === grupo)
                .map((a) => (
                  <label key={a.clave} className="flex cursor-pointer items-start gap-3 rounded-go border px-3 py-2.5" style={{ borderColor: "var(--go-border)" }}>
                    <input
                      type="checkbox"
                      checked={!form.avisos_apagados.includes(a.clave)}
                      onChange={() => alternar(a.clave)}
                      className="mt-1 h-4 w-4 flex-shrink-0"
                      style={{ accentColor: "var(--go-orange)" }}
                    />
                    <span>
                      <span className="block font-body text-sm font-semibold" style={{ color: "var(--go-text-primary)" }}>
                        {a.nombre}
                      </span>
                      <span className="block font-body text-xs" style={{ color: "var(--go-text-secondary)" }}>
                        {a.destino}
                      </span>
                    </span>
                  </label>
                ))}
              {grupo === "Control de Equipos" && (
                <p className="font-body text-xs" style={{ color: "var(--go-text-secondary)" }}>
                  Titular de la firma: <strong>{cfg.titular_firma || "nadie asignado"}</strong> · Personas con el paquete de aprobación de equipos:{" "}
                  <strong>{cfg.aprobadores_equipo}</strong>. Se cambian en Asignaciones.
                </p>
              )}
              {grupo === "Presupuestos" && (
                <Campo
                  id="correo-tickets"
                  etiqueta="Quién recibe los tickets por validar"
                  ayuda={
                    cfg.destinatarios_tickets.length
                      ? `Hoy llegan a: ${cfg.destinatarios_tickets.join(", ")}`
                      : "Hoy no llegan a nadie: escribe aquí las direcciones o asigna el paquete de aprobación de presupuestos."
                  }
                >
                  <textarea id="correo-tickets" rows={3} value={form.avisos_tickets} onChange={poner("avisos_tickets")} placeholder="Una dirección por renglón" className="go-input font-mono" />
                </Campo>
              )}
            </div>
          ))}
        </Seccion>

        {error && <Aviso tono="error">{error}</Aviso>}

        <div className="flex flex-wrap items-center justify-end gap-3">
          {hayCambios && (
            <span className="font-body text-xs" style={{ color: "var(--go-text-secondary)" }}>
              Hay cambios sin guardar
            </span>
          )}
          <button type="button" onClick={() => setForm(aFormulario(cfg))} disabled={!hayCambios || guardando} className="btn-go-ghost">
            Descartar
          </button>
          <button type="submit" disabled={!hayCambios || guardando} className="btn-go">
            {guardando ? "Guardando..." : "Guardar"}
          </button>
        </div>
      </form>

      <Seccion titulo="Correo de prueba" texto="Sale en el momento, con el diseño real y la configuración guardada, sin importar el modo.">
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="email"
            aria-label="Dirección para la prueba"
            value={destino}
            onChange={(e) => setDestino(e.target.value)}
            placeholder="tu@correo.com"
            className="go-input min-w-0 flex-1"
          />
          <button type="button" onClick={probar} disabled={!listoParaProbar || hayCambios || !destino.trim() || prueba.enviando} className="btn-go">
            {prueba.enviando ? "Enviando..." : "Enviar prueba"}
          </button>
        </div>
        {!listoParaProbar && (
          <p className="font-body text-xs" style={{ color: "var(--go-text-secondary)" }}>
            {cfg.es_qa ? "El entorno QA no envía correo." : "Guarda primero la API key y la dirección remitente."}
          </p>
        )}
        {prueba.resultado && <Aviso tono={prueba.resultado.tono}>{prueba.resultado.texto}</Aviso>}
      </Seccion>

      <Bandeja nombres={nombres} version={version} />
    </div>
  );
}

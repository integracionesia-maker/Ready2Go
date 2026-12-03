import { useState } from "react";
import { Link } from "react-router-dom";
import { usePageTitle } from "@/design";
import { equipoActual, estaInstalada, instalar, useInstalacion } from "./instalacion";

const ICONOS = {
  compartir: "M12 15V4m0 0L8 8m4-4l4 4M5 12v6a2 2 0 002 2h10a2 2 0 002-2v-6",
  agregar: "M12 8v8m-4-4h8M5 4h14a1 1 0 011 1v14a1 1 0 01-1 1H5a1 1 0 01-1-1V5a1 1 0 011-1z",
  menu: "M12 6h.01M12 12h.01M12 18h.01",
  copiar: "M9 9h10v10a1 1 0 01-1 1H9a1 1 0 01-1-1V10a1 1 0 011-1zM5 15H4a1 1 0 01-1-1V4a1 1 0 011-1h10a1 1 0 011 1v1",
  descargar: "M12 4v11m0 0l-4-4m4 4l4-4M5 19h14",
};

const GUIAS = {
  iphone: {
    titulo: "En tu iPhone o iPad",
    pasos: [
      { texto: <>Toca <strong>Compartir</strong>. Si no lo ves, está dentro del botón «…».</>, icono: ICONOS.compartir },
      { texto: <>Baja y elige <strong>Agregar a inicio</strong>.</>, icono: ICONOS.agregar },
      { texto: <>Toca <strong>Agregar</strong>. GOCreate queda en tu pantalla de inicio.</> },
    ],
  },
  "iphone-visor": {
    titulo: "Ábrela en Safari",
    pasos: [
      { texto: <>Copia el enlace de abajo.</>, icono: ICONOS.copiar },
      { texto: <>Abre <strong>Safari</strong> y pégalo.</> },
      { texto: <>Sigue los pasos que verás ahí.</> },
    ],
  },
  android: {
    titulo: "En tu Android",
    pasos: [
      { texto: <>Abre el menú del navegador.</>, icono: ICONOS.menu },
      { texto: <>Elige <strong>Instalar app</strong> o <strong>Agregar a la pantalla principal</strong>.</> },
      { texto: <>Confirma. GOCreate queda junto a tus demás aplicaciones.</> },
    ],
  },
  "android-visor": {
    titulo: "Ábrela en Chrome",
    pasos: [
      { texto: <>Copia el enlace de abajo.</>, icono: ICONOS.copiar },
      { texto: <>Abre <strong>Chrome</strong> y pégalo.</> },
      { texto: <>Sigue los pasos que verás ahí.</> },
    ],
  },
  "mac-safari": {
    titulo: "En tu Mac, con Safari",
    pasos: [
      { texto: <>En la barra de arriba abre el menú <strong>Archivo</strong>.</> },
      { texto: <>Elige <strong>Agregar al Dock</strong>.</> },
      { texto: <>Confirma. Si no aparece esa opción, abre GOCreate en <strong>Chrome</strong>.</> },
    ],
  },
  firefox: {
    titulo: "Usa Chrome o Edge",
    pasos: [
      { texto: <>Firefox no siempre permite instalar. Copia el enlace de abajo.</>, icono: ICONOS.copiar },
      { texto: <>Ábrelo en <strong>Chrome</strong> o en <strong>Edge</strong>.</> },
      { texto: <>Sigue los pasos que verás ahí.</> },
    ],
  },
  computadora: {
    titulo: "En tu computadora, con Chrome o Edge",
    pasos: [
      { texto: <>Busca el ícono de <strong>instalar</strong> al final de la barra de direcciones.</>, icono: ICONOS.descargar },
      { texto: <>Si no lo ves, en el menú del navegador busca <strong>Instalar GOCreate</strong> o <strong>Instalar este sitio como aplicación</strong>.</>, icono: ICONOS.menu },
      { texto: <>Confirma. Si ya la habías instalado, ábrela desde las aplicaciones de tu equipo.</> },
    ],
  },
};

const SUAVE = { color: "var(--go-text-secondary)" };
const FUERTE = { color: "var(--go-text-primary)" };

/** El enlace de esta pantalla, para abrirla en otro equipo o en otro navegador. */
function EnlaceParaOtroEquipo() {
  const [copiado, setCopiado] = useState(false);
  const enlace = `${window.location.origin}/instalar`;

  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(enlace);
      setCopiado(true);
    } catch {
      setCopiado(false); // sin permiso de portapapeles el enlace sigue a la vista
    }
  };

  return (
    <div className="space-y-2 rounded-go-lg border p-3" style={{ borderColor: "var(--go-panel-border)" }}>
      <p className="font-body text-xs" style={SUAVE}>
        ¿La quieres en otro equipo? Abre este enlace desde él:
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <code className="min-w-0 flex-1 select-all break-all font-mono text-sm" style={FUERTE}>
          {enlace}
        </code>
        <button type="button" className="btn-go-ghost" onClick={copiar}>
          {copiado ? "Copiado" : "Copiar enlace"}
        </button>
      </div>
    </div>
  );
}

function Listo({ titulo, children }) {
  return (
    <div role="status" className="rounded-go-lg border p-4" style={{ borderColor: "var(--go-success)", background: "rgba(0,163,110,0.1)" }}>
      <p className="font-display text-sm font-bold" style={FUERTE}>{titulo}</p>
      <p className="font-body text-sm" style={SUAVE}>{children}</p>
    </div>
  );
}

/**
 * «Descargar aplicación». Es pública: se puede mandar el enlace `/instalar` para
 * abrirlo en el celular antes de entrar. Con el aviso del navegador hay un botón
 * que instala; donde no existe, los pasos del equipo desde el que se mira.
 */
export default function InstalarPage() {
  usePageTitle("Descargar aplicación");
  const { aviso, recienInstalada } = useInstalacion();
  const [rechazada, setRechazada] = useState(false);
  const equipo = equipoActual();
  const guia = GUIAS[equipo];
  const instalada = estaInstalada();

  const alInstalar = async () => {
    setRechazada(false);
    if ((await instalar()) === "rechazada") setRechazada(true);
  };

  return (
    <div className="min-h-screen px-4 py-8 sm:py-14">
      <main className="go-card mx-auto max-w-lg space-y-5 !p-6 sm:!p-8">
        <header className="flex items-center gap-4">
          <img src="/icon-192.png" alt="" width={72} height={72} className="h-[72px] w-[72px] shrink-0 rounded-[18px]" style={{ boxShadow: "var(--glass-rim)" }} />
          <div className="min-w-0">
            <h1 className="font-display text-xl font-bold uppercase tracking-[0.04em]" style={FUERTE}>
              Descargar aplicación
            </h1>
            <p className="font-body text-sm" style={SUAVE}>GOCreate · Grupo Ortiz</p>
          </div>
        </header>

        {instalada ? (
          <Listo titulo="Ya estás usando la aplicación">No hay nada más que hacer en este equipo.</Listo>
        ) : recienInstalada ? (
          <Listo titulo="GOCreate quedó instalada">Búscala con su ícono entre las aplicaciones de tu equipo.</Listo>
        ) : aviso ? (
          <>
            <p className="font-body text-sm" style={SUAVE}>Tenla en tu equipo, con su ícono y en su propia ventana.</p>
            <button type="button" className="btn-go min-h-[48px] w-full justify-center" onClick={alInstalar}>
              Instalar GOCreate
            </button>
          </>
        ) : (
          <section className="space-y-3" aria-label={guia.titulo}>
            <h2 className="font-display text-base font-bold" style={FUERTE}>{guia.titulo}</h2>
            <ol className="space-y-3">
              {guia.pasos.map(({ texto, icono }, indice) => (
                <li key={indice} className="flex items-start gap-3">
                  <span
                    aria-hidden="true"
                    className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full font-display text-sm font-bold"
                    style={{ background: "var(--go-activo-bg)", color: "var(--go-acento-texto)" }}
                  >
                    {indice + 1}
                  </span>
                  <span className="min-w-0 flex-1 pt-0.5 font-body text-sm" style={SUAVE}>
                    {texto}
                    {icono && (
                      <svg aria-hidden="true" className="ml-1.5 inline-block h-4 w-4 align-[-3px]" style={FUERTE} fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" d={icono} />
                      </svg>
                    )}
                  </span>
                </li>
              ))}
            </ol>
          </section>
        )}

        {rechazada && (
          <p role="status" className="font-body text-sm" style={SUAVE}>
            No se instaló. Puedes intentarlo otra vez desde esta pantalla.
          </p>
        )}

        {!instalada && <EnlaceParaOtroEquipo />}

        <p className="font-body text-xs" style={SUAVE}>
          Necesita internet y se actualiza sola. No guarda información de la plataforma en tu equipo.
          {equipo.startsWith("iphone") && " La primera vez que la abras en el iPhone te pedirá iniciar sesión."}
        </p>

        <Link to="/" className="inline-flex min-h-[44px] items-center gap-1.5 font-body text-sm font-semibold hover:underline" style={SUAVE}>
          <svg aria-hidden="true" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M10 19l-7-7m0 0l7-7m-7 7h18" />
          </svg>
          Volver a GOCreate
        </Link>
      </main>
    </div>
  );
}

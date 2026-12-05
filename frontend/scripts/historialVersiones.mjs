// Historial de versiones de GOCreate: se arma al compilar a partir de `CHANGELOG.md` y viaja como `historial-versiones.json` junto al build (`vite.config.js`). La app lo lee desde
// «Historial de versiones» (design/HistorialVersionesPanel.jsx). Está aparte de `vite.config.js` para poder probarlo solo (`historialVersiones.test.mjs`).
//
// Formato del CHANGELOG que se entiende: `## AAAA-MM-DD — Título`, y debajo, opcionalmente, secciones `### Agregado|Actualizado|Eliminado|Corregido|...` con viñetas `- texto`.
// Lo demás (párrafos sueltos, separadores `---`) se ignora. Los textos salen en texto plano: se quitan `**`, `` ` `` y la sintaxis de enlaces.

const ENCABEZADO = /^##\s+(\d{4}-\d{2}-\d{2})\s*[—–-]\s*(.+?)\s*$/;
const SECCION = /^###\s+(.+?)\s*$/;
const VINETA = /^[-*]\s+(.*)$/;

const MAX_ENTRADAS = 40;
const MAX_PUNTO = 400;

export function aTextoPlano(texto) {
  return String(texto ?? "")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1") // [texto](enlace) → texto
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/\s+/g, " ")
    .trim();
}

function recortar(texto) {
  return texto.length > MAX_PUNTO ? `${texto.slice(0, MAX_PUNTO - 1).trimEnd()}…` : texto;
}

/** Del texto de `CHANGELOG.md` a `[{ fecha, titulo, secciones: [{ nombre, puntos: [] }] }]`, de la más reciente a la más antigua tal como están en el archivo. */
export function parsearChangelog(markdown, maxEntradas = MAX_ENTRADAS) {
  const entradas = [];
  let entrada = null;
  let seccion = null;
  let punto = null; // la viñeta que sigue «abierta»: sus líneas de continuación (con sangría) se le suman

  for (const bruta of String(markdown ?? "").split(/\r?\n/)) {
    const linea = bruta.trimEnd();

    const encabezado = ENCABEZADO.exec(linea);
    if (encabezado) {
      if (entradas.length >= maxEntradas) break;
      entrada = { fecha: encabezado[1], titulo: aTextoPlano(encabezado[2]), secciones: [] };
      entradas.push(entrada);
      seccion = null;
      punto = null;
      continue;
    }
    if (!entrada) continue;

    const nueva = SECCION.exec(linea);
    if (nueva) {
      seccion = { nombre: aTextoPlano(nueva[1]), puntos: [] };
      entrada.secciones.push(seccion);
      punto = null;
      continue;
    }

    const vineta = VINETA.exec(linea);
    if (vineta) {
      if (!seccion) {
        // Viñetas sin `###` encima: van en una sección sin nombre.
        seccion = { nombre: "", puntos: [] };
        entrada.secciones.push(seccion);
      }
      punto = { texto: vineta[1] };
      seccion.puntos.push(punto);
      continue;
    }

    if (punto && /^\s{2,}\S/.test(bruta)) {
      punto.texto += ` ${linea.trim()}`;
      continue;
    }
    if (linea.trim() === "" || linea.startsWith("#") || /^---+$/.test(linea.trim())) punto = null;
  }

  return entradas.map((e) => ({
    ...e,
    secciones: e.secciones
      .map((s) => ({ nombre: s.nombre, puntos: s.puntos.map((p) => recortar(aTextoPlano(p.texto))).filter(Boolean) }))
      .filter((s) => s.puntos.length > 0),
  }));
}

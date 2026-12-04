// Corre los specs E2E, cada uno contra su propio entorno desechable: base vacía
// en una carpeta temporal, backend y frontend en puertos libres, contraseña de
// superadmin generada y correo en modo simulado. No toca tu servidor local ni tu
// base.
//
//   node e2e/correr.mjs                      todos
//   node e2e/correr.mjs auth 404-page        solo esos
//
// Requiere lo mismo que desarrollar: `npm install` y las dependencias de Python
// del backend. `E2E_PYTHON` elige otro intérprete.

import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import fs from "node:fs";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const E2E = path.dirname(fileURLToPath(import.meta.url));
const FRONT = path.dirname(E2E);
const BACK = path.join(path.dirname(FRONT), "backend");
const PYTHON = process.env.E2E_PYTHON || (process.platform === "win32" ? "python" : "python3");
const VITE = path.join(FRONT, "node_modules", "vite", "bin", "vite.js");
const PLAYWRIGHT = path.join(FRONT, "node_modules", "@playwright", "test", "cli.js");

/** Lo que cada spec necesita distinto. Sin entrada: backend + build de producción. */
const MODOS = {
  // Compara archivos en disco: no necesita servidores.
  "contrato-fixtures": { servidores: false },
  // Importa módulos de /src: solo existen en el servidor de desarrollo.
  "paridad-bodies-equipos": { desarrollo: true },
  // La pantalla de diagnóstico solo existe en desarrollo y contra el mock.
  "equipos-errores": { desarrollo: true, front: { VITE_EQUIPOS_MOCK: "1" } },
};

const todos = fs
  .readdirSync(E2E)
  .filter((f) => f.endsWith(".spec.js"))
  .map((f) => f.replace(/\.spec\.js$/, ""))
  .sort();
const pedidos = process.argv.slice(2).map((n) => path.basename(n).replace(/\.spec\.js$/, ""));
const desconocidos = pedidos.filter((n) => !todos.includes(n));
if (desconocidos.length) {
  console.error(`No existe: ${desconocidos.join(", ")}. Hay: ${todos.join(", ")}`);
  process.exit(2);
}

const trabajo = fs.mkdtempSync(path.join(os.tmpdir(), "gocreate-e2e-"));

function correr(comando, args, { cwd = FRONT, env, salida } = {}) {
  return new Promise((resolver) => {
    const hijo = spawn(comando, args, { cwd, env, stdio: ["ignore", "pipe", "pipe"] });
    let texto = "";
    const juntar = (trozo) => {
      texto += trozo;
      if (salida) process.stdout.write(trozo);
    };
    hijo.stdout.on("data", juntar);
    hijo.stderr.on("data", juntar);
    hijo.on("error", (error) => resolver({ codigo: 1, texto: `${texto}\n${error.message}` }));
    hijo.on("close", (codigo) => resolver({ codigo, texto }));
  });
}

function puertoLibre() {
  return new Promise((resolver, rechazar) => {
    const servidor = net.createServer();
    servidor.on("error", rechazar);
    servidor.listen(0, "127.0.0.1", () => {
      const { port } = servidor.address();
      servidor.close(() => resolver(port));
    });
  });
}

function levantar(comando, args, opciones, registro) {
  const hijo = spawn(comando, args, { ...opciones, stdio: ["ignore", "pipe", "pipe"] });
  const archivo = fs.createWriteStream(registro);
  hijo.stdout.pipe(archivo);
  hijo.stderr.pipe(archivo);
  return hijo;
}

function bajar(hijo) {
  if (!hijo || hijo.exitCode !== null) return Promise.resolve();
  return new Promise((resolver) => {
    hijo.once("close", resolver);
    hijo.kill();
  });
}

async function esperar(url, registro) {
  for (let i = 0; i < 120; i++) {
    try {
      await fetch(url);
      return;
    } catch {
      await new Promise((r) => setTimeout(r, 500));
    }
  }
  throw new Error(`Sin respuesta de ${url}. Revisa ${registro}`);
}

/** Variables del backend. Se fijan todas las que podrían venir de `backend/.env`
 * y tocar algo real: base, secretos, correo y modos. */
function entornoBackend(carpeta, clave, origen) {
  return {
    ...process.env,
    PYTHONPATH: BACK,
    PYTHONIOENCODING: "utf-8",
    DATABASE_URL: `sqlite:///${path.join(carpeta, "e2e.db").replaceAll("\\", "/")}`,
    JWT_SECRET_KEY: randomBytes(32).toString("hex"),
    ENV: "development",
    QA_MODE: "",
    RBAC_MODO: "aditivo",
    CORS_ORIGINS: origen,
    RESEND_API_KEY: "",
    EMAIL_FROM: "",
    EMAIL_MODE: "simulado",
    EMAIL_EJECUTOR: "false",
    SUPERADMIN_USERNAME: "superadmin",
    SUPERADMIN_EMAIL: "superadmin@e2e.example.com",
    SUPERADMIN_PASSWORD: clave,
  };
}

let build = null;
async function construir() {
  if (build) return build;
  const destino = path.join(trabajo, "dist");
  console.log("Construyendo el frontend...");
  const env = { ...process.env };
  delete env.VITE_EQUIPOS_MOCK;
  const r = await correr(process.execPath, [VITE, "build", "--outDir", destino, "--emptyOutDir"], { env });
  if (r.codigo !== 0) throw new Error(`Falló el build:\n${r.texto.slice(-2000)}`);
  build = destino;
  return build;
}

async function correrSpec(nombre) {
  const modo = MODOS[nombre] || {};
  const carpeta = path.join(trabajo, nombre);
  fs.mkdirSync(carpeta, { recursive: true });
  const clave = `E2e!${randomBytes(12).toString("hex")}`;
  const argumentos = [PLAYWRIGHT, "test", `e2e/${nombre}.spec.js`, `--output=${path.join(carpeta, "resultados")}`];
  const entornoPrueba = { ...process.env, E2E_SUPERADMIN_PASSWORD: clave, E2E_AUTH_DIR: path.join(carpeta, "auth") };
  delete entornoPrueba.E2E_BASE_URL;

  let back = null;
  let front = null;
  try {
    if (modo.servidores !== false) {
      const [puertoBack, puertoFront] = [await puertoLibre(), await puertoLibre()];
      const origen = `http://127.0.0.1:${puertoFront}`;
      const envBack = entornoBackend(carpeta, clave, origen);
      for (const guion of ["seed_auth.py", "migrate_rbac_aditivo.py"]) {
        const r = await correr(PYTHON, [path.join(BACK, guion)], { cwd: carpeta, env: envBack });
        if (r.codigo !== 0) throw new Error(`${guion} falló:\n${r.texto.slice(-2000)}`);
      }
      const logBack = path.join(carpeta, "backend.log");
      back = levantar(
        PYTHON,
        ["-m", "uvicorn", "app.main:app", "--host", "127.0.0.1", "--port", String(puertoBack), "--log-level", "warning"],
        { cwd: carpeta, env: envBack },
        logBack
      );
      const envFront = { ...process.env, VITE_BACKEND_PORT: String(puertoBack), ...modo.front };
      if (!modo.front?.VITE_EQUIPOS_MOCK) delete envFront.VITE_EQUIPOS_MOCK;
      const servir = modo.desarrollo
        ? ["--config", path.join("e2e", "helpers", "vite.dev-e2e.config.mjs")]
        : ["preview", "--outDir", await construir()];
      const logFront = path.join(carpeta, "frontend.log");
      front = levantar(
        process.execPath,
        [VITE, ...servir, "--host", "127.0.0.1", "--port", String(puertoFront), "--strictPort"],
        { cwd: FRONT, env: envFront },
        logFront
      );
      await esperar(`http://127.0.0.1:${puertoBack}/api/health`, logBack);
      await esperar(origen, logFront);
      entornoPrueba.E2E_BASE_URL = origen;
    }
    console.log(`\n===== ${nombre}`);
    const r = await correr(process.execPath, argumentos, { env: entornoPrueba, salida: true });
    fs.writeFileSync(path.join(carpeta, "salida.log"), r.texto);
    return r.codigo === 0;
  } catch (error) {
    console.error(`\n===== ${nombre}\n${error.message}`);
    return false;
  } finally {
    await bajar(front);
    await bajar(back);
  }
}

const fallidos = [];
const lista = pedidos.length ? pedidos : todos;
for (const nombre of lista) {
  if (!(await correrSpec(nombre))) fallidos.push(nombre);
}

console.log(`\n${lista.length - fallidos.length} de ${lista.length} specs pasaron.`);
if (fallidos.length) console.log(`Fallaron: ${fallidos.join(", ")}`);
console.log(`Registros, capturas y bases de la corrida: ${trabajo}`);
process.exit(fallidos.length ? 1 : 0);

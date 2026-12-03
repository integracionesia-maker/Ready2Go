// Servidor de desarrollo para las pruebas: la misma configuración, con su propia
// caché de dependencias para no pisar la del servidor que tengas abierto.
import { mergeConfig } from "vite";
import base from "../../vite.config.js";

export default mergeConfig(base, { cacheDir: "node_modules/.vite-e2e" });

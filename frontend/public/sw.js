// Service worker MÍNIMO de GOCreate. Existe para que el navegador ofrezca instalar la aplicación y para mostrar una pantalla clara cuando
// no hay internet. NO guarda en caché nada de lo que se ve en GOCreate: ni respuestas de la API, ni pantallas, ni comprobantes.
// Lo único que guarda es `sin-conexion.html` (texto fijo) y su ícono. Cualquier otra petición pasa tal cual (sin `respondWith`), así que
// la aplicación instalada se actualiza igual que en el navegador.
const CACHE = "gocreate-sin-conexion-v1";
const SIN_CONEXION = "/sin-conexion.html";
const ICONO = "/icon-192.png";

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll([SIN_CONEXION, ICONO])).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((claves) => Promise.all(claves.filter((clave) => clave !== CACHE).map((clave) => caches.delete(clave))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  // Al abrir o recargar una pantalla: con red, la respuesta pasa sin tocarse; sin red, la pantalla fija.
  if (request.mode === "navigate") {
    event.respondWith(fetch(request).catch(() => caches.match(SIN_CONEXION)));
    return;
  }
  // El ícono de esa pantalla, que sin red solo está en la caché.
  if (new URL(request.url).pathname === ICONO) {
    event.respondWith(fetch(request).catch(() => caches.match(ICONO)));
  }
});

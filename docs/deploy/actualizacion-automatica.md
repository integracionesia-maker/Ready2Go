# Actualización automática de la app e historial de versiones (04/12/2026)

Antes había que avisar a la gente que recargara después de cada despliegue: una pestaña (o la app instalada en el teléfono) podía llevar días con el código viejo. Ahora GOCreate se entera sola y se actualiza. Base: la misma función de Radar (`go_radar/frontend/src/lib/appUpdate.js`).

## Cómo funciona

1. **Cada compilación tiene un identificador** (`<commit>-<hora>`, `vite.config.js`). Se incrusta en el código (`VITE_APP_BUILD`) y se publica en `/version.json` junto con la versión de `package.json`, el commit y la hora. Dos despliegues del mismo commit también difieren: cualquier despliegue cuenta. `BUILD_ID` en el entorno lo fija a mano.
2. **El servidor manda `version.json` sin caché** (`backend/app/static_cache.py`). Sin eso el navegador o Cloudflare lo guardan y la app nunca se entera. El mismo módulo fija el resto: `index.html`, `sw.js` y el manifiesto se revalidan siempre (`no-cache`), `assets/*` (nombre con huella del contenido) se guardan un año, lo demás una hora.
3. **`shell/actualizacion/AppUpdater.jsx`** (montado en `App.jsx`) pregunta por la versión al abrir (a los 4 s), al volver a la pestaña o a la app, al recuperar la red y cada minuto con la pestaña a la vista. Si el id del servidor ya no es el suyo:
   - con la pestaña **escondida**: se recarga en cuanto lo detecta;
   - si la persona **cambia de pantalla**: la nueva pantalla se abre ya actualizada;
   - si lleva **30 s sin tocar nada** y no está escribiendo ni tiene una ventana abierta: se recarga sola;
   - mientras espera ese momento se ve un aviso discreto con «Actualizar» (en el teléfono, sobre la barra inferior).
4. **Nunca a media captura.** En el asistente de **Nuevo préstamo** (`/equipos/nuevo`: fotos, firma y accesorios viven en la memoria de la pestaña hasta confirmar) solo se actualiza al cambiar de pantalla. En cualquier otra pantalla no se recarga mientras haya un campo con el cursor o una ventana abierta.
5. **Tope contra ciclos**: máximo 2 recargas automáticas cada 10 minutos por pestaña (si el servidor siguiera diciendo otra versión tras recargar, no se queda recargando sin fin). «Actualizar» a mano no cuenta.
6. **Ante la duda no hace nada**: sin red, sin `version.json` o con una respuesta rara, la app sigue como está. En desarrollo y en pruebas la versión es `dev` y el detector no consulta nada.

## Historial de versiones

Menú de la cuenta (las iniciales arriba a la derecha) → **Historial de versiones**. Lista lo que cambió y cuándo, de lo más reciente a lo más antiguo, con la versión actual marcada. Sale de `CHANGELOG.md`: `scripts/historialVersiones.mjs` lo convierte al compilar en `historial-versiones.json` (hasta 40 entradas, texto plano, sin caché). **Para que una versión aparezca en el historial basta con escribir su entrada en `CHANGELOG.md`** con el formato de siempre (`## AAAA-MM-DD — Título` y, debajo, `### Agregado|Corregido|…` con viñetas). El historial siempre es el de la compilación que está sirviendo, así que coincide con lo que la persona está usando.

## Qué hay que saber al desplegar

- **No requiere nada nuevo**: `deploy-app.sh` ya compila en el repo (con git, así que el id lleva el commit) y `CHANGELOG.md` va en el repo.
- **El primer despliegue con esta función todavía necesita una recarga manual**: las pestañas abiertas llevan el código anterior, que no tiene el detector. Desde ese momento, todo despliegue posterior se aplica solo.
- Quien tenga la app **instalada** también se actualiza: el service worker (`public/sw.js`) no guarda en caché nada de lo que se ve, así que la recarga trae lo nuevo.
- Para comprobarlo a mano: `curl -s https://gocreate.mx/version.json` debe responder el id del último despliegue con `cache-control: no-store`.

## Pruebas

`frontend/src/shell/actualizacion/appUpdate.test.mjs` y `frontend/scripts/historialVersiones.test.mjs` (`node --test <archivo>`), `backend/tests/test_static_cache.py` y el E2E `frontend/e2e/actualizacion-automatica.spec.js` (`node e2e/correr.mjs actualizacion-automatica`; simula el despliegue contestando otro id).

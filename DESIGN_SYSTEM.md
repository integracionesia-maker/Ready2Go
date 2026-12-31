# DESIGN_SYSTEM — Control de Presupuestos (Creadores de Contenido)

## Fuente visual

- Repo base: `https://github.com/joseaguilar-wq/context_desing_go.git`
- Archivo consultado: `IDENTIDAD DE MARCA/context_design.md` (no referenciado formalmente en el codigo hoy — los tokens coinciden por replicacion manual, no por vinculo real)
- Fecha de revision: 2026-07-15 (alineacion framework, primera vez que se documenta)

## Aplicacion

| Elemento | Regla aplicada | Evidencia |
|---|---|---|
| Colores | Naranja GO `#FB670B` + neutros `#262626` `#535353` `#C5C5C5` `#ECEBE0` `#FFFFFF` | `frontend/tailwind.config.js` |
| Colores de graficos | `#FB670B` `#14B8A6` `#38BDF8` `#A78BFA` `#00A36E` `#F59E0B` | `frontend/src/components/charts/apexTheme.js` |
| Tipografia | Space Grotesk (display) + Inter (body) + JetBrains Mono (mono) — **no coincide** con la tipografia oficial GO (Blauer Nue / Conthic) | `frontend/tailwind.config.js` |
| Bordes | `border-radius` 8px / 12px / 16px (`go`, `go-lg`, `go-xl`) | `frontend/tailwind.config.js` |
| Tema de graficos | Tema oscuro fijo (`goApexTheme`, `mode: "dark"`), grid y ejes con `--go-gray-2`/`--go-dark-600` | `charts/apexTheme.js` |
| Dashboard | Filtro de fechas + presets, 7 KPI cards, 4 graficos, spinner de carga, mensajes de error inline | `Dashboard.jsx` |

## Modos

Oscuro (por omision) y claro, con boton en la cabecera (`ThemeContext.jsx`, `tokens.css`, `public/theme-boot.js`).

## Estados

- **Vacio:** cada grafico muestra un mensaje centrado ("Sin transacciones/datos en este periodo") cuando no hay datos
- **Error:** banda roja translucida (`rgba(229,62,62,0.08)`) con texto del mensaje de error
- **Carga:** spinner circular animado (`animate-spin`) + texto "Cargando..."
- **Exito:** KPI cards + graficos ApexCharts renderizados

---

# Direccion visual 2026-07-27 — Liquid Glass (aprobada, se implementa en WP7)

> Aplica a **toda** la app (shell nuevo + migracion de las vistas de Presupuestos + modulo Control de Equipos).
> Detalle de arquitectura de componentes: §8 de `docs/PLAN_QUIRURGICO_EQUIPOS_27_07_26.md`.

## Concepto

**"Vitrina de equipo"** — superficies de cristal oscuro sobre un fondo con profundidad, donde lo unico saturado de color son las fotos reales del equipo. El cristal aporta jerarquia, no decoracion. Naranja GO `#FB670B` como **unico** acento. Dark-first (regla del framework); claro via `[data-theme="light"]`.

## Tipografia (decision cerrada)

| Uso | Fuente | Notas |
|---|---|---|
| Display / UI / headings | **Blauer Nue** | Oficial de marca. Autohospedada woff2 desde `context_desing_go` |
| Cuerpo | **Conthic** | Oficial de marca |
| Cifras, folios, numeros de serie | **JetBrains Mono** | Se mantiene |

Space Grotesk e Inter salen. Fallbacks: `'Blauer Nue', 'Nunito', 'Poppins', sans-serif` y `'Conthic', 'Inter', system-ui, sans-serif`.

## Receta de cristal (fuente unica — no improvisar variantes)

Vigente desde el 2026-12-03 (estilo NeoFilms). Los valores viven en `frontend/src/design/tokens.css`; los componentes no escriben colores.

| Pieza | Clase | Relleno (oscuro / claro) | Desenfoque |
|---|---|---|---|
| Panel de la pagina (`GlassPanel`, login) | `.glass.glass--liso` | `--glass-bg`: 55% | no |
| Tarjeta de titulo y panel de contenido | `.go-titulo`, `.go-panel` | `--go-panel-bg` (= `--glass-bg`); borde `--go-panel-border`, radio 20px | no |
| Tarjeta plana | `.go-card` | fuera del panel, como el panel; dentro, `--go-interior-bg` (nada en oscuro, blanco 40% en claro) y la separa el borde; radio 16px | no |
| Cabecera, menu lateral, selector de modulo | `.glass.glass--cromo` | `--go-cromo-bg`: 50% | no |
| Barra inferior del celular | `+ .glass--sobre-contenido` | `--go-sobre-contenido-bg`: 74% / 78% | 14px |
| Menu lateral abierto en celular | `+ .glass--cajon` (solo menos de 768px) | `--go-sobre-contenido-bg` | 14px |
| Menu desplegable | `.glass.glass--menu` | `--go-menu-bg`: 86% / 90% | 20px |
| Dialogos y avisos | `.glass` | `--go-flotante-bg`: 84% / 88% | 20px |

El color base es `--go-elevado` (`#1b1b1f` / `#fff`). **El punteado del fondo tiene que verse a traves** de la cabecera, los
menus y los paneles: lo que solo tiene fondo detras va translucido y **sin** `backdrop-filter`, porque un desenfoque borra puntos
de 1px. El desenfoque queda para lo que tapa contenido. Radio 20px, canto interior (`--glass-rim`: blanco 12% en oscuro, negro 15%
en claro) y sombra externa (profunda en oscuro, corta en claro). Sin `backdrop-filter` disponible, lo que desenfoca queda solido.

La plantilla del PDF de Equipos pinta `.go-card` solida: html2canvas no entiende `color-mix()` y la exportacion falla.

- **Sin brillos:** nada de degradados naranja de fondo ni resplandores que sigan al cursor.
- **Menu lateral** (`.go-nav-lateral`): activa con tinte y aro naranja, texto `--go-acento-texto` (`#ff8a3d` / `#b04300`) y marcador de
  4px a la izquierda; al pasar por encima, velo neutro.
- **Botones de cabecera** (`.go-boton-redondo`): circulos de 40px. En el perfil solo las iniciales; nombre y rol van dentro del menu.
- **Barra inferior** (`shell/barra/BarraMovil.jsx`, solo menos de 768px): 64px, respeta el area segura; hasta tres secciones por rol,
  accion del modulo en un circulo naranja al centro y «Menu». Queda sobre el cajon y bajo los modales; se esconde al escribir. El
  contenido deja `6rem` de aire abajo.
- **Al desplazar** aparece `.go-franja`: repite el fondo punteado y tapa lo que pasa bajo la cabecera, desvaneciendo el borde.
- **Contraste:** texto secundario `#dcdcd8` en oscuro y `#535353` en claro. `node e2e/correr.mjs pantallas` mide Inicio y Dashboard
  en oscuro (minimo 4.5:1 el 2026-12-03). En claro, las etiquetas naranjas y los colores de estado no llegan a 4.5:1 sobre blanco;
  es de la paleta, no de la transparencia.

Refraccion real (borde que dobla la luz): filtro SVG `feImage` + `feDisplacementMap` + `feSpecularLighting` aplicado como `backdrop-filter: url(#glass)`.

## Marco de pagina (obligatorio en toda pantalla con sesion)

Cada pantalla son **dos paneles hermanos**: la tarjeta de titulo y, debajo, un panel con **todo** el contenido
(`frontend/src/shell/pagina/`). Un solo hueco, `--go-hueco` (8px; 12px desde 640px), separa cabecera, menu, titulo, panel y bordes
de la ventana. Ninguna pantalla arma su titulo ni sus margenes a mano.

- El titulo, la descripcion y el icono por defecto salen de la ruta (`secciones.js`); una pantalla nueva agrega ahi su entrada.
- Lo propio de la pantalla (cifras, acciones, pestanas, estados) se pasa con `<CabeceraDePagina />`, escrito junto al contenido.
- El contenido usa `.go-pagina` (separacion vertical de 20px). Filtros y tablas van directo en el panel, sin tarjeta que los
  envuelva; las tarjetas quedan para cifras, graficas y bloques con tema propio.
- Titulo en minusculas normales (no en mayusculas), 24px en celular y 28px desde 640px.

## Reglas duras (violarlas = rechazo en review)

1. **SVG como `backdrop-filter` solo funciona en Chromium.** Safari y Firefox lo ignoran. La refraccion SVG va **solo** en el shell (nav + hero), detras de `@supports`. Todo lo demas usa la receta CSS de arriba, que si es cross-browser.
2. **Prohibido cristal en filas de tabla, listas largas y contenedores con scroll.** Cada instancia reserva GPU y compositing. Maximo **3-4 superficies de cristal simultaneas** en pantalla.
3. **Todo texto sobre cristal que tapa contenido lleva relleno denso (74% o mas) y desenfoque.** En los paneles translucidos el unico fondo es el punteado. Contraste minimo 4.5:1 **medido**, no estimado.
4. **Naranja `#FB670B` es el unico acento.** Nada de segundos acentos decorativos.
5. **Animacion respeta `prefers-reduced-motion: reduce`** — sin movimiento, solo opacidad.
6. **Cero emojis** en UI, textos, reportes y PDF (regla del pool).
7. Se conservan `useMobile`, `RowActions` y `go-table-scroll-wrapper` (reglas vigentes de responsividad movil) y el selector `[data-theme="light"]` **sin `:root`** (lo necesita la plantilla off-screen del PDF de Presupuestos).

## Animacion

Plan por fases: `docs/diseno/plan-personalidad.md`.

- **Carga (31/12/26):** `index.html` pinta la pantalla de arranque antes de que llegue el codigo. Mientras llegan datos se usa el esqueleto **gris** de la pantalla (`EsqueletoDePantalla`, en `design/Esqueletos.jsx`), nunca un texto «Cargando…»; `LoadingScreen` queda solo para «sin conexion».
- **Tarjetas y botones:** un `a.go-card` o `button.go-card` rebota al pasar el puntero; una tarjeta que solo informa lleva `.go-alzable`; los botones se hunden al presionar. CSS al final de `index.css`, solo con puntero fino y sin «reducir movimiento».
- **Entradas:** los hijos de `.go-pagina` y de `.go-cascada` entran en cascada. Usar `animation-fill-mode: backwards`, nunca `both`: un `transform` que se queda atrapa las ventanas `fixed`.

- **Piezas (fase 2):** una barra de avance se dibuja con `BarraDeAvance` (se llena con `transform`), las pestañas de seccion con `Pestanas` (la marca se desliza) y la confirmacion de algo decidido con `Palomita`. No repetir barras ni pestañas a mano. Una fila que se resuelve y sale de una cola usa `useFilasResueltas` (marcada, despues sale, y solo entonces se recarga sin esqueleto).

- **Detalles (fase 4):** la seccion activa de un menu se marca con `MarcaDeMenu` (el elemento fijo que lo contenga lleva `layoutScroll`, o la marca salta si la pagina esta desplazada). Una pantalla vacia usa `EmptyState` con su `ilustracion` (vacio, busqueda, acceso, equipo, listo), nunca un parrafo suelto. El cambio de tema va con View Transitions.

Libreria: `motion` (sucesor de framer-motion). Se usa para: entrada escalonada de KPIs y cards, transicion de layout compartido card → modal de ficha, indicador de nav tipo pildora magnetica, `AnimatePresence` en modales y toasts, contadores animados. Hover/focus/press en CSS puro — no montar JS donde no hace falta.

## Componentes del sistema (`frontend/src/design/`)

`GlassPanel` · `GlassNav` · `GlassModal` · `KpiTile` · `StatusDonut` · `EquipmentCard` (tilt 3D solo en puntero fino) · `SignaturePad` (Pointer Events, alta densidad, deshacer, deteccion real de vacio) · `PhotoCapture` (`capture="environment"`, compresion en cliente, frente+atras obligatorias) · `Timeline` · `CommandPalette` (Cmd+K) · `Toast` · `SkeletonShimmer` · `EmptyState` · `RoleBadge`.

## Presupuesto de rendimiento

Bundle inicial < 250 KB gz. Code splitting por ruta (`equipos`, `presupuestos`, PDF). `jspdf`/`html2canvas` siguen con `import()` dinamico. ApexCharts diferido. Miniaturas generadas en servidor (no mandar 3 MB al navegador para un thumb de 96px).

## Riesgos visuales abiertos

- Rendimiento del cristal en el Mac mini de produccion y en celular — se mide en el dispositivo real antes de cerrar WP7/WP8 (RISKS #12).
- Sin vinculo real (import) a `context_design.md`: los tokens se replican a mano y pueden desalinearse si la fuente cambia.
- Fuentes de marca dependen de que `context_desing_go` entregue los woff2 (BACKLOG T7).

## Decisiones de direccion registradas

| Fecha | Decision | Quien |
|---|---|---|
| 2026-07-27 | Liquid glass en toda la app, shell nuevo, se migran las vistas de Presupuestos | Jose |
| 2026-07-27 | Tipografia oficial de marca (Blauer Nue + Conthic + JetBrains Mono) | Jose |
| 2026-07-27 | Acoplar el modulo de Equipos a la identidad de marca (pedido explicito en la reunion con marketing) | Marketing / Jose |
| 2026-12-03 | Estilo NeoFilms: sin brillos, cromo negro (blanco en claro) translucido, paneles con mas contraste y botones circulares | Damian |
| 2026-12-03 | Aplicacion instalable (icono con isotipo naranja sobre negro) y barra inferior en celular en lugar de la hamburguesa y las pestanas flotantes | Damian |

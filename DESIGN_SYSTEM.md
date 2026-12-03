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

| Pieza | Clase | Relleno (oscuro / claro) |
|---|---|---|
| Panel y modal | `.glass` | `--go-elevado` (`#1b1b1f` / `#fff`) al 88% |
| Cabecera, menu lateral, selector de modulo | `.glass.glass--cromo` | `--go-elevado` al 72%: el fondo se percibe |
| Barra inferior del celular | `.glass.glass--cromo.go-barra` | `--go-elevado` al 72% |
| Menu desplegable | `.glass.glass--menu` | solido (anidado en la cabecera no puede desenfocar) |
| Tarjeta plana | `.go-card` | solida, borde `--go-panel-border`, sombra `--go-panel-shadow`, radio 16px |

Todas las de cristal: `backdrop-filter: blur(20px) saturate(180%)`, radio 20px, canto interior (`--glass-rim`: blanco 9% en oscuro,
negro 15% en claro) y sombra externa (profunda en oscuro, corta en claro). Sin `backdrop-filter` disponible quedan solidas.

- **Sin brillos:** nada de degradados naranja de fondo ni resplandores que sigan al cursor.
- **Menu lateral** (`.go-nav-lateral`): activa con tinte y aro naranja, texto `--go-acento-texto` (`#ff8a3d` / `#b04300`) y marcador de
  4px a la izquierda; al pasar por encima, velo neutro.
- **Botones de cabecera** (`.go-boton-redondo`): circulos de 40px. En el perfil solo las iniciales; nombre y rol van dentro del menu.
- **Barra inferior** (`shell/barra/BarraMovil.jsx`, solo menos de 768px): 64px, respeta el area segura; hasta tres secciones por rol,
  accion del modulo en un circulo naranja al centro y «Menu». Queda sobre el cajon y bajo los modales; se esconde al escribir. El
  contenido deja `6rem` de aire abajo.
- **Al desplazar** aparece `.go-franja`: lo que pasa bajo la cabecera se desvanece en el color de la pagina.
- **Contraste:** texto secundario `#dcdcd8` en oscuro y `#535353` en claro. Medido sobre pantalla el 2026-12-03 en cabecera, menu,
  selector y tarjetas: minimo 4.89:1.

Refraccion real (borde que dobla la luz): filtro SVG `feImage` + `feDisplacementMap` + `feSpecularLighting` aplicado como `backdrop-filter: url(#glass)`.

## Reglas duras (violarlas = rechazo en review)

1. **SVG como `backdrop-filter` solo funciona en Chromium.** Safari y Firefox lo ignoran. La refraccion SVG va **solo** en el shell (nav + hero), detras de `@supports`. Todo lo demas usa la receta CSS de arriba, que si es cross-browser.
2. **Prohibido cristal en filas de tabla, listas largas y contenedores con scroll.** Cada instancia reserva GPU y compositing. Maximo **3-4 superficies de cristal simultaneas** en pantalla.
3. **Todo texto sobre cristal lleva velo solido detras.** Contraste minimo 4.5:1 **medido**, no estimado. El cristal es el enemigo natural de la legibilidad.
4. **Naranja `#FB670B` es el unico acento.** Nada de segundos acentos decorativos.
5. **Animacion respeta `prefers-reduced-motion: reduce`** — sin movimiento, solo opacidad.
6. **Cero emojis** en UI, textos, reportes y PDF (regla del pool).
7. Se conservan `useMobile`, `RowActions` y `go-table-scroll-wrapper` (reglas vigentes de responsividad movil) y el selector `[data-theme="light"]` **sin `:root`** (lo necesita la plantilla off-screen del PDF de Presupuestos).

## Animacion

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

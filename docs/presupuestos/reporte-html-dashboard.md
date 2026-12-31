# Reporte HTML del Dashboard (reemplaza al PDF)

> Complementa `docs/presupuestos/periodo-unico-dashboard.md` (la detección de mes/año y la comparación son las mismas) y `docs/presupuestos/meta-gasto-mensual.md`.

## Qué es

El botón **Descargar reporte** del Dashboard baja un único archivo `.html` pensado para **compartir con otras personas**: se abre en cualquier navegador, sin sesión ni conexión a la API. Antes era un PDF de reportlab (retirado el 09/10/2026).

- `GET /api/dashboard/report.html?start_date=&end_date=` → `attachment`, nombre `reporte-presupuesto_<inicio|historico>_a_<fin|actual>.html`. Misma puerta que el resto de `/api/dashboard` (`admin`/`superadmin`/`marketing_presupuestos`/`marketing_admin`).
- Código: `backend/app/reporte_dashboard.py` (arma los datos) + `backend/app/reporte_dashboard_plantilla.html` (CSS + JS del reporte). El router solo reúne los datos con las funciones CRUD de siempre; no hay lógica de negocio nueva.
- Los datos viajan **incrustados** como JSON (`<script type="application/json" id="report-data">`) y el JS del archivo los pinta. El archivo nunca hace `fetch`. Nada externo: fuentes y logo van incrustados.

## Identidad visual

**Estructura = la del HTML de referencia de marketing** (encabezado con el badge "GO", pestañas, KPI destacado + 3 KPIs, barra apilada de reparto, comparativo, etc.); lo que se aplicó encima son **solo estilos** de GOCreate (`frontend/src/design/tokens.css`, `DESIGN_SYSTEM.md`): fondo oscuro con ruido y retícula de puntos, cristal en encabezado y barra de pestañas, naranja `#FB670B` como acento, tema claro con los neutros de marca. Series: caja chica naranja (sus «Otros gastos» turquesa), gastos generales violeta (paleta de gráficas de la app). Sin emojis. No cambiar el marcado del HTML para "rediseñar": si se quiere otro look, tocar el CSS.

**Autocontenido:** el archivo no incluye imágenes de diseño (ni logo) ni pide nada a internet, así que no hay nada que pueda dejar de verse al compartirlo. Viajan en base64 las fuentes y los comprobantes del desglose; las fuentes (si un visor las bloquea, cae a la fuente del sistema sin perder nada). Archivos en `backend/app/reporte_assets/`: Nunito 700/800 (display), Inter 400/600 (cuerpo), JetBrains Mono 500 (cifras) — los mismos respaldos de la app mientras llegan Blauer Nue/Conthic (si el equipo que abre el archivo las tiene instaladas, las usa primero). Nunito/Inter/JetBrains son OFL (licencia de Nunito en la misma carpeta). Para cambiar la tipografía de marca cuando lleguen los woff2: reemplazar los archivos y ajustar `_RECURSOS` en `reporte_dashboard.py`.

## Contenido

Tres pestañas (31/12/26, pedido de marketing): **Resumen**, **Caja chica** y **Gastos generales**. Modo oscuro por defecto con botón; al imprimir / "Guardar como PDF" sale en tema claro con todas las secciones seguidas.

**Los nombres de esta exportación no son los de la app** (la app sigue igual, y las claves internas tampoco cambian):

| En el reporte | En la app | Clave |
|---|---|---|
| Caja chica → Creadores | Tickets de creadores | `cre` |
| Caja chica → Otros gastos | Gastos generales | `gen` |
| Gastos generales | Gastos **operativos** | `ope` |

- **Caja chica** junta creadores (tarjetas por responsable o por marca, tickets por día) y «Otros gastos por marca». **Gastos generales** muestra barras y chips por rubro.
- Cada una de las dos cierra con su lista de mayores gastos: primero los 5 más grandes y un botón **Ver todos (N)**. Al imprimir salen todos. La lista se arma en el navegador con el desglose, sin consultas nuevas; los tickets pendientes no entran porque no suman.

- Comparativo "vs mes pasado / año pasado": solo en periodo único (si no, la tarjeta se oculta). En un periodo en curso compara contra los mismos días del anterior, y el archivo no lo dice.
- Solo aparecen creadores con actividad (gastado o pendiente > 0), marcas y rubros con monto > 0.

## Desglose gasto por gasto, con comprobante (03/12/26, para dirección)

- Un «+» en cada marca (generales y creadores), rubro (operativos) y tarjeta de creador lista **todos** sus gastos del periodo: fecha, descripción, monto y comprobante. Las tarjetas KPI del Resumen tienen «+ Ver desglose», y cada bloque un «Desplegar todo».
- Entran: tickets aprobados y pendientes (marcados, no suman), gastos generales y operativos. Rechazados y borrados no. Mismos filtros de fecha que los totales (`crud.get_expense_detail`).
- El comprobante va **dentro del archivo** (`app/reporte_comprobantes.py`): bloque base64 por archivo, decodificado solo al abrirlo. Fotos reducidas a 1600 px en JPEG; PDF tal cual. Tope total de 80 MB antes de base64; lo que no quepa, o no esté en disco, sale como no disponible al abrir ese gasto.
- Peso medido en producción el 03/12/26: un mes entre 8 y 17 MB; todo el histórico unos 61 MB. Arriba de ~25 MB no cabe como adjunto de correo.
- **Quien reciba el archivo ve todos los comprobantes**, sin sesión.
- Al imprimir o guardar como PDF se listan todos los gastos; los comprobantes, solo los que estaban abiertos.
- Solo los comprobantes de tipo JPG, PNG o PDF se abren; cualquier otro tipo queda solo como descarga.

## Solo datos (31/12/26)

El reporte muestra cifras, gráficas y listas. **No lleva alertas, notas ni frases redactadas sobre los datos** (pidieron dejar solo lo preciso): se retiraron «Lo que requiere atención», «Notas sobre los datos», la frase de reparto, la explicación al elegir un responsable y las instrucciones de los paneles. Tampoco viajan escondidos en el JSON. No volver a agregarlos sin que se pidan.

## Caveat importante (heredado del dashboard)

**Presupuesto asignado / gastado / disponible, "Ciclo" y "% usado" son del ciclo vigente al generar el reporte, no del periodo filtrado** (misma fuente que los KPI fijos de la pantalla). El gasto de cada creador sí es del periodo. En el archivo solo lo indica «Ciclos vigentes al generar el reporte»; si algún día se quiere unificar, es el mismo pendiente de `get_creator_usage`.

## Seguridad

Nombres de creadores/marcas y descripciones son **texto libre**. El JSON se serializa ASCII con `<`, `>`, `&` escapados (no puede cerrar el `<script>`) y la plantilla pasa todo por `esc()` antes de `innerHTML`. Cualquier campo nuevo que se pinte debe seguir esa regla.

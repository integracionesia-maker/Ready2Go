# CHANGELOG — GOCreate

Registro de cambios del proyecto. Formato: `Agregado` / `Actualizado` / `Eliminado` / `Corregido`.

---

## 2026-12-31 — El reporte descargable muestra solo datos

### Actualizado

- Se quitaron «Lo que requiere atención», «Notas sobre los datos» y las frases automáticas; quedan las cifras, las gráficas y las listas.

## 2026-12-31 — Reporte del Dashboard en tres apartados

### Actualizado

- El reporte descargable ahora tiene tres apartados: Resumen, Caja chica (creadores y otros gastos) y Gastos generales (lo que en la aplicación son los gastos operativos).
- Las listas de mayores gastos muestran los 5 más grandes y, con «Ver todos», el resto.

## 2026-12-31 — Detalles con carácter

### Actualizado

- La sección activa del menú lateral y de la barra del teléfono se desliza hasta la nueva.
- Al registrar un ticket o un gasto, al firmar y al guardar cambios del perfil aparece una palomita que se dibuja.
- Las pantallas vacías tienen su propio dibujo en lugar de una línea de texto suelta.
- El inicio de sesión entra suave y el cambio de tema claro u oscuro se funde.

## 2026-12-31 — Control de Equipos se mueve

### Actualizado

- En Aprobaciones, lo que se autoriza, firma o confirma queda marcado con una palomita y sale de su cola, sin que la pantalla se vuelva a cargar.
- En «Nuevo préstamo», cada paso entra del lado hacia el que se avanza y la marca del paso se desliza.
- La bitácora del préstamo se dibuja de arriba abajo y la gráfica de devoluciones a tiempo crece al aparecer.
- Las fotos de la ficha se acercan al pasar el cursor; en Inventario las tarjetas entran una tras otra.

## 2026-12-31 — Presupuestos se mueve: barras, pestañas y validación

### Actualizado

- Las barras de meta, de presupuesto por creador y de mayores gastos se llenan al aparecer.
- En «Gastos» y en las pestañas de Administración, la marca de lo elegido se desliza.
- Al aprobar, rechazar o eliminar un ticket, la fila queda marcada con una palomita y sale de la cola, sin que la tabla se vuelva a cargar.

### Corregido

- El Dashboard ya no se desliza hacia los lados en teléfonos muy angostos.

## 2026-12-31 — La aplicación se mueve: carga, esqueletos y tarjetas

### Actualizado

- Al abrir GOCreate aparece una pantalla de carga con el logo, en lugar de la pantalla en blanco.
- Mientras llegan los datos se ve la forma de cada pantalla en gris, en Presupuestos y en Equipos.
- Las tarjetas responden al pasar el puntero y los botones al presionarlos; el contenido entra con un movimiento suave y los totales de «Gastos» cuentan.
- Quien tiene activado «reducir movimiento» en su equipo no ve desplazamientos.

## 2026-12-31 — Todos los gastos en una sola pantalla: «Gastos»

### Actualizado

- **Gastos** reemplaza a Transacciones, Gastos Generales y Todos los gastos. Arriba, un interruptor con Todo, Tickets, Generales y Operativos y lo que suma cada uno.
- Los filtros van en una sola línea, con el periodo en un desplegable, y **Descargar lista** justo debajo con el resumen de lo que se va a descargar.
- «Gestionar rubros» aparece en Operativos y «Reporte PDF» en Generales. Nuevo gasto, ver, editar y eliminar siguen igual.
- Los creadores entran a la misma pantalla y ven solo sus tickets. Los enlaces anteriores siguen funcionando.

## 2026-12-30 — «Todos los gastos»: tickets, generales y operativos en una sola lista

### Agregado

- Nueva pantalla **Todos los gastos** en el menú de Presupuestos: junta tickets, gastos generales y gastos operativos en una sola lista. Abre en el mes actual y se filtra por fechas, tipo, estado y texto.
- Total gastado del periodo y por tipo. Los tickets pendientes o rechazados se ven en la lista pero no suman.
- Se puede ver cada comprobante y descargar la lista filtrada en CSV.

## 2026-12-30 — Transacciones se filtra por fechas y las listas de Presupuestos se pueden descargar

### Agregado

- **Transacciones:** filtro por fechas (Desde y Hasta) con los botones rápidos Este mes, Mes pasado, Últimos 3M, Este año y Todo, combinable con los demás filtros. Abre mostrando todo.
- **Descargar lista** en Transacciones y en Gastos Generales: un archivo CSV para Excel con lo que se ve en pantalla (mismos filtros y mismo orden). El reporte PDF por meses de Gastos Generales sigue igual y ahora se llama «Reporte PDF».

## 2026-12-05 — GOCreate se actualiza sola cuando hay una versión nueva y tiene historial de versiones

Solo en local; sin publicar.

### Agregado

- **Actualización automática:** cada compilación publica su identificador en `/version.json` (sin caché) y la app abierta lo consulta al abrir, al volver a la pestaña, al recuperar la red y cada minuto. Si hay otro, se recarga sola en un momento seguro: con la pestaña escondida, al cambiar de pantalla o tras 30 s quieta, nunca mientras se escribe o hay una ventana abierta, y en Nuevo préstamo solo al cambiar de pantalla. Tope de 2 recargas cada 10 minutos y aviso con «Actualizar». Detalle: `docs/deploy/actualizacion-automatica.md`.
- **Historial de versiones** en el menú de la cuenta: lo que cambió y cuándo, con la versión actual marcada. Se arma al compilar desde este mismo `CHANGELOG.md`.
- Cabeceras de caché del frontend (`backend/app/static_cache.py`): `version.json` nunca se guarda, el HTML y el service worker se revalidan siempre y los archivos con huella se guardan un año.

### Nota

- El primer despliegue con esta función todavía necesita que cada quien recargue una vez: las pestañas abiertas llevan el código anterior. De ahí en adelante, solo.

---

## 2026-12-04 — Equipos: categorías de un catálogo y botón «Atrás» en Nuevo préstamo (hallazgos de QA)

Solo en local; sin publicar. Con luz verde de Jose para estos dos cambios en Control de Equipos.

### Agregado

- **Categoría del equipo con catálogo** (Inventario → alta/edición): un selector con las categorías que ya existen en el inventario y la opción «Otra categoría…» para escribir una nueva. Una categoría nueva se compara sin importar mayúsculas ni acentos contra las existentes para no duplicarla («camara» reutiliza «Cámara»). Solo frontend (`categorias.js`); el campo `categoria` de la API sigue siendo texto libre.
- **Botón «Atrás» en el paso 2 de Nuevo préstamo**: regresa al paso 1 con lo capturado y, al guardar, corrige el mismo borrador en vez de crear otro. Backend: `PATCH /api/loans/{id}` (aditivo al contrato; solo borradores; auditoría `loan.update_borrador`).

### Documentado, sin cambios de código

- Tres observaciones de QA son diseño vigente y quedaron explicadas en `docs/equipos/hallazgos-qa-2026-12.md`: autorizar una entrega no exige firmas, registrar una devolución no exige autorización previa, y solo el titular de la firma (hoy Melisa Avendaño) puede firmar como quien entrega.

---

## 2026-12-04 — Los gastos se pueden editar y se corrigen cuatro hallazgos de QA en Presupuestos

Solo en local; sin publicar.

### Agregado

- **Editar un gasto general u operativo ya registrado** (`PUT /api/general-expenses/{id}` y `PUT /api/operational-expenses/{id}`): cambia solo lo que se manda (marca o rubro, monto, descripción y, en operativos, la fecha del gasto). El comprobante es opcional: sin archivo nuevo se conserva el actual; con uno nuevo se reemplaza y el anterior se borra del disco hasta que el cambio ya quedó guardado. Un gasto borrado no se edita (404), sin cambios responde 400, `upload_date` no se toca y cada edición queda en la bitácora (`general-expense.update`, `operational-expense.update`). Cambiar la fecha de un operativo lo mueve de mes en el Dashboard y los reportes.
- Acción «Editar» en cada fila de Gastos Generales; reutiliza el formulario de alta con los valores del gasto, sin selector de tipo y con el comprobante opcional.

### Corregido

- **Hora:** las fechas con hora de tickets, gastos, usuarios y paquetes salían sin zona y el navegador las mostraba 6 horas adelantadas (un gasto registrado a las 10:45 aparecía a las 4:45 pm). Ahora viajan con `+00:00` (tipo `FechaHoraUTC` en `tz.py`).
- **Usuario al editar:** la edición de usuario muestra el usuario, en solo lectura.
- **Observaciones al validar:** las observaciones que escribe el creador se ven al aprobar o rechazar un ticket.
- **Comprobante:** el visor confirma la sesión antes de cargar el archivo y reintenta una vez; antes dejaba de verse pasados los 15 minutos de la cookie de sesión.

---

## 2026-12-03 — Cada pantalla tiene su tarjeta de título y todo el contenido va en un panel

Solo en local; sin publicar.

### Actualizado

- Todas las pantallas con sesión, de Presupuestos y de Equipos, se arman igual: una tarjeta de título (nombre, descripción o cifras, acciones e ícono de la sección) y debajo un panel con el contenido.
- La separación entre cabecera, menú, tarjeta de título, panel y bordes es la misma: 12 px (8 px en celular).
- Las acciones y pestañas de cada pantalla pasaron a la tarjeta de título; los filtros y las tablas van directo en el panel, sin tarjetas que los envuelvan.
- Los títulos ya no van en mayúsculas.

---

## 2026-12-03 — El fondo punteado se ve a través de la cabecera, los menús y los paneles

Solo en local; sin publicar.

### Actualizado

- Cabecera, menú lateral, selector de módulo, tarjetas y paneles son translúcidos y sin desenfoque, como en NeoFilms. El punteado del fondo es un poco más marcado.
- La barra inferior y el menú abierto del celular, los menús desplegables, los diálogos y los avisos siguen desenfocando lo que tapan.
- Al desplazar, la franja bajo la cabecera conserva el punteado.

### Corregido

- El texto rojo de comparación del Dashboard ya llega a 4.5:1 de contraste en tema oscuro.

---

## 2026-12-03 — Control de Equipos avisa cuando falta la razón social emisora

Solo en local; sin publicar.

### Corregido

- Sin una razón social activa con RFC, confirmar un préstamo respondía error 500. Ahora responde 409 `EMISORA_NO_CONFIGURADA` con un aviso legible y el préstamo sigue en borrador.
- En el mismo caso, una firma subida quedaba guardada sin que la carta se regenerara, y ya no se podía volver a subir. Ahora se rechaza antes de guardarla.

---

## 2026-12-03 — GOCreate se instala en el celular y tiene barra inferior

Solo en local; sin publicar. Falta probar la instalación en un teléfono real (necesita HTTPS, es decir, desplegar).

### Agregado

- Aplicación instalable: manifiesto, iconos (isotipo naranja sobre negro), ventana propia sin barra del navegador y pantalla de «sin conexión».
- Pantalla pública «Descargar aplicación» (`/instalar`), con botón de instalar donde el navegador lo ofrece y pasos por equipo donde no. Se llega desde el menú de perfil.
- Barra inferior en celular (menos de 768 px): hasta tres secciones según el rol, botón central para nuevo ticket o nuevo préstamo y «Menú». Se esconde mientras se escribe. La lógica está en `shell/barra/logica.js` (`node --test src/shell/barra/logica.test.mjs`).
- El servidor entrega `sw.js` y el manifiesto con su tipo y `Cache-Control: no-cache`.

### Actualizado

- El color de la barra del sistema sigue al tema (negro o blanco).

### Eliminado

- En celular, las pestañas flotantes de módulo y el botón de hamburguesa de la cabecera: los sustituye la barra inferior.

El service worker solo guarda la pantalla de «sin conexión» y su icono: no deja datos ni pantallas de la aplicación en el teléfono.

---

## 2026-12-03 — Estilo NeoFilms en cabecera, menús y paneles

Solo en local; sin publicar. Detalle de valores: `DESIGN_SYSTEM.md` §Receta de cristal.

### Actualizado

- Cabecera, menús laterales y selector Presupuestos / Equipos: negros (blancos en tema claro) y translúcidos, sin degradado naranja ni resplandor.
- Paneles y tarjetas con fondo un escalón arriba del de la página y canto visible; texto secundario y atenuado con más contraste; líneas entre filas de tabla más marcadas.
- Sección activa del menú con tinte y aro naranja y marcador a la izquierda.
- Botón de tema y de perfil circulares e iguales; en la cabecera quedan las iniciales y el nombre y rol pasan al menú.
- Al desplazar, el contenido que pasa bajo la cabecera se desvanece.

### Eliminado

- `design/LiquidGlow.jsx` (el resplandor que seguía al cursor).

---

## 2026-12-03 — Inicios de Presupuestos y Equipos con pendientes y acciones por rol

Solo en local; sin publicar. Receta: `AVANCES/optimizacion/07-pagina-inicio-tarjetas-de-funciones.md`.

### Actualizado

- La portada de Presupuestos saluda y muestra arriba las acciones principales (Nuevo gasto, Nuevo ticket, Nuevo préstamo, según el rol) y los pendientes: tickets por validar, préstamos atrasados, firmas, colas de aprobación y borradores. Cada pendiente lleva a su pantalla.
- Las tarjetas de acceso se filtran por rol y ahora incluyen Validación; `SectionCard` pasa de cristal a superficie plana.
- El rol creador conserva su presupuesto y el conteo de sus tickets.
- «Nuevo gasto» abre el formulario en Gastos Generales (`/gastos-generales?nuevo=1`).
- El menú de Equipos toma sus destinos de `modules/equipos/navegacion.js`, compartido con las portadas.
- La lógica de qué se muestra está en `shell/inicio/logica.js` (`node --test src/shell/inicio/logica.test.mjs`).
- La portada de Equipos sigue el mismo orden. Sus tarjetas son las del menú (un creador ya no ve Dashboard, Activos ni Aprobaciones) y marketing básico ya no recibe un error al entrar.

### Corregido

- «Requiere atención» del inicio de Equipos mostraba a un creador préstamos que no podía abrir. Ahora se arma con el listado de préstamos, que el servidor acota por persona.

- Móvil: las pestañas flotantes de módulo ya no quedan encima de los formularios (`z-[45]`, debajo de los modales) ni tapan el final de las páginas.
- Móvil: en pantallas bajas «Registrar Ticket» quedaba fuera de la ventana; ahora el formulario se desplaza (probado a 375×780, 375×667 y 320×568).

### Pendiente

- El formulario de gasto (`GeneralExpenseModal`) tiene el mismo recorte en pantallas bajas: a 320×568 no se alcanza «Registrar Gasto».
- `/api/equipment/dashboard` sigue sin filtrar por usuario: la portada ya no lo usa, pero el endpoint entrega folios y responsables de todos a quien tenga `equipos_inventario:ver`.

---

## 2026-12-03 — Correo por Resend con diseño propio

### Agregado

- Envío por la API de Resend con bandeja de salida, reintentos sin duplicar y modos simulado / prueba / producción.
- Pestaña **Correo** en Administración del Sistema (solo superadmin): API key cifrada, remitente, modo, avisos, correo de prueba y bandeja.
- Plantillas con diseño propio y avisos nuevos: préstamo autorizado, devolución registrada, préstamo vencido, ticket por validar, ticket resuelto, cuenta creada y contraseña restablecida.
- Dependencia `cryptography`. Detalle: `docs/correo/correo-resend.md`.

### Eliminado

- Envío por SMTP (`mailer.py`, `notificaciones.py`, `plantillas_correo.py`, `/api/notifications`). La tabla `notification_log` queda como historial.

### Pendiente en cada entorno

- Capturar la API key y el remitente en la pestaña y activar el modo. **Pendiente en producción.**

---

## 2026-10-19 — Paquete `ADMIN_USUARIOS`: administrar cuentas sin ser superadmin

### Agregado

- **Paquete aditivo `ADMIN_USUARIOS`** (solo concedible a rol base `admin`, solo lo concede un superadmin): delega el alta y soporte de cuentas sin dar superadmin. Abre dos acciones nuevas de `usuarios`: `administrar_cuentas` (`/api/users/*`: listar, crear, editar nombre/correo/rol, activar/desactivar, desbloquear, resetear contraseña) y `ver_roles` (solo lectura del catálogo y de los paquetes de cada usuario). No reutiliza `usuarios:gestionar` porque esa también guarda Empresas y Notificaciones.
- **Límites impuestos por el backend**: el delegado solo opera sobre cuentas por debajo de admin — no ve ni toca superadmins, no toca admins (ni la suya), no crea ni promueve a nadie a `admin`, no toca al titular de la firma de Equipos, y no concede ni revoca paquetes (solo los ve). Sigue sin acceso a Auditoría, Empresas ni Notificaciones.
- Un paquete restringido por rol base se ignora si el usuario ya no tiene ese rol, y cambiar a un admin a otro rol le revoca el paquete.
- UI: "Administración" en el menú de perfil y pestañas Usuarios / Roles y Permisos para el delegado (sin Asignaciones, sin tabla de superadmins, sin acciones sobre admins, sin la opción de rol "Administrador").
- `crud.list_users` acepta `exclude_roles` (lista). Detalle: `docs/presupuestos/auth/admin-usuarios-delegado.md`.

### Pruebas

- Nuevo `tests/test_admin_usuarios_delegado.py` (32 casos); ajustada la tabla de superadmin en `tests/rbac/test_permisos_efectivos.py`.

### Pendiente en cada entorno

- Correr `python migrate_rbac_aditivo.py` desde `backend/` (idempotente) para sembrar el paquete. **Pendiente en producción.**

---

## 2026-10-19 — Cambio de rol a/desde `creador` ya mantiene el perfil de creador

### Corregido

- **Pasar un usuario (p. ej. un `admin`) a rol `creador` no creaba su perfil de creador**: quedaba una cuenta `creador` sin `creator_id`, invisible para tickets/ciclos/Equipos, y crearlo a mano fallaba con "ya existe ese correo". Ahora `PUT /api/users/{id}` lo resuelve solo: si el usuario no tiene perfil lo **crea** (nombre = nombre completo, sin ciclo; se configura en Admin → Creadores) y lo enlaza; si tenía uno inactivo de antes lo **reactiva**; si se manda un `creator_id` explícito lo **vincula** (404 si no existe, 409 si ya es de otro usuario). Un creador sin perfil (dato roto previo) se repara al editarlo.
- **Sacar a alguien del rol `creador` desactiva su perfil** (`is_active=False`, conserva tickets/historial y el enlace para poder reactivarlo si vuelve). Ya no sale en las listas de activos (p. ej. beneficiarios de Equipos).
- La respuesta del PUT trae `creador_accion` (`creado|reactivado|vinculado|desactivado`) y `creador_nombre`; el formulario de edición avisa **antes de guardar** qué va a pasar y confirma con un aviso al guardar.
- `PUT /api/users/{id}` ya no desvincula el creador por recibir `creator_id: null` ni acepta un `creator_id` para un rol que no es `creador` (400, igual que el POST).
- **`POST /api/creators/` ya no deja un creador huérfano** cuando el username/email ya existe: el conflicto se revisa antes de crear y creador + usuario se guardan en una sola transacción.
- Desactivar/reactivar la **cuenta** de un usuario `creador` (`PATCH /estado`) también desactiva/reactiva su perfil. Desactivar el perfil desde Admin → Creadores sigue sin tocar la cuenta (la gestión de usuarios es solo de superadmin, R4).

### Pruebas

- Nuevo `tests/test_cambio_rol_creador.py` (16 casos).

---

## 2026-10-09 — Reporte del Dashboard: de PDF a HTML autocontenido

### Actualizado

- **El reporte del Dashboard de Presupuestos ya no es un PDF: es un HTML autocontenido para compartir** (`GET /api/dashboard/report.html`, reemplaza a `/report.pdf`). Pestañas Resumen / Creadores / Gastos generales / Gastos operativos, modo claro/oscuro, filtros por responsable/marca/rubro y tooltips. Los datos se incrustan como JSON dentro del archivo (nunca consulta la API ni pide sesión); lo único externo son las fuentes de Google, con respaldo de sistema. Al imprimirlo/guardarlo como PDF sale en tema claro con todas las secciones seguidas. El botón del Dashboard dice "Descargar reporte". Detalle: `docs/presupuestos/reporte-html-dashboard.md`.
- **Alertas y textos automáticos generados por reglas** (`backend/app/reporte_dashboard.py`): creador que excedió su ciclo, creador que gastó sin ciclo asignado, tickets pendientes, un gasto que pesa >= 30% de su sección, categoría que subió >= 50% (y >= $500) vs el periodo anterior, frase de reparto del gasto y "Notas sobre los datos" (ciclo vigente vs periodo, creadores sin ciclo, tickets 14 vs gráfica, comparativo parcial).
- `crud.get_top_expenses`: el top global respeta `limit` (antes fijo en 3 sin `tipo`); el dashboard normal sigue pidiendo 3, el reporte pide 5.
- **Estilos de GOCreate sobre la estructura original del HTML de marketing** (solo CSS, sin rediseñar el marcado): fondo oscuro con ruido y retícula, cristal en encabezado y pestañas, naranja como acento, tema claro con neutros de marca, animación de entrada (respeta `prefers-reduced-motion`). Sin imágenes ni logo (nada que falle al compartir); fuentes Nunito/Inter/JetBrains Mono incrustadas en base64 desde `backend/app/reporte_assets/`, sin Google Fonts ni internet.
- Un periodo con una sola fecha (solo "Desde" o solo "Hasta") ya no se etiqueta "Todo el histórico".

### Eliminado

- `backend/app/pdf/dashboard_reporte.py`, `dashboard_graficas.py`, el logo `pdf/assets/isotipo-go-naranja.png`, los estilos de portada/KPI/tabla de `pdf/estilos.py` y `tests/test_dashboard_report_pdf.py`. `estilos.py`/`plantilla.py`/`responsiva.py` (carta responsiva de Equipos) siguen igual en lo demás.

### Seguridad

- Nombres y descripciones son texto libre: el JSON se serializa con `<`, `>`, `&` escapados y la plantilla escapa todo valor antes de `innerHTML` (probado con `</script><img onerror>` en una descripción).

### Pruebas

- Nuevo `tests/test_dashboard_report_html.py` (headers, permisos, datos, top 5, escape de texto libre, periodo/comparativo, alertas y notas). E2E `presupuesto-flujo-completo.spec.js` actualizado a la descarga HTML.

---

## 2026-09-30 — Reporte del Dashboard en 5 páginas temáticas

### Actualizado

- **El PDF del dashboard se reorganiza en 5 páginas temáticas, cada tema en página nueva** (`backend/app/pdf/dashboard_reporte.py`): 1 Portada (logo isotipo naranja + datos de presentación, fondo de tinte naranja), 2 PRESUPUESTOS DE CREADORES en verde `#00A36E` (Transacciones por Mes, Gastos por Marca, Uso de Presupuesto por Creador y Tickets Subidos por Día, que se mueve aquí), 3 GASTOS GENERALES en azul, 4 GASTOS OPERATIVOS en morado, 5 RESUMEN GENERAL en naranja (grilla de KPIs —ahora toda naranja—, donut de distribución, barras comparativas y Top 3). El contenido puede desbordar de forma natural a una página extra (aceptado por marketing); sin truncados ni ajustes forzados. La ruta, el nombre de archivo y los permisos no cambian.
- **Un color fijo por tema** en títulos, barras, gráficas y acentos; las gráficas de dos series usan el color del tema + una sombra clara del mismo color (se elimina la mezcla turquesa/ámbar; TURQUESA sale de `estilos.py`). ÁMBAR queda solo para las líneas "pendiente" de las tarjetas KPI.
- **Nuevo donut "Distribución del Gasto del Período"** (Creadores / Gastos Generales / Gastos Operativos en verde/azul/morado, con leyenda) y **barras "Este Período vs Anterior"** (solo en periodo único con dato anterior), lado a lado en la página de resumen para que quepa en una hoja — calculados dentro del módulo PDF con los datos ya existentes; cero lógica nueva en CRUD y sin cambios en la ruta.
- **Las páginas de Gastos Generales y Gastos Operativos llevan datos específicos además de sus gráficas**: tabla "Mayores Gastos Generales" (top 5 del período, con su marca) y "Mayores Gastos Operativos" (top 5, con su rubro) más la tabla de totales exactos por rubro. `crud.get_top_expenses` gana parámetros `tipo`/`limit` — sin `tipo` conserva exactamente el top-3 mixto que ya ve el dashboard.
- **Nuevo recuadro "GENERALES + OPERATIVOS" en la grilla de KPIs del resumen**: la suma de gastos generales y operativos del período, junto a la tarjeta de Gastos Operativos (solicitado por marketing, 30/09/2026).
- **Fuente**: `tabla_num` pasa de Courier-Bold a Helvetica para que los números no parezcan de otra familia (todo el reporte queda en Helvetica). La carta responsiva conserva Courier por diseño.
- **Logo**: `isotipo-go-naranja.png` copiado de `frontend/src/assets/logos/` a `backend/app/pdf/assets/` y cargado relativo a `__file__` con fallback a solo-texto si falta.

### Corregido

- **El resumen en modo periodo único (donut + comparación lado a lado) salía desordenado y recortado hacia la izquierda**: la tabla se armó con dos FILAS de una celda en vez de una fila con dos celdas (`Table(columnas, ...)` vs `Table([columnas], ...)`) y los `Drawing` desbordaban sus celdas. Ahora es una fila con dos celdas y paddings en cero, y la leyenda del donut va apilada debajo del pie (`grafica_donut(..., leyenda_abajo=True)`) para que los montos largos no desborden la columna. De paso se corrigió `columnMaximum` de la leyenda: en reportlab 5.0 es items POR columna (`nCols = ceil(n/columnMaximum)`), así que con 1 salía en fila horizontal; ahora se apila con `len(segmentos)`. Encontrado con un PDF real descargado de producción (09-01..09-30), verificado por coordenadas de texto con PyMuPDF.
- **El index del SPA se sirve ahora con `Cache-Control: no-cache`** (`main.py`): sin ese encabezado, el navegador cacheaba heuristicamente el cascarón de la app (FileResponse solo manda Last-Modified/ETag) y podía seguir corriendo un frontend desactualizado — caso real en producción: un bundle anterior al 01/09 seguía generando el PDF del dashboard client-side aunque el backend ya era nuevo.

### Pruebas

- Backend: 895 passed, 1 skipped (antes 894). Actualizados: `test_dashboard_report_pdf.py::test_sin_datos_no_revienta`, `::test_pdf_sin_gastos_omite_el_top3` (mensajes "sin datos" ahora por página temática). Nuevos: `::test_rango_vacio_genera_exactamente_5_paginas`, `::test_cada_pagina_tiene_su_tema_en_rango_vacio`, `::test_el_logo_aparece_en_la_portada`, `::test_donut_aparece_cuando_hay_datos`, `::test_comparacion_este_periodo_vs_anterior_solo_en_periodo_unico`, `::test_paginas_de_gastos_tienen_sus_propios_tops`, `::test_resumen_muestra_suma_generales_mas_operativos`, `test_permissions.py::test_spa_index_va_con_cache_control_no_cache`.

---

## 2026-09-07 — Dos bugs de la carta responsiva (centrado de firma + número de versión)

### Corregido

- **La imagen de la firma salía pegada a la izquierda de su columna** en vez de centrada, aunque el trazo dentro de la imagen ya estuviera centrado. La tabla de firmas (`plantilla.py`) no tenía ningún `ALIGN` en su `TableStyle` — dentro de una celda de `Table`, el `hAlign="CENTER"` propio del flowable de imagen no se respeta; ReportLab usa la alineación de la celda, que por default es izquierda. Se agregó `("ALIGN", (0, 0), (-1, -1), "CENTER")`.
- **El pie del PDF siempre decía "Versión 1"**, sin importar la versión real (v2, v3…). `crud_loans.generar_responsiva()` calculaba bien la versión para el nombre del archivo y la fila de `responsiva_doc`, pero nunca se la pasaba a `responsiva.generar_a_disco()` — que tiene `version: int = 1` de default y nadie lo sobreescribía. Encontrado al verificar visualmente el fix anterior (regeneré una responsiva real para confirmar el centrado y noté que decía "Versión 1" en un archivo que ya era v3/v4).

### Pruebas

- Backend: 801 passed, 1 skipped (antes 800). Nuevo: `test_responsiva_pdf.py::test_el_pdf_imprime_su_propio_numero_de_version`.
- Verificado visualmente: se regeneró la responsiva de un préstamo real (renderizada a imagen con PyMuPDF) confirmando que la firma queda centrada y el pie dice la versión correcta.

---

## 2026-09-07 — La responsiva refleja cada firma de inmediato (revisión 3)

### Corregido

- **La carta responsiva no mostraba una firma ya capturada hasta que la otra persona también firmara.** El PDF solo se regeneraba cuando `firmas_completas` pasaba a `True` (la segunda de las dos firmas) — quien firmaba primero no veía su propia firma reflejada, aunque ya estuviera guardada (`media_asset` la tenía; el PDF no). Ahora `POST /api/loans/{id}/media` regenera la responsiva con **cada** firma que se sube, en el orden que sea: la v2 (tras la primera) muestra esa firma y sigue diciendo "FIRMA PENDIENTE" solo para la que falta; la v3 (tras la segunda) ya no dice nada. Nunca se sobrescribe una versión anterior.
- El correo "Firma completada" ahora se manda con **cada** firma, no solo la última, con el mensaje ajustado ("sigue pendiente la firma de…" cuando aplica). Requirió agregar un sufijo `:{kind}` al tipo de aviso (`firma_completada:firma_entrega` / `:firma_responsable`) para no chocar con la idempotencia de `notification_log` (antes solo podía pasar una vez en la vida del préstamo). De paso se corrigió un bug de regresión que este mismo cambio habría introducido: `reintentar_fallidos` comparaba el tipo completo contra la lista de "lleva adjunto", así que un reintento de un correo con sufijo perdía el PDF adjunto — ahora compara contra el tipo base.
- Documentación actualizada: `docs/equipos/firma-pendiente-al-confirmar.md` ya describía este comportamiento como el deseado (aspiracional, nunca verificado contra el código real) — el código ahora sí lo cumple.

### Pruebas

- Backend: 800 passed, 1 skipped (antes 799). Actualizados/renombrados: `test_api_prestamos.py::test_cada_firma_genera_su_propia_version_de_responsiva`, `test_aprobacion.py::test_la_bitacora_registra_el_ciclo_completo`, `test_responsiva_pdf.py::test_cada_firma_actualiza_la_responsiva_de_inmediato`. Nuevo: `test_notificaciones.py::test_reintentar_conserva_el_adjunto_con_el_sufijo_de_firma` (regresión del bug de `reintentar_fallidos`).

---

## 2026-09-07 — Creadores como beneficiarios de Equipos (I9)

Luz verde explícita de Jose.

### Agregado

- **El rol base `creador` gana acceso a Control de Equipos**: `equipos_inventario:ver` + `equipos_prestamos:{solicitar,ver_propios,registrar_devolucion}` (mismo set que ya tenía `colaborador_mkt`, nunca `equipos_aprobacion`). Aplica automáticamente a todo creador tras `migrate_rbac_aditivo.py`, sin asignación por persona.
  - Menú reducido a 4 vistas: Inicio, Inventario (solo lectura), Nuevo préstamo, Historial — Dashboard y Activos se ocultan **por rol** en `EquiposSidebar.jsx` (comparten permiso con Inicio/Historial, no eran ocultables solo con permisos).
  - El formulario de préstamo ya no pide el beneficiario en texto libre: se elige de una lista de creadores reales (`GET /api/creators/`, extendido con `user_id`/`email` del `User` vinculado — sin endpoint nuevo) — con una opción "Otro (no es creador)" que conserva el texto libre para cuando el beneficiario de verdad no tiene cuenta. Si quien llena el formulario **es** un creador, se autoasigna sin elegir nada, reforzado también en el servidor (`crud_loans.crear()` ignora cualquier `responsable_user_id` ajeno que mande un creador).
  - Nuevo botón "Registrar devolución" en la Ficha del préstamo (antes solo vivía en la tabla de Activos) — resuelve que un creador, sin esa pestaña, pueda registrar la suya; de paso queda disponible para cualquier rol.
  - Detalle completo: `docs/equipos/creadores-como-beneficiarios.md` (nuevo).

### Pruebas

- Backend: 799 passed, 1 skipped (antes 786) — nuevos en `test_permisos_efectivos.py`, `test_catalogo_contrato.py`, `test_api_prestamos.py`, `test_api_inventario.py`, `test_permissions.py`; dos conteos/premisas preexistentes que este cambio invalidaba a propósito se actualizaron (`test_migracion_y_seeds.py` esperaba 115 filas de permisos, ahora 119; un test afirmaba que un creador no veía nada de Equipos).
- E2E nuevo: `frontend/e2e/equipos-creador.spec.js` (4 casos, servidor real) — menú de 4 vistas, Inventario de solo lectura, flujo completo (crear → fotos → confirmar → firmar → Historial → registrar devolución desde la Ficha).

---

## 2026-09-04 — Firma pendiente al confirmar, revisión 2 + titular de la firma (Control de Equipos)

Luz verde explícita de Jose para los tres cambios de este bloque.

### Actualizado

- **Rediseño de las firmas de préstamo (revisión 2)**: `POST /api/loans/{id}/confirmar` ya no exige ninguna firma (antes exigía al menos una) — solo las fotos de entrega siguen siendo obligatorias. El préstamo pasa a `prestado` con las dos firmas pendientes siempre; se completan después, cada una por su lado, sin bloquear la reserva del equipo ni la devolución. `firmas_completas` sigue bloqueando únicamente las dos rutas a `completado` (`confirmar-devolucion`, `cerrar-incidencia`).
  - Las firmas ya nunca se aceptan en `borrador` (antes sí); solo en `prestado`/`pendiente_confirmacion`/`incompleto`.
  - `firma_entrega` (aprobador) y `firma_responsable` (beneficiario) dejan de ser una sola pareja simétrica: cada una tiene su propio dueño y su propio candado (ver el paquete `TITULAR_FIRMA_EQUIPO` más abajo para `firma_entrega`; `firma_responsable` sigue abierta a cualquiera con `equipos_prestamos:solicitar`, porque el beneficiario puede no tener cuenta en GOCreate).
  - `LoanRow.firma_pendiente` (booleano único) se separó en `firma_entrega_pendiente` / `firma_responsable_pendiente` — Activos, Historial y las tres colas de Aprobaciones ya no pueden confundir cuál firma falta.
  - El formulario de préstamo (`/equipos/nuevo`) ya no tiene paso de Firmas (quedan 3 pasos: Datos, Equipos, Fotos) y ahora pide los datos del **Beneficiario** (nombre + correo, texto libre) en el paso 1 — el solicitante ya no se asume como beneficiario.
  - Aprobaciones tiene una cola nueva, "Firmas pendientes", y el sidebar de Equipos muestra un badge numérico contándolas (mismo patrón que Presupuestos).
  - Detalle completo y ejemplos: `docs/equipos/firma-pendiente-al-confirmar.md` (reescrito de punta a punta; la revisión 1 documentada ahí antes nunca llegó a producción).

- **Nuevo paquete aditivo `TITULAR_FIRMA_EQUIPO`, kind singleton**: solo un usuario a la vez puede tenerlo — concederlo a alguien nuevo revoca automáticamente al anterior (`crud_rbac.conceder`). Se asigna en `/administracion-sistema` → Asignaciones, igual que cualquier otro paquete (con aviso en la UI de que es único). Sirve para dos cosas: (1) mientras nadie ha firmado `firma_entrega`, su nombre aparece por default en la carta responsiva en vez de un espacio en blanco; (2) es, en la práctica, el único que puede subir `firma_entrega` — verificado por **identidad** (`current_user.id == titular.id`), no por permiso.
  - Nuevo endpoint `GET /api/loans/titular-firma-equipo` (`{user_id, nombre, soy_titular}`) para que la Ficha del préstamo y Aprobaciones sepan a quién pintarle el botón "Firmar" del aprobador.

### Corregido

- **CRÍTICO: superadmin (y cualquier `APROBADOR_EQUIPO` que no fuera el titular) podía firmar `firma_entrega`.** El candado original validaba por `rbac.tiene_permiso()`, que tiene el bypass de superadmin (`*` abre todo) integrado — una firma que "cualquier admin puede poner" no es una firma. Corregido comparando identidad directa contra el titular (`crud_rbac.titular_firma_equipo`), sin pasar por el motor de permisos genérico. El resto de acciones de aprobación (autorizar entrega, confirmar devolución, cerrar incidencia) siguen abiertas a cualquiera con `APROBADOR_EQUIPO`, sin cambio — la restricción es solo sobre la firma en sí.
- **`AdminView.jsx` (`/administracion`) tiraba la pantalla completa** con `ReferenceError: Cannot access 'cycleHistory' before initialization` — un `useSortable(cycleHistory, ...)` quedó declarado antes que el `useState` de `cycleHistory` al agregar los encabezados ordenables de tablas. Reordenado.
- **`/equipos/nuevo`, paso 2**: el card de "En este préstamo" (columna derecha) le faltaba el padding (`p-4`) que sí tiene el de la izquierda — se veía sin estilos ("delgado") en cuanto se agregaba un equipo.

### Pruebas

- Backend: 794 passed, 1 skipped (antes 786) — nuevos/actualizados en `test_loan_state.py`, `test_api_prestamos.py`, `test_aprobacion.py`, `test_media.py`, `test_notificaciones.py`, `test_responsiva_pdf.py`, `test_migracion_y_endpoints.py`.
- E2E (`equipos-flujo-completo.spec.js`, servidor real, 8 casos): actualizado para el wizard de 3 pasos y verificado en vivo contra un backend+DB aislados; de paso se corrigieron dos desfases preexistentes del archivo (selector de foto obsoleto, scoping de colas de Aprobaciones por `data-testid` en vez de `<section>`, que no existía en el markup real).
- De paso, corregido un drift preexistente no relacionado: a `frontend/.../mock/fixtures/permisos_catalogo.json` le faltaba `APROBADOR_PRESUPUESTOS` frente a su contrato congelado — ya sincronizados (`contrato-fixtures.spec.js` en verde).

---

## 2026-08-21 — Módulo Gastos Operativos

### Agregado
- **Nuevo módulo Gastos Operativos**, hermano de Presupuestos y Equipos: acumulador de gastos por **rubro** (catálogo propio editable), **aislado de marketing** (tablas, dashboard y exportación propios; sus totales no entran en ningún reporte de marketing). Sin ciclo, sin validación, sin límite.
  - Backend: tablas `expense_rubros` y `operational_expenses` (`models_operativos.py`); dos fechas (`fecha_gasto` manual define el mes, `upload_date` automática); comprobante obligatorio; **solo borrado lógico**. Endpoints `/api/rubros` (catálogo) y `/api/operational-expenses` (alta multipart, listado con filtros, descarga de comprobante autenticada, borrado lógico, `dashboard`, `export`). `crud_operativos.py`, `schemas_operativos.py`, seed idempotente `seed_gastos_operativos.py`.
  - RBAC: módulo `gastos_operativos` (`ver`/`crear`/`borrar`/`exportar`/`gestionar_rubros`) y rol base nuevo `operativo` (solo este módulo). Acceso: `admin`, `superadmin`, `operativo`; marketing sin acceso. Reflejado en el contrato congelado `permisos_catalogo.json`.
  - Frontend: módulo `modules/gastos-operativos/` (Layout + sidebar + Registro/Dashboard/Rubros), tercer tab en el switch de módulos (gateado por permiso), con cámara en móvil para el comprobante y visor de imágenes compartido.
  - Pruebas: `tests/operativos/` (16) + RBAC y migración/seeds actualizados; `DeleteConfirmModal` ahora oculta el borrado físico cuando el llamador no lo provee.
- Documentación: `docs/gastos-operativos/plan-implementacion.md` y `docs/gastos-operativos/manual-usuario.md`; regla crítica en `CLAUDE.md`; índice en `docs/README.md`.

---

## 2026-08-19 — Reset de contraseña entre superadmins (R4.1)

### Agregado
- **`POST /api/users/{id}/reset-password-superadmin`** — un superadmin puede resetear la contraseña de OTRO superadmin desde la app (antes solo con el script de servidor): contraseña temporal + `must_change_password`, revoca sesiones, desbloquea si estaba bloqueada, audita con `action="password.reset_superadmin"`. Nunca sobre uno mismo; rol y estado siguen inmutables; no reactiva cuentas desactivadas (divergencia deliberada del script de emergencia).
- **`exclude_role` en `GET /api/users/`** — filtro server-side para que la tabla principal excluya superadmins sin romper la paginación.
- **`backend/crear_superadmin_extra.py`** — siembra un segundo superadmin local (la API no puede crearlos por diseño; `seed_auth` solo crea si no existe ninguno).
- **UI**: tabla separada "Superadministradores" en la gestión de usuarios (los superadmin no tienen opción de editar) con botón dedicado "Resetear contraseña" y **confirmación fuerte** — el botón solo se habilita tecleando el username exacto del objetivo. `PasswordTemporal` extraído a componente propio.
- Tests: +8 casos (200 con segundo superadmin verificando temp/must_change/token_version/lockout/revocación/audit, login con la temporal, 400 self, 400 destino no-superadmin, 404, 403 admin, 401 sin token, `exclude_role`).

### Actualizado
- CLAUDE.md: regla de inmutabilidad enmendada (rol/estado inmutables; contraseña reseteable por otro superadmin) y conteo de pruebas.
- `docs/presupuestos/auth/auth-arquitectura.md`: sección R4.1, fila de la matriz y notas.

---

## 2026-08-18 — Diagnóstico de seguridad + lote de calidad (pulido UX/a11y/repo)

### Corregido (seguridad)

- **CRÍTICA: contraseñas en texto plano en `audit_log`.** El middleware de auditoría capturaba el body JSON de todo `/api/*` salvo login: cada cambio de contraseña y cada alta de usuario persistía la credencial en claro (con bypass vía `POST /api/auth/login/`). Ahora: redacción por campo (password/current_password/new_password/token/secret/authorization) + exclusión de change-password/refresh + comparación de rutas sin trailing slash.
- **CRÍTICA: auto-aprobación de tickets por cualquier rol no-creador.** `usuario`/`colaborador_mkt`/`marketing_*` podían crear tickets auto-aprobados que descontaban presupuesto de cualquier creador. Ahora solo `admin`/`superadmin` auto-aprueban; todo rol nuevo nace `pendiente`.
- **ALTA: `GET /api/tickets/` listaba todo a cualquier sesión** (montos, notas, `file_path` de disco). Ahora 403 para roles sin Presupuestos (`ROLES_CON_TICKETS`, misma allowlist que `download_file`).
- Test de regresión de path traversal del fallback SPA (el hotfix del 18/08 no tenía test) + 2 tests obsoletos corregidos + fixtures nuevos (`usuario`, `colaborador_mkt`).

### Agregado (calidad)

- **Página 404 personalizada** en ambos módulos (antes: redirección silenciosa a `/` o área vacía) — `design/NotFoundPage.jsx` + spec e2e.
- **ErrorBoundary global** con pantalla de recuperación (el crash de ApexCharts del 15/07 dejó pantalla en blanco; no volverá a pasar).
- **Título del documento por ruta** ("Dashboard · GOCreate") en las 21 pantallas — hook `usePageTitle`.
- **Anillo de foco visible** (`:focus-visible` global, naranja de marca) para navegación por teclado.
- **README.md raíz** (GitHub ya no muestra página vacía), `.editorconfig`, `.nvmrc` (Node 24), Prettier (`npm run format`, adopción gradual), `package.json` saneado (nombre actualizado, description, engines).
- **Versión visible en la UI** ("GOCreate v1.1.0" en el menú de perfil; `version` de package.json inyectada por vite) + meta description, `theme-color` y `apple-touch-icon` 180×180.
- **ScrollToTop** en cambio de ruta (`behavior: instant` — el smooth global se sentía como bug).
- **Paleta de comandos (Ctrl+K)**: se hizo descubrible con un hint en el header, se detectó que nunca se conectó a nada (cero comandos registrados, siempre "Sin resultados") y, por decisión de producto en la prueba manual, **se eliminó por completo** (infraestructura + hint + atajo).
- **Formateador de moneda compartido** `formatMXN` (`design/formatos.js`) — elimina 11 copias idénticas del Intl es-MX; salida byte-idéntica.
- **Acentos consistentes** en mensajes visibles al usuario del backend (5 rezagados).

### Estado de pruebas

Suite backend: **680 passed, 1 skipped** (era 669/2-failed antes del diagnóstico). Build frontend: verde. `pip-audit`: 0 vulnerabilidades; `npm audit`: 2 moderadas en react-router (fix disponible en v7.18.2, requiere migración major — planificado).

### Documentación

- `docs/seguridad/diagnostico-seguridad-2026-08-18.md` — informe completo: 2 críticas / 3 altas / 10 medias / 13 bajas, con plan de remediación priorizado.

---

## 2026-08-04 — Renombre a GOCreate

### Actualizado
- Nombre del proyecto: **Ready2Go** → **GOCreate**. Actualizadas las menciones de marca en `CLAUDE.md`, `status.md`, `context.md`, `RISKS.md`, `BACKLOG.md`, `MVP_BREAKDOWN.md`, `avances_diarios.md`, `docs/`, frontend (`LoginPage.jsx`, `Header.jsx`, `index.html`) y backend (correos, PDF, logger, `.env.example`).
- El repo de GitHub **no** se renombro: sigue en `github.com/integracionesia-maker/Ready2Go` (decision explicita, para no romper los remotes de Jose/Beni sin coordinar). Las referencias textuales a esa URL se dejaron intactas.

---

## 2026-07-27 (tarde) — Integracion a master, contrato de API v1 y reparto en carriles

### Agregado
- `docs/contratos/` — **contrato de API v1, congelado.** Es la frontera entre los dos carriles de trabajo: HTTP, no un archivo.
  - `API_EQUIPOS_v1.md`: 24 endpoints con permiso, request, response de ejemplo y codigos de error; maquina de estados del prestamo; reglas de fecha y atraso; limites y validacion de media.
  - `permisos_catalogo.json`: 7 modulos, sus acciones, los 8 paquetes del RBAC aditivo y las reglas del motor.
  - `auth_me.json`: forma exacta de `GET /api/auth/me` con el campo `permisos`.
  - `tokens_marca.md`: colores y fuentes para el PDF del servidor.
  - `fixtures/`: 8 equipos de la auditoria del 10/06, 3 razones sociales, un prestamo demo como criterio de aceptacion del payload, y los codigos de error feos (409, 403, 503, 413, 422, 401).
  - `CHANGELOG_CONTRATO.md`: lo que se aparta del plan y por que.
- `docs/ASIGNACION_EQUIPOS.md` en cada rama de trabajo — tareas ordenadas y atomicas, rutas propias, rutas fuera de alcance, como se reporta y definicion de terminado. Cada rama lleva solo la suya.

### Actualizado
- `master` = integracion del plan (`--no-ff`) + contrato v1. Replicado a las tres ramas.
- `status.md` — Fase 5 Build, sin bloqueo, carriles declarados.

### Decisiones
- **Corte del trabajo por capa**, frontera en el contrato HTTP. Interseccion de codigo entre carriles: cero archivos. De 47 archivos en disputa, 41 se resuelven por pertenencia de capa; los 6 de gobernanza pasan a integracion.
- **Rutas de la API unificadas en ingles** (`/api/equipment/dashboard`, no `/api/equipos/dashboard`): mezclar idiomas en el mismo recurso garantiza un bug de cliente.
- Tres huecos del plan cerrados en el contrato: miniatura de 96px generada en servidor (sin ella el inventario baja 3 MB por thumb), recuperar borrador propio (`?estado=borrador&mios=1`), y busqueda por folio (la ficha se navega por folio, la API solo hablaba por id).
- El listado de inventario devuelve `tenedor_actual`, `fecha_regreso_esperada`, `atrasado` y `dias_atraso` en la propia fila: la pantalla los pinta sin un segundo request.
- **Los documentos de estado de la raiz quedan congelados para los carriles.** Cada uno reporta en sus propios archivos bajo `docs/`; la consolidacion es de la integracion. Evita el conflicto de merge garantizado en markdown de linea por fila.

### Pendiente asentado
- `openapi_equipos_v1.json` no existe todavia: se genera del servidor cuando existan los primeros endpoints y se congela. Hasta entonces manda `API_EQUIPOS_v1.md` y la prueba guardia va en `skip` con el motivo escrito.

### Limpieza
- Rama remota basura `origin` eliminada (cero commits propios, respaldada con tag y bundle antes de borrar). El remoto queda con master y las tres ramas de trabajo.

---

## 2026-07-27 — Renombre a Ready2Go + plan de integracion de Control de Equipos (Fase 3.5)

### Agregado
- `docs/PLAN_QUIRURGICO_EQUIPOS_27_07_26.md` — plan quirurgico completo del modulo Control de Prestamo de Equipo: contexto de la reunion con marketing, decisiones tomadas, RBAC aditivo (3 tablas + motor deny-by-default), modelo de datos de 11 tablas, maquina de estados del prestamo, API nueva (24 endpoints), PDF de responsiva en servidor versionado, notificaciones SMTP con log idempotente, direccion visual liquid glass, 22 hallazgos de revision adversarial, plan de trabajo en 9 paquetes, verificacion y rollback.
- `docs/maqueta/CONTROL_DE_EQUIPOS_maqueta_mkt.htm` — maqueta HTML de marketing como especificacion funcional de referencia (su implementacion no se porta: localStorage, `mailto:`, HTML renderizado en el estado, importar/borrar todo desde la UI).
- `CHANGELOG.md` — este archivo (faltaba).
- Rama `jose-branch` para supervision de Jose.

### Actualizado
- Remote de git: `integracionesia-maker/presupuesto_creadores` → **`integracionesia-maker/Ready2Go`**. Carpeta local renombrada a `Ready2Go`.
- `CLAUDE.md` — nombre, alcance de dos modulos, politica de ramas por persona, regla de roles aditivos, decision de tipografia, direccion visual y sus limites.
- `context.md` — reescrito: dos modulos, tabla de fases por modulo, usuarios y roles (incluido `colaborador_mkt` y los aditivos), proceso objetivo de prestamo, dependencias de terceros.
- `status.md` — Fase 3.5, owner Damian, metricas reales (167 pruebas, 3 suites e2e, git si), metricas de impacto esperadas del modulo nuevo, bloqueo = luz verde de build.
- `MVP_BREAKDOWN.md` — dividido en modulo A (Presupuestos, 10/13 = 77%) y modulo B (Equipos, 0/12). Total 10/25 = **40%**. El porcentaje baja porque el alcance crecio.
- `BACKLOG.md` — 17 tareas nuevas del modulo Equipos ordenadas por paquete de trabajo, 7 pendientes de terceros, cierre de los pendientes historicos ya resueltos (git, auth, owner, responsividad, R12).
- `RISKS.md` — cerrados 3 riesgos obsoletos (sin git, owner sin confirmar, tipografia sin decidir); elevado el de backups (ahora `uploads/` guardara responsivas firmadas); 4 riesgos nuevos (el modulo no sirve en localhost, firma en canvas no es firma avanzada, alcance duplicado sin owner tecnico, rendimiento del cristal).
- `DESIGN_SYSTEM.md` — direccion liquid glass con receta CSS unica, 7 reglas duras (incluido que el SVG `backdrop-filter` es solo Chromium y que el cristal esta prohibido en tablas y scroll), tipografia oficial de marca decidida, componentes del sistema, presupuesto de rendimiento y registro de decisiones.

### Decisiones
- Arquitectura: **misma app FastAPI, misma DB SQLite, tablas nuevas** (descartado: DB aparte, servicio aparte).
- Roles: **aditivos** (patron portado de la implementacion de RBAC granular de otro proyecto del pool) — `users.role` sigue siendo el rol base.
- Notificaciones: **correo SMTP corporativo** (descartado WhatsApp por costo de API de Meta; Telegram y Resend por piezas extra que administrar).
- Responsiva: **PDF generado en servidor** (reportlab) y adjunto al correo, versionado y con hash; nunca se sobrescribe.
- Frontend: **100% React**, liquid glass en toda la app, React 18.3.1 (no se salta a 19 en esta entrega).

### Nota de proceso
La pasada adversarial del plan la hizo el agente principal por enumeracion, no tres agentes independientes en paralelo como pide el framework (fan-out deshabilitado en la sesion). Queda declarado en §10 del plan.

---

## 2026-07-23 — Responsividad movil + gastos generales vinculados a marca (R12.1)

### Agregado
- Responsividad movil completa: tablas, KPIs, graficas, modales y navegacion usables desde 320px. `hooks/useMobile.js`, `components/RowActions.jsx`, clases `go-table-scroll-wrapper`/`go-table-scroll`. Ver `doc/responsividad-movil.md`.
- Gastos generales vinculados a la tabla de marcas.

---

## 2026-07-17 — Autenticacion, roles, ciclos de presupuesto y validacion de tickets

### Agregado
- Sistema de autenticacion: JWT en cookie httpOnly + refresh token con rotacion, bloqueo incremental y rate limit de login, 3 roles con matriz de permisos por endpoint. Ver `doc/auth-arquitectura.md`.
- Ciclos de presupuesto semanal/mensual (snapshot inmutable), validacion de tickets (`pendiente → aprobado/rechazado`), prioridad de marcas. Ver `doc/presupuestos-y-validacion.md`.
- Gastos generales y borrado logico/fisico de tickets con reversion de ciclo (R12). Ver `doc/gastos-generales-manual.md`, `doc/borrado-tickets.md`.
- Repo git inicializado.

### Corregido
- IDOR en descarga de comprobantes: `GET /api/tickets/file/{id}` ahora responde 403 si el ticket no es del creador autenticado.
- `/uploads` como mount estatico eliminado: todo archivo se sirve por endpoint autenticado.

---

## 2026-07-15 — Estabilizacion del dashboard y limpieza de datos

### Corregido
- "Invalid hook call" por React duplicado: alias manual de `react`/`react-dom` eliminado de `vite.config.js`.
- Crash de ApexCharts por claves `undefined` explicitas en `createApexOptions`.
- KPI "Marcas Activas" mostraba 89 en vez de 8 (contaba filas del JOIN).
- Sobregiro de 3 creadores tras fusionar duplicados por acentos.

### Agregado
- 12 meses de historial de tickets de prueba; `seed.py` corregido para no reintroducir duplicados por acentos.

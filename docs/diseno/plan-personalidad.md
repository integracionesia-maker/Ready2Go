# GOCreate con personalidad: plan de movimiento, carga y detalles

Fecha: 31/12/26. Solo interfaz: nada de esto toca el servidor ni la base de datos.

## Diagnóstico

| Tema | Hoy | Falta |
|---|---|---|
| Arranque | Pantalla en blanco (negra) hasta que carga el código, y luego un círculo que gira | Pantalla de carga de marca desde el primer instante |
| Carga de datos | Presupuestos: logo con frases. Equipos: bloques sueltos naranjas. 15 sitios dicen «Cargando…» | Esqueletos grises con la forma de cada pantalla |
| Cambio de pantalla | Corte seco | Entrada suave del contenido |
| Tarjetas | Cambian el color del borde | Se levantan con un pequeño rebote al pasar el puntero |
| Botones | Solo cambian de color | Se hunden al presionar y muestran que están guardando |
| Cifras | Cuentan solo en `KpiTile` | Cuentan en todas las tarjetas de cifras y en «Gastos» |
| Menús | El activo salta de un lugar a otro | El indicador se desliza |
| Al terminar algo | Un aviso de texto | Palomita animada al registrar, aprobar o firmar |
| Vacíos | Texto y un icono gris | Ilustración propia y botón para empezar |

La librería `motion` ya está instalada y casi no se usa (ventanas, avisos y `KpiTile`).

## Reglas

- **Movimiento con motivo:** rebota lo que se puede presionar; las tarjetas que solo informan apenas se elevan. Así nadie cree que todo es un botón.
- **Corto:** 150 a 400 ms. Nada que haga esperar.
- **Solo `transform` y `opacity`,** para que no se trabe en el teléfono ni en la Mac mini.
- **«Reducir movimiento»** del sistema apaga todo desplazamiento (regla 5 de `DESIGN_SYSTEM.md`).
- **Sin animar filas largas:** en tablas, solo la primera aparición y sin cascada de cientos de elementos.
- **Los esqueletos no parpadean:** si los datos llegan en menos de 150 ms no se muestran.
- El naranja sigue siendo el único acento; los esqueletos pasan a gris.

## Fases

### Fase 1 — La base (se nota en toda la app)

1. Pantalla de carga de marca en `index.html`, visible antes de que cargue React.
2. Juego de esqueletos en `design/`: cifras, tarjetas, tabla, gráfica y ficha. Gris con un barrido de luz.
3. Tarjetas que se levantan con rebote y botones que se hunden, en CSS.
4. Entrada del contenido al cambiar de pantalla.

### Fase 2 — Presupuestos

| Pantalla | Esqueleto | Movimiento propio |
|---|---|---|
| Inicio | Pendientes y accesos | Tarjetas en cascada |
| Dashboard | Meta, cifras y gráficas | Cifras que cuentan, barras de meta que se llenan |
| Gastos | Interruptor, filtros y tabla | El indicador se desliza entre tipos; los totales cuentan |
| Creadores | Tarjetas de creador | Barra de presupuesto que se llena |
| Validación | Cola de tickets | La tarjeta aprobada sale de la cola con palomita |
| Administración, Auditoría, Perfil | Tabla o formulario | Pestañas con indicador deslizante |

### Fase 3 — Control de Equipos (necesita la luz verde de Jose)

| Pantalla | Esqueleto | Movimiento propio |
|---|---|---|
| Inicio y Dashboard | Cifras y gráficas | Cifras que cuentan |
| Inventario | Cuadrícula de equipos | La tarjeta se levanta; la foto se acerca apenas |
| Nuevo préstamo | Pasos del asistente | Transición entre pasos y avance animado |
| Activos, Historial, Aprobaciones | Tarjetas y tabla | Confirmación con palomita al autorizar |
| Ficha del préstamo | Ficha y línea de tiempo | La línea de tiempo se dibuja en orden |

### Fase 4 — Detalles con carácter

- Indicador deslizante en el menú lateral, las pestañas de módulo y la barra del teléfono.
- Palomita animada al registrar un ticket o gasto y al firmar.
- Estados vacíos con ilustración propia.
- Entrada del inicio de sesión y cambio de tema con fundido.

## Cómo se verifica cada fase

- Las pruebas de navegador (`node e2e/correr.mjs`) siguen en verde.
- Capturas en claro, oscuro y teléfono, y una pasada con «reducir movimiento».
- Ningún desplazamiento horizontal en 320 px.

## Riesgos

- Las reglas del proyecto piden la luz verde de Jose para cada cambio en Control de Equipos. Lo compartido (botones, tarjetas, carga) también cambia cómo se ve Equipos.
- El rendimiento del cristal en teléfonos sigue sin medirse (`RISKS.md` #12); las animaciones se prueban también ahí.

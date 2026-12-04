# Correo de GOCreate (Resend)

Desde el 03/12/26 los correos salen por la API de [Resend](https://resend.com), con bandeja de salida, plantillas con diseño propio y configuración desde la app. Sustituye al envío por SMTP (`mailer.py`, `notificaciones.py`, `plantillas_correo.py` y `/api/notifications`, ya retirados). La tabla `notification_log` se conserva como historial y ya no se escribe.

Patrón base: receta `AVANCES/optimizacion/09-correo-automatico-con-bandeja-y-llave-editable.md`.

## Configurarlo

Administración del Sistema → **Correo** (solo superadmin).

1. En Resend: verificar el dominio del remitente y crear una API key (basta el permiso de envío).
2. En la pestaña: capturar la API key, la dirección remitente y la dirección de la app; **Guardar**.
3. **Enviar prueba** a tu correo.
4. Elegir el modo **Producción** y guardar.

| Modo | Qué hace |
|---|---|
| Simulado (de fábrica) | No sale nada; el mensaje queda anotado en la bandeja |
| Prueba | Solo llega a la lista de prueba; lleva un aviso visible |
| Producción | Llega a los destinatarios reales |

El modo **con el que de verdad se entrega** puede ser más estricto que el elegido: sin API key o sin remitente es simulado; en QA (`QA_MODE`) siempre es simulado; fuera de `ENV=production`, «Producción» se comporta como «Prueba». El correo de prueba sale sin importar el modo (menos en QA), con tope de 5 cada 10 minutos.

## Avisos

| Aviso | Cuándo | A quién |
|---|---|---|
| Carta responsiva (con PDF) | Se confirma un préstamo | Beneficiario |
| Firma pendiente (con PDF) | Se confirma un préstamo | Titular `TITULAR_FIRMA_EQUIPO` |
| Entrega autorizada | Se autoriza | Beneficiario |
| Devolución por confirmar | Se registra la devolución | Con paquete `APROBADOR_EQUIPO` y el titular (menos quien la registró) |
| Préstamo vencido | Revisión cada hora; atrasos de hasta 7 días; una vez por fecha de regreso | Beneficiario y titular |
| Ticket por validar | Nace un ticket pendiente | Lista configurada; si está vacía, paquete `APROBADOR_PRESUPUESTOS` |
| Ticket aprobado / rechazado | Se resuelve | Cuenta del creador |
| Cuenta nueva | Alta de usuario o de creador | La persona, con su contraseña temporal |
| Contraseña restablecida | Reset por administrador | La persona, con su contraseña temporal |

Cada uno se puede apagar en la pestaña. La revisión de vencidos no corre en simulado, para no dar por avisado lo que nadie recibió.

## Cómo funciona

`backend/app/correo/`:

| Archivo | Papel |
|---|---|
| `avisos.py` | Una función por ocasión: destinatarios, datos y clave de idempotencia. Ninguna lanza |
| `bandeja.py` | `encolar` (después del commit), entrega de uno en uno, reintentos (1 min, 5 min, 30 min, 2 h; 5 intentos) |
| `ejecutor.py` | Tarea de fondo en el ciclo de vida de la app; `EMAIL_EJECUTOR=false` la apaga |
| `plantillas.py` / `diseno.py` | Datos → bloques → HTML y texto plano. Todo se escapa |
| `proveedor.py` | Petición a Resend con `urllib`, sin redirecciones, con `Idempotency-Key` |
| `configuracion.py` / `secretos.py` | Fila única `configuracion_correo`; la API key se cifra con Fernet derivado de `JWT_SECRET_KEY` |

Tablas nuevas: `configuracion_correo` y `mensaje_salida` (las crea `create_all`, sin migración). Rutas: `GET/PUT /api/correo`, `POST /api/correo/prueba`, `GET /api/correo/mensajes`, `POST /api/correo/mensajes/{id}/reintentar`.

## Seguridad

- La API key solo se escribe: ninguna respuesta la devuelve (solo si hay una y sus últimos 4 caracteres). La bitácora guarda qué campo cambió.
- Los correos con contraseña esperan cifrados, no llevan copia oculta y sus datos se borran al terminar; si fallan no se pueden reintentar (se restablece la contraseña otra vez).
- La bandeja muestra direcciones recortadas y nunca el contenido; los errores del proveedor se limpian de direcciones.
- **Si cambia `JWT_SECRET_KEY`**, la API key guardada deja de poder leerse: hay que capturarla de nuevo.

## Variables de entorno

Opcionales: lo guardado en la pantalla manda. Ver `.env.example`.

## Desplegar

1. `requirements.txt` agrega `cryptography`; el pipeline crea el venv desde cero en cada release.
2. Producción necesita `ENV=production` (ya lo tiene) para que el modo Producción entregue de verdad.
3. Al arrancar queda en **Simulado**: nada sale hasta capturar la llave y cambiar el modo. Mientras tanto los avisos solo se anotan.
4. Las variables `SMTP_*` y `NOTIF_ENABLED` del `.env` ya no se usan (`SMTP_BCC` se sigue leyendo como copia oculta hasta que se guarde otra en la pantalla).

## Pruebas

`backend/tests/test_correo.py` y `backend/tests/equipos/test_correo_prestamos.py`. `tests/conftest.py` bloquea la salida a Resend en todas las pruebas.

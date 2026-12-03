# Respaldo diario de la Mac mini de marketing (mac-mini-mkt)

Instalado el 25/11/26 a pedido de Damián, para cerrar el hallazgo «sin respaldo automático» del reporte de salud de la flota GO.

| Dato | Valor |
|---|---|
| Servicio | LaunchAgent `com.go.mkt.respaldo` (usuario `integraciones`), todos los días a las **03:30** |
| Script en la mini | `~/respaldos/respaldo_diario.sh` (copia versionada: `deploy/mkt/respaldo_diario.sh`) |
| Plist en la mini | `~/Library/LaunchAgents/com.go.mkt.respaldo.plist` |
| Destino | `~/respaldos/<app>/` (carpeta 700), mismo disco de la mini |
| Retención | 30 días (variable `KEEP_DAYS`) |
| Log | `~/Library/Logs/respaldo-mkt.log` · resumen de la última corrida: `~/respaldos/ultimo_resultado.txt` |

## Qué respalda

| App | Qué | Cómo se verifica |
|---|---|---|
| GOCreate | Base SQLite (volcado `.sql.gz`) y `uploads` | Se restaura en un archivo temporal y corre `PRAGMA integrity_check` |
| Plaza Madero | Base SQLite y `uploads` | Igual |
| Crece+ | Postgres `crece_prod`, `uploads` y `crece_media/onboarding` | `pg_restore -l` y `tar -tzf` |
| GO CRM | Postgres `go_crm` | `pg_restore -l` |
| Postgres | Roles (`pg_dumpall --globals-only`) | Archivo no vacío |

Las apps de GOCreate y Plaza Madero se leen con `sudo -n -u _gocreate` y `sudo -n -u _plazamadero`, reglas que ya existían en `/etc/sudoers.d`. El script no escribe en las carpetas de las apps ni lee archivos `.env`.

## Qué queda fuera

- **Requisiciones** (usuario `_requis`): no hay regla sudo para ese usuario. Opciones: agregar una regla acotada o instalar un LaunchDaemon como root (requiere contraseña de administrador).
- **QA de GOCreate** (`_gocreateqa`): tiene solo datos ficticios.
- **`crece_media/modelos`** (1.5 GB, reproducibles) y el runtime de GO CRM.
- **Secretos** (`.env`, `go_crm_secrets`): nunca se copian.
- **Copia fuera del equipo:** las copias viven en el mismo disco. Falta que el Studio las jale con Time Machine o `rsync` (decisión de la flota).

## Operación

```bash
# Correr ahora
launchctl kickstart gui/$(id -u)/com.go.mkt.respaldo
cat ~/respaldos/ultimo_resultado.txt

# Ver el estado de la tarea
launchctl print gui/$(id -u)/com.go.mkt.respaldo | egrep "state|runs|last exit"

# Quitarla
launchctl bootout gui/$(id -u)/com.go.mkt.respaldo
```

El script sale con código 1 si alguna copia falla; el resto se intenta igual. Un `fallos: N` distinto de cero en `ultimo_resultado.txt` indica qué revisar.

## Restaurar (ejemplos)

```bash
# SQLite (GOCreate o Plaza Madero) a una base nueva
gunzip -c ~/respaldos/gocreate/gocreate-AAAAMMDD-HHMM.sql.gz | sqlite3 /ruta/nueva.db

# Postgres
/opt/homebrew/opt/postgresql@16/bin/pg_restore -d <base_nueva> ~/respaldos/crece_prod/crece_prod-AAAAMMDD-HHMM.dump

# Archivos
tar -xzf ~/respaldos/gocreate/gocreate-uploads-AAAAMMDD-HHMM.tgz -C /ruta/destino
```

Detener la app antes de restaurar sobre la base real, y probar siempre en una ruta nueva primero.

## Registro

| Fecha | Evento |
|---|---|
| 25/11/26 15:22 | Instalado. Prueba manual y prueba desde launchd: 9 de 9 copias en verde, código de salida 0 |

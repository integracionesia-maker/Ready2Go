#!/bin/bash
# Respaldo diario de la Mac mini de marketing (mac-mini-mkt) — 25/11/26.
#
# Respalda las apps que viven en esta mini y cuyas bases puede leer el usuario `integraciones`:
#   GOCreate (SQLite + uploads)         vía `sudo -n -u _gocreate`      (regla NOPASSWD existente)
#   Plaza Madero (SQLite + uploads)     vía `sudo -n -u _plazamadero`   (regla NOPASSWD existente)
#   Crece+ (Postgres crece_prod + uploads y media de onboarding)
#   GO CRM (Postgres go_crm)
# Requisiciones (usuario _requis) queda fuera: necesita una regla sudo o un LaunchDaemon (ver README.md).
#
# Cada copia se VERIFICA (SQLite: se restaura en un archivo temporal y corre PRAGMA integrity_check;
# Postgres: pg_restore -l; tar: tar -tzf). Se conservan KEEP_DAYS días. Corre como LaunchAgent a las 03:30
# (com.go.mkt.respaldo). Sale con código 1 si alguna copia falla; las demás se intentan igual.
#
# No lee ni copia archivos .env ni secretos. Destino: ~/respaldos/<app>/ (700).

set -u
umask 077

DEST="${HOME}/respaldos"
KEEP_DAYS="${KEEP_DAYS:-30}"
MIN_FREE_GB=10
STAMP="$(date +%Y%m%d-%H%M)"
SQLITE=/usr/bin/sqlite3
PGBIN=/opt/homebrew/opt/postgresql@16/bin
FALLOS=0
RESUMEN=()

log() { printf '%s %s\n' "$(date '+%Y-%m-%d %H:%M:%S')" "$*"; }
ok()  { log "OK     $1"; RESUMEN+=("OK $1"); }
fail(){ log "FALLO  $1"; RESUMEN+=("FALLO $1"); FALLOS=$((FALLOS + 1)); }

mkdir -p "$DEST"
libre_gb=$(df -g "$DEST" | awk 'NR==2 {print $4}')
if [ "${libre_gb:-0}" -lt "$MIN_FREE_GB" ]; then
  fail "espacio: solo ${libre_gb} GB libres (minimo ${MIN_FREE_GB})"
  exit 1
fi

# --- SQLite de una app que vive bajo otro usuario de servicio -----------------------------------
# $1 nombre  $2 usuario de servicio  $3 ruta de la base  $4 carpeta de uploads (dentro de shared/data)
respaldar_sqlite_app() {
  local nombre="$1" usuario="$2" db="$3" datos_dir carpeta
  carpeta="$DEST/$nombre"; mkdir -p "$carpeta"; chmod 700 "$carpeta"
  datos_dir="$(dirname "$db")"
  local sql="$carpeta/${nombre}-${STAMP}.sql.gz"
  if sudo -n -u "$usuario" "$SQLITE" "$db" .dump 2>/dev/null | gzip -c > "$sql" && [ -s "$sql" ]; then
    # verificacion: restaurar en un archivo temporal y revisar integridad
    local tmpd; tmpd="$(mktemp -d)"
    if gunzip -c "$sql" | "$SQLITE" "$tmpd/prueba.db" 2>/dev/null \
       && [ "$("$SQLITE" "$tmpd/prueba.db" 'PRAGMA integrity_check;' 2>/dev/null)" = "ok" ] \
       && [ "$("$SQLITE" "$tmpd/prueba.db" "SELECT count(*) FROM sqlite_master WHERE type='table';" 2>/dev/null)" -gt 0 ]; then
      ok "$nombre base ($(du -h "$sql" | cut -f1)), restaurada y verificada"
    else
      fail "$nombre base: la copia no pasa la verificacion"
    fi
    rm -rf "$tmpd"
  else
    rm -f "$sql"; fail "$nombre base: no se pudo volcar"
  fi
  local up="$carpeta/${nombre}-uploads-${STAMP}.tgz"
  if sudo -n -u "$usuario" tar -czf - -C "$datos_dir" uploads 2>/dev/null > "$up" && tar -tzf "$up" >/dev/null 2>&1; then
    ok "$nombre uploads ($(du -h "$up" | cut -f1))"
  else
    rm -f "$up"; fail "$nombre uploads"
  fi
}

# --- Postgres ---------------------------------------------------------------------------------
respaldar_postgres() { # $1 nombre de la base
  local base="$1" carpeta="$DEST/$1"; mkdir -p "$carpeta"; chmod 700 "$carpeta"
  local f="$carpeta/${base}-${STAMP}.dump"
  if "$PGBIN/pg_dump" -Fc -d "$base" -f "$f" 2>/dev/null && [ "$("$PGBIN/pg_restore" -l "$f" 2>/dev/null | wc -l)" -gt 5 ]; then
    ok "postgres $base ($(du -h "$f" | cut -f1)), catalogo verificado"
  else
    rm -f "$f"; fail "postgres $base"
  fi
}

respaldar_carpeta() { # $1 etiqueta  $2 carpeta padre  $3 subcarpeta
  local etiqueta="$1" padre="$2" sub="$3" carpeta="$DEST/$1"
  mkdir -p "$carpeta"; chmod 700 "$carpeta"
  local f="$carpeta/${etiqueta}-${STAMP}.tgz"
  if [ -d "$padre/$sub" ] && tar -czf "$f" -C "$padre" "$sub" 2>/dev/null && tar -tzf "$f" >/dev/null 2>&1; then
    ok "$etiqueta ($(du -h "$f" | cut -f1))"
  else
    rm -f "$f"; fail "$etiqueta"
  fi
}

respaldar_sqlite_app gocreate     _gocreate     /opt/go/gocreate/shared/data/presupuesto.db
respaldar_sqlite_app plazamadero  _plazamadero  /opt/go/plazamadero/shared/data/plazamadero.db
respaldar_postgres crece_prod
respaldar_postgres go_crm
respaldar_carpeta crece_uploads   "$HOME/crece"        uploads
respaldar_carpeta crece_onboarding "$HOME/crece_media" onboarding

# roles de Postgres (para restaurar en una base nueva); no es critico si falla
if "$PGBIN/pg_dumpall" --globals-only 2>/dev/null | gzip -c > "$DEST/postgres_roles-${STAMP}.sql.gz" && [ -s "$DEST/postgres_roles-${STAMP}.sql.gz" ]; then
  ok "postgres roles"
else
  rm -f "$DEST/postgres_roles-${STAMP}.sql.gz"; log "AVISO  no se pudieron volcar los roles de Postgres"
fi

# --- Rotacion: solo los archivos con sello de fecha de este script ---------------------------
find "$DEST" -type f \( -name '*-2[0-9][0-9][0-9][0-9][0-9][0-9][0-9]-[0-9][0-9][0-9][0-9]*' \) -mtime "+$KEEP_DAYS" -delete 2>/dev/null

# --- Resultado para quien lo quiera revisar (sin secretos) ------------------------------------
{
  echo "ultima_corrida: $(date '+%Y-%m-%d %H:%M:%S')"
  echo "fallos: $FALLOS"
  printf '%s\n' "${RESUMEN[@]}"
} > "$DEST/ultimo_resultado.txt"

log "terminado: $FALLOS fallo(s)"
[ "$FALLOS" -eq 0 ]

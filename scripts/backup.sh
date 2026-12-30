#!/usr/bin/env bash
# ============================================================================
# URUKAIS — EL ARCHIVO OSCURO · scripts/backup.sh
# Copia de seguridad: volcado de PostgreSQL + configuración del proyecto.
#
# Uso:
#   ./scripts/backup.sh               # base de datos + configuración
#   ./scripts/backup.sh --con-media   # incluye también la mediateca (pesada)
#
# Las copias se guardan en ./backups (ignoradas por Git).
# ============================================================================
set -euo pipefail

RAIZ="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$RAIZ"

FECHA="$(date +%Y%m%d-%H%M%S)"
DEST="${DEST:-$RAIZ/backups}"
mkdir -p "$DEST"

CON_MEDIA=0
[[ "${1:-}" == "--con-media" ]] && CON_MEDIA=1

# --- 1) Volcado de la base de datos ----------------------------------------
if docker compose ps --status running --services 2>/dev/null | grep -qx db; then
  docker compose exec -T db sh -c 'pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB"' > "$DEST/db-$FECHA.sql"
  echo "✔ Base de datos:  backups/db-$FECHA.sql"
else
  echo "⚠  El contenedor db no está en marcha: se omite el volcado." >&2
fi

# --- 2) Configuración -------------------------------------------------------
TAR="$DEST/config-$FECHA.tar.gz"
tar -czf "$TAR" .env docker-compose.yml proxy/Caddyfile 2>/dev/null || \
  tar -czf "$TAR" docker-compose.yml proxy/Caddyfile
echo "✔ Configuración:  backups/config-$FECHA.tar.gz"

# --- 3) Mediateca (opcional) -------------------------------------------------
if [[ "$CON_MEDIA" -eq 1 && -d media ]]; then
  tar -czf "$DEST/media-$FECHA.tar.gz" media
  echo "✔ Mediateca:      backups/media-$FECHA.tar.gz"
fi

echo "Copia terminada en $DEST"
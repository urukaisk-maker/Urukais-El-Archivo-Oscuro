#!/usr/bin/env bash
# ============================================================================
# URUKAIS — EL ARCHIVO OSCURO · scripts/doctor.sh
# Diagnóstico previo al despliegue: Docker, permisos, Compose, .env y puertos.
#
# Uso:
#   ./scripts/doctor.sh      (o bien:  make doctor )
#
# No modifica nada: solo comprueba y explica cómo arreglar cada fallo.
# ============================================================================
set -uo pipefail

cd "$(dirname "${BASH_SOURCE[0]}")/.." || exit 1

OK=0
AVISOS=0
FALLOS=0

ok()    { printf '  ✔ %s\n' "$1"; OK=$((OK + 1)); }
aviso() { printf '  ⚠ %s\n' "$1"; AVISOS=$((AVISOS + 1)); }
fallo() { printf '  ✖ %s\n' "$1"; FALLOS=$((FALLOS + 1)); }

echo "🦇 URUKAIS — El Archivo Oscuro · diagnóstico del entorno"
echo "=========================================================="

# --- 1) Docker CLI ----------------------------------------------------------
echo
echo "[1/5] Docker"
if command -v docker >/dev/null 2>&1; then
  ok "Docker CLI instalado ($(docker --version 2>/dev/null | awk '{print $3}'))"
else
  fallo "Docker no está instalado. En Garuda: sudo pacman -Syu docker docker-compose"
fi

# --- 2) Daemon accesible ----------------------------------------------------
echo
echo "[2/5] Daemon de Docker"
if command -v docker >/dev/null 2>&1; then
  if docker info >/dev/null 2>&1; then
    ok "Daemon accesible para tu usuario"
  else
    ERROR_DOCKER="$(docker info 2>&1 | head -1)"
    if echo "$ERROR_DOCKER" | grep -qi "permission denied"; then
      fallo "Permiso denegado en /var/run/docker.sock (tu usuario no está en el grupo docker)."
      echo "       Solución:"
      echo "         sudo systemctl enable --now docker"
      echo "         sudo usermod -aG docker \"\$USER\""
      echo "         newgrp docker          # o cierra y vuelve a abrir la terminal"
      echo "       Alternativa rápida:  sudo make up"
    elif echo "$ERROR_DOCKER" | grep -qi "daemon"; then
      fallo "El daemon de Docker no está en marcha. Ejecuta: sudo systemctl enable --now docker"
    else
      fallo "No se pudo conectar con Docker: $ERROR_DOCKER"
    fi
  fi
else
  aviso "Se omite: falta Docker."
fi

# --- 3) Compose v2 ----------------------------------------------------------
echo
echo "[3/5] Docker Compose"
if command -v docker >/dev/null 2>&1; then
  if docker compose version >/dev/null 2>&1; then
    ok "Plugin docker compose disponible ($(docker compose version --short 2>/dev/null))"
  else
    fallo "Falta el plugin de Compose v2. En Garuda: sudo pacman -Syu docker-compose"
  fi
else
  aviso "Se omite: falta Docker."
fi

# --- 4) .env ----------------------------------------------------------------
leer_env() {
  grep -E "^${1}=" .env 2>/dev/null | tail -1 | cut -d= -f2- | sed -e 's/^"//' -e 's/"$//' -e "s/^'//" -e "s/'$//"
}

echo
echo "[4/5] Variables de entorno (.env)"
if [[ -f .env ]]; then
  ok ".env presente"

  SIN_CONFIGURAR=0
  for par in "POSTGRES_PASSWORD:cambia-esta-clave-de-base-de-datos" "JWT_SECRET:cambia-este-secreto-largo-y-aleatorio"; do
    VARIABLE="${par%%:*}"
    EJEMPLO="${par#*:}"
    VALOR="$(leer_env "$VARIABLE")"
    if [[ -z "$VALOR" || "$VALOR" == "$EJEMPLO" ]]; then
      echo "       ⚠ ${VARIABLE} sin configurar (o con el valor de ejemplo)"
      SIN_CONFIGURAR=1
    fi
  done
  if [[ $SIN_CONFIGURAR -eq 0 ]]; then
    ok "Secretos configurados (POSTGRES_PASSWORD y JWT_SECRET)"
  else
    aviso "Cambia los valores de ejemplo de POSTGRES_PASSWORD y JWT_SECRET antes de arrancar."
  fi

  SITE="$(leer_env SITE_ADDRESS)"
  if [[ -n "$SITE" ]]; then
    ok "SITE_ADDRESS=${SITE}"
    if [[ "$SITE" == :* ]]; then
      echo "       ℹ Modo local: Caddy servirá HTTP en ese puerto, sin certificados."
    elif [[ "$SITE" == *"http"* || "$SITE" == *"["* || "$SITE" == *"("* ]]; then
      fallo "SITE_ADDRESS parece copiado con formato de enlace. Debe ser solo el dominio: terror.urukais.com (o :80 en local)."
    fi
  else
    aviso "SITE_ADDRESS vacío (se usará terror.urukais.com por defecto)."
  fi
else
  fallo "No existe .env. Ejecuta: cp .env.example .env"
fi

# --- 5) Puertos -------------------------------------------------------------
echo
echo "[5/5] Puertos públicos y de la documentación"
if command -v ss >/dev/null 2>&1; then
  for PUERTO in 80 443; do
    if ss -ltn 2>/dev/null | awk 'NR > 1 {print $4}' | grep -qE "[:.]${PUERTO}$"; then
      DUENO_PROXY="$(docker ps --filter "publish=${PUERTO}" --format '{{.Names}}' 2>/dev/null | head -1 || true)"
      if [[ "$DUENO_PROXY" == "dark-proxy" ]]; then
        ok "Puerto ${PUERTO} ocupado por dark-proxy (Caddy): correcto, el proxy ya está sirviendo"
      elif [[ -n "$DUENO_PROXY" ]]; then
        aviso "El puerto ${PUERTO} lo publica el contenedor '${DUENO_PROXY}'. El proxy necesita el ${PUERTO}: detén ese contenedor o cambia SITE_ADDRESS en .env."
      else
        aviso "El puerto ${PUERTO} está ocupado por otro proceso del host (¿otro servidor web?).  ·  sudo ss -ltnp | grep :${PUERTO}  ·  o cambia SITE_ADDRESS en .env."
      fi
    else
      ok "Puerto ${PUERTO} libre"
    fi
  done
else
  aviso "No se pudieron comprobar los puertos (falta ss)."
fi

# Puerto de la documentación (servicio opcional, perfil docs): DOCS_PORT en .env.
DOCS_PUERTO="$(leer_env DOCS_PORT 2>/dev/null || true)"
DOCS_PUERTO="${DOCS_PUERTO:-8000}"
if [[ "$DOCS_PUERTO" =~ ^[0-9]+$ ]]; then
  if command -v ss >/dev/null 2>&1; then
    if ss -ltn 2>/dev/null | awk 'NR > 1 {print $4}' | grep -qE "[:.]${DOCS_PUERTO}$"; then
      DUENO="$(docker ps --filter "publish=${DOCS_PUERTO}" --format '{{.Names}}' 2>/dev/null | head -1 || true)"
      if [[ "$DUENO" == "dark-docs" ]]; then
        ok "Puerto ${DOCS_PUERTO} ocupado por dark-docs (DOCS_PORT=${DOCS_PUERTO}): http://localhost:${DOCS_PUERTO}/api/"
      elif [[ -n "$DUENO" ]]; then
        if [[ "$DOCS_PUERTO" == "8010" ]]; then OTRO=8011; else OTRO=8010; fi
        aviso "El puerto ${DOCS_PUERTO} lo publica el contenedor '${DUENO}', no dark-docs. Prueba DOCS_PORT=${OTRO} en .env."
      else
        if [[ "$DOCS_PUERTO" == "8010" ]]; then OTRO=8011; else OTRO=8010; fi
        aviso "El puerto ${DOCS_PUERTO} está ocupado por otro proceso del host.  ·  sudo ss -ltnp | grep :${DOCS_PUERTO}  ·  o prueba DOCS_PORT=${OTRO} en .env."
      fi
    else
      ok "Puerto ${DOCS_PUERTO} libre para la documentación (DOCS_PORT=${DOCS_PUERTO}, servicio opcional)"
    fi
  else
    aviso "No se pudo comprobar el puerto de la documentación (${DOCS_PUERTO}; falta ss)."
  fi
else
  aviso "DOCS_PORT='${DOCS_PUERTO}' no es un número. Déjalo en 8000 o elige otro puerto libre."
fi

# --- Resumen ----------------------------------------------------------------
echo
echo "=========================================================="
echo "Resultado: ${OK} correctos · ${AVISOS} avisos · ${FALLOS} fallos"
if [[ $FALLOS -gt 0 ]]; then
  echo "Corrige los fallos y vuelve a lanzar:  make doctor"
  exit 1
fi
echo "Todo listo para arrancar:  make up   (y después:  make salud )"
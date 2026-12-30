#!/usr/bin/env bash
# ============================================================================
# URUKAIS — EL ARCHIVO OSCURO · Actualizador DynDNS de OVH (DynHost)
#
# Mantiene el registro `terror.urukais.com` apuntando a la IP pública real del
# servidor. Si la operadora cambia la IP, el script actualiza el registro solo
# y el portal sigue entrando por https://terror.urukais.com.
#
# Uso:
#   make ddns              # actualiza solo si la IP ha cambiado
#   make ddns-f            # fuerza la actualización aunque la IP sea la misma
#
# Necesita en .env (usuario y contraseña del DynHost de OVH, no los del panel):
#   DYNDNS_USER=urukais-dns
#   DYNDNS_PASSWORD=...
#   DYNDNS_HOSTNAME=terror.urukais.com        (opcional, ya es el valor por defecto)
#
# Cómo crear el DynHost en OVH (una sola vez):
#   1. OVHcloud → Web Cloud → Dominios → urukais.com → pestaña «DynHost».
#   2. «Gestionar acceso» → crear usuario (sufijo, subdominio `terror`, contraseña).
#   3. «Añadir un DynHost» → subdominio `terror` → IP destino: tu IP pública actual.
#      (OVH lo guarda como registro A con TTL 60 y admite la actualización dinámica.)
#
# Para programarlo, por ejemplo cada 15 minutos (cron):
#   */15 * * * * /ruta/al/repo/scripts/ddns-ovh.sh >> /var/log/ddns-ovh.log 2>&1
# ============================================================================
set -euo pipefail

RAIZ="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

# Carga .env si existe (sin pisar variables ya definidas en el entorno)
if [[ -f "$RAIZ/.env" ]]; then
  set -a
  # shellcheck disable=SC1091
  . "$RAIZ/.env"
  set +a
fi

HOSTNAME_DNS="${DYNDNS_HOSTNAME:-terror.urukais.com}"
USUARIO="${DYNDNS_USER:-}"
CLAVE="${DYNDNS_PASSWORD:-}"
URL_OVH="${DYNDNS_URL:-https://dns.eu.ovhapis.com/nic/update}"

FORZAR=0
for arg in "$@"; do
  case "$arg" in
    --forzar|-f) FORZAR=1 ;;
    *) echo "Argumento no reconocido: $arg" >&2; exit 2 ;;
  esac
done

if [[ -z "$USUARIO" || -z "$CLAVE" ]]; then
  echo "ERROR: faltan DYNDNS_USER y/o DYNDNS_PASSWORD en .env (los del DynHost de OVH)." >&2
  exit 1
fi

# ---------------------------------------------------------------------------
# 1) IP pública actual (se prueban varios servicios por si uno falla)
#    Se puede forzar con DYNDNS_IP=1.2.3.4 (útil si no hay red o para probar).
# ---------------------------------------------------------------------------
IP="${DYNDNS_IP:-}"
if [[ -z "$IP" ]]; then
  for url in "https://ifconfig.me" "https://api.ipify.org" "https://ident.me"; do
    IP="$(curl -fsS --max-time 8 "$url" 2>/dev/null || true)"
    [[ "$IP" =~ ^[0-9]{1,3}(\.[0-9]{1,3}){3}$ ]] && break
    IP=""
  done
fi
if [[ -z "$IP" ]] && command -v dig >/dev/null 2>&1; then
  IP="$(dig +short myip.opendns.com @resolver1.opendns.com 2>/dev/null | tail -1 || true)"
fi
if [[ -z "$IP" ]]; then
  echo "ERROR: no se ha podido averiguar la IP pública del servidor." >&2
  exit 1
fi

# ---------------------------------------------------------------------------
# 2) ¿Qué tiene el DNS ahora mismo? (si no hay registro, queda vacío)
# ---------------------------------------------------------------------------
DNS_ACTUAL=""
if command -v dig >/dev/null 2>&1; then
  DNS_ACTUAL="$(dig +short "$HOSTNAME_DNS" @1.1.1.1 2>/dev/null | tail -1 || true)"
fi

if [[ "$DNS_ACTUAL" == "$IP" && "$FORZAR" -eq 0 ]]; then
  echo "Sin cambios: $HOSTNAME_DNS ya apunta a $IP."
  exit 0
fi

echo "Actualizando $HOSTNAME_DNS: ${DNS_ACTUAL:-sin registro} → $IP"

# ---------------------------------------------------------------------------
# 3) Llamada al protocolo DynDNS de OVH (usuario y contraseña del DynHost)
# ---------------------------------------------------------------------------
RESPUESTA="$(curl -fsS --max-time 20 -u "$USUARIO:$CLAVE" \
  "${URL_OVH}?system=dyndns&hostname=${HOSTNAME_DNS}&myip=${IP}" 2>/dev/null || true)"

echo "Respuesta de OVH: ${RESPUESTA:-sin respuesta}"

case "$RESPUESTA" in
  good|nochg) echo "OK: el registro $HOSTNAME_DNS queda en $IP." ;;
  *)
    echo "AVISO: OVH no ha confirmado el cambio (código '$RESPUESTA'). Revisa usuario/contraseña del DynHost." >&2
    exit 1
    ;;
esac
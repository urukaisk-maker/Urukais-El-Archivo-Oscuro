#!/usr/bin/env bash
# ============================================================================
# URUKAIS — EL ARCHIVO OSCURO · scripts/verificar-web.sh
# Comprueba que lo que se sirve (portal, documentación, API) coincide con el
# repositorio: detecta imágenes/contenedores desactualizados y respuestas
# servidas desde caché.
#
# Uso:
#   ./scripts/verificar-web.sh     (o bien:  make verificar )
#
# No modifica nada: solo compara y explica cómo arreglar cada diferencia.
# ============================================================================
set -uo pipefail

cd "$(dirname "${BASH_SOURCE[0]}")/.." || exit 1

OK=0
AVISOS=0
FALLOS=0

ok()    { printf '  ✔ %s\n' "$1"; OK=$((OK + 1)); }
aviso() { printf '  ⚠ %s\n' "$1"; AVISOS=$((AVISOS + 1)); }
fallo() { printf '  ✖ %s\n' "$1"; FALLOS=$((FALLOS + 1)); }

leer_env() {
  grep -E "^${1}=" .env 2>/dev/null | tail -1 | cut -d= -f2- | sed -e 's/^"//' -e 's/"$//' -e "s/^'//" -e "s/'$//"
}

DOCS_PUERTO="$(leer_env DOCS_PORT)"
DOCS_PUERTO="${DOCS_PUERTO:-8000}"

# Puerto del portal (Caddy). 80 en producción o con SITE_ADDRESS=:80.
PORTAL_PUERTO="${PORTAL_PUERTO:-80}"

echo "🦇 URUKAIS — El Archivo Oscuro · ¿lo servido es lo último?"
echo "==========================================================="

# --- 1) Portal (contenedor dark-web frente a frontend/public) ----------------
echo
echo "[1/5] Portal · contenedor dark-web vs frontend/public"
if command -v docker >/dev/null 2>&1; then
  for archivo in index.html css/estilos.css js/app.js js/ambiente.js; do
    LOCAL="$(sha256sum "frontend/public/${archivo}" 2>/dev/null | cut -d' ' -f1 || true)"
    REMOTO="$(docker compose exec -T web sha256sum "/usr/share/nginx/html/${archivo}" 2>/dev/null | cut -d' ' -f1 || true)"
    if [[ -z "$REMOTO" ]]; then
      aviso "portal: no pude leer ${archivo} en dark-web (¿contenedor parado? prueba: make up)"
    elif [[ "$LOCAL" == "$REMOTO" ]]; then
      ok "portal: ${archivo} al día"
    else
      aviso "portal: ${archivo} es DISTINTO en el contenedor → ejecuta: make rebuild"
    fi
  done
else
  aviso "falta Docker: no puedo comparar el portal con el repositorio"
fi

# --- 2) Imágenes del portal (héroes, secciones y carátulas) ------------------
echo
echo "[2/5] Imágenes · /img/"
for ruta in /img/hero-archivo.jpg /img/secciones/expedientes.jpg /img/piezas/expediente-001-el-hotel-del-cerro.jpg; do
  resp="$(curl -s -o /dev/null -w '%{http_code} %{content_type}' "http://localhost:${PORTAL_PUERTO}${ruta}" 2>/dev/null || true)"
  case "$resp" in
    "200 image/jpeg") ok "imagen servida: ${ruta}" ;;
    *) aviso "imagen no servida como JPEG (${resp:-sin respuesta}): ${ruta}" ;;
  esac
done
MANIFIESTO="$(curl -s "http://localhost:${PORTAL_PUERTO}/img/piezas/manifiesto.json" 2>/dev/null || true)"
if grep -q '"piezas"' <<<"$MANIFIESTO"; then
  LISTADAS="$(grep -c '^    "' <<<"$MANIFIESTO" || true)"
  ok "manifiesto de carátulas servido (${LISTADAS} piezas listadas)"
else
  aviso "manifiesto de carátulas no servido en /img/piezas/manifiesto.json"
fi
EN_REPO="$(ls frontend/public/img/piezas/*.jpg 2>/dev/null | wc -l | tr -d ' ')"
ok "carátulas en el repositorio: ${EN_REPO} (20 esperadas)"

# --- 3) Documentación (contenedor dark-docs, ./docs montado en solo lectura) --
echo
echo "[3/5] Documentación · http://localhost:${DOCS_PUERTO}"
# Tras reiniciar dark-docs, MkDocs tarda ~15-20 s en reconstruir antes de abrir el puerto.
CODIGO_DOCS=""
for _intento in $(seq 1 12); do
  CODIGO_DOCS="$(curl -s -o /dev/null -w '%{http_code}' "http://localhost:${DOCS_PUERTO}/" 2>/dev/null || true)"
  [[ "$CODIGO_DOCS" == "200" ]] && break
  sleep 2
done
if [[ "$CODIGO_DOCS" == "200" ]]; then
  ok "la documentación responde 200 en el puerto ${DOCS_PUERTO}"
else
  fallo "la documentación no responde en http://localhost:${DOCS_PUERTO}/ (HTTP ${CODIGO_DOCS:-000}) → make up-docs"
fi

SEGURIDAD="$(curl -s "http://localhost:${DOCS_PUERTO}/09-seguridad/" 2>/dev/null || true)"
if [[ -n "$SEGURIDAD" ]]; then
  if grep -q "login_lockouts" <<<"$SEGURIDAD"; then
    ok "docs: la página de seguridad servida incluye la sección de bloqueo (login_lockouts)"
  else
    aviso "docs: /09-seguridad/ servido NO incluye el bloqueo → el contenedor sirve una copia vieja de ./docs (docker compose --profile docs restart docs)"
  fi
else
  aviso "docs: no se pudo leer /09-seguridad/"
fi

API_CONTRATO="$(curl -s "http://localhost:${DOCS_PUERTO}/api/" 2>/dev/null || true)"
if [[ -n "$API_CONTRATO" ]]; then
  if grep -qi "bloqueo\|429" <<<"$API_CONTRATO"; then
    ok "docs: la página /api/ servida menciona el bloqueo (429)"
  else
    aviso "docs: /api/ servido no menciona el bloqueo → copia vieja de ./docs (docker compose --profile docs restart docs)"
  fi
else
  aviso "docs: no se pudo leer /api/"
fi

SHA_LOCAL="$(sha256sum docs/openapi/openapi.yaml 2>/dev/null | cut -d' ' -f1 || true)"
SHA_SERVIDO="$(curl -s "http://localhost:${DOCS_PUERTO}/openapi/openapi.yaml" 2>/dev/null | sha256sum | cut -d' ' -f1 || true)"
if [[ -n "$SHA_LOCAL" && -n "$SHA_SERVIDO" && "$SHA_LOCAL" == "$SHA_SERVIDO" ]]; then
  ok "docs: openapi.yaml servido idéntico al del repositorio"
elif [[ -n "$SHA_LOCAL" && "$SHA_SERVIDO" != "$(printf '0%.0s' {1..64})" ]]; then
  aviso "docs: openapi.yaml servido DISTINTO del repositorio → docker compose --profile docs restart docs"
else
  aviso "docs: no se pudo comparar openapi.yaml servido"
fi

# --- 3) API (127.0.0.1:3000 y a través de Caddy) -----------------------------
echo
echo "[4/5] API · 127.0.0.1:3000 y http://localhost:${PORTAL_PUERTO} (Caddy)"
SALUD="$(curl -fsS --max-time 5 http://127.0.0.1:3000/api/salud 2>/dev/null || true)"
if [[ -n "$SALUD" ]]; then
  if grep -q '"estado":"ok"' <<<"$SALUD"; then
    ok "API directa: estado ok"
  else
    aviso "API directa responde, pero no en estado ok: ${SALUD}"
  fi
  if grep -q '"base_de_datos":"conectada"' <<<"$SALUD"; then
    ok "API: base de datos conectada"
  else
    aviso "API: base de datos sin conexión (revisa: docker compose logs --tail=20 db)"
  fi
else
  fallo "API directa sin respuesta en 127.0.0.1:3000 → make up"
fi

for ruta in /api/salud /api/ /openapi/viewer.html; do
  codigo="$(curl -s -o /dev/null -w '%{http_code}' --max-time 5 "http://localhost:${PORTAL_PUERTO}${ruta}" 2>/dev/null || true)"
  if [[ "$codigo" == "200" ]]; then
    ok "Caddy: http://localhost:${PORTAL_PUERTO}${ruta} → 200"
  else
    aviso "Caddy: http://localhost:${PORTAL_PUERTO}${ruta} → HTTP ${codigo:-000}"
  fi
done

# --- 4) Caché del navegador --------------------------------------------------
echo
echo "[5/5] Navegador"
echo "       Si el portal o la documentación se ven viejos tras 'make rebuild' o 'git pull':"
echo "       recarga forzada (Ctrl+Shift+R). nginx marca /js/ y /css/ como 'expires -1',"
echo "       así que un refresco normal puede reutilizar la copia en caché."

# --- Resumen -----------------------------------------------------------------
echo
echo "==========================================================="
echo "Resultado: ${OK} correctos · ${AVISOS} avisos · ${FALLOS} fallos"
if [[ $FALLOS -gt 0 ]]; then
  echo "Corrige los fallos y vuelve a lanzar:  make verificar"
  exit 1
fi
if [[ $AVISOS -gt 0 ]]; then
  echo "Hay avisos: mira las líneas ⚠ de arriba (normalmente 'make rebuild' o 'make up')."
else
  echo "Todo lo servido coincide con el repositorio."
fi
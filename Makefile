# ============================================================================
# URUKAIS — EL ARCHIVO OSCURO · Atajos de operación (Makefile)
# Uso:  make <objetivo>     ·     Lista:  make help
# ============================================================================

SHELL := /bin/bash
COMPOSE := docker compose
PERFIL_MEDIA := --profile media
PERFIL_DOCS := --profile docs
PERFIL_SOLICITUDES := --profile solicitudes
PERFIL_ESTADISTICAS := --profile estadisticas
PERFIL_MONITORIZACION := --profile monitorizacion
PERFIL_OBSERVABILIDAD := --profile observability
PERFIL_DEV := --profile dev

# Puerto local de la documentación: DOCS_PORT en .env (8000 por defecto).
# Se usa para esperar a que dark-docs termine de construir y abrir el puerto.
DOCS_PUERTO := $(shell sed -n 's/^[[:space:]]*DOCS_PORT=\([0-9][0-9]*\).*/\1/p' .env 2>/dev/null | tail -1)
DOCS_PUERTO := $(if $(DOCS_PUERTO),$(DOCS_PUERTO),8000)

.PHONY: help doctor verificar up up-media up-docs up-solicitudes up-estadisticas up-monitorizacion up-observabilidad up-dev test migrar ddns ddns-f down down-v logs ps salud backup rebuild

help:
	@printf '%s\n' \
		'URUKAIS — El Archivo Oscuro · comandos disponibles:' \
		'  make doctor     Diagnóstico previo: Docker, permisos, .env y puertos' \
		'  make up         Levanta la pila completa (proxy, portal, API, base de datos)' \
		'  make up-media   Añade Jellyfin como servidor multimedia' \
		'  make up-docs    Añade la documentación MkDocs (espera a que responda)' \
		'  make up-solicitudes   Añade Seerr (solicitudes) + Jellyfin' \
		'  make up-estadisticas  Añade Jellystat (estadísticas de visionado)' \
		'  make up-monitorizacion Añade Uptime Kuma (monitorización)' \
		'  make up-observabilidad  Añade Prometheus + Grafana (métricas)' \
		'  make up-dev       Añade Adminer (inspector de BD, solo red interna)' \
		'  make test     Pruebas unitarias de la API (métricas)' \
		'  make ddns     Actualiza el registro DNS (OVH DynHost) si cambia la IP pública' \
		'  make migrar     Aplica migraciones pendientes a una BD ya creada (idempotente)' \
		'  make down       Detiene los contenedores (conserva los datos)' \
		'  make down-v     Detiene y ELIMINA los volúmenes (borra la base de datos)' \
		'  make logs       Sigue los registros de todos los servicios' \
		'  make ps         Estado de los contenedores' \
		'  make salud      Comprueba /api/salud en local' \
		'  make verificar  ¿Lo servido (portal, docs, API) coincide con el repositorio?' \
		'  make backup     Copia de seguridad (base de datos + configuración)' \
		'  make rebuild    Reconstruye las imágenes y reinicia'

up:
	$(COMPOSE) up -d --build

doctor:
	@bash scripts/doctor.sh

verificar:
	@bash scripts/verificar-web.sh

up-media:
	$(COMPOSE) $(PERFIL_MEDIA) up -d

up-docs:
	$(COMPOSE) $(PERFIL_DOCS) up -d
	@echo "Esperando a que la documentación responda en http://localhost:$(DOCS_PUERTO)/ (MkDocs tarda ~20 s en construir)…"
	@for i in $$(seq 1 45); do \
	  codigo=$$(curl -s -o /dev/null -w '%{http_code}' "http://localhost:$(DOCS_PUERTO)/" || true); \
	  if [ "$$codigo" = "200" ]; then echo "Documentación lista en http://localhost:$(DOCS_PUERTO)/"; exit 0; fi; \
	  sleep 2; \
	done; \
	echo "La documentación no respondió a tiempo. Revisa:"; \
	echo "  docker compose $(PERFIL_DOCS) logs --tail=30 docs"; \
	echo "  sudo ss -ltnp | grep :$(DOCS_PUERTO)   # ¿el puerto está libre?"; \
	exit 1

up-solicitudes:
	$(COMPOSE) $(PERFIL_SOLICITUDES) up -d

up-estadisticas:
	$(COMPOSE) $(PERFIL_ESTADISTICAS) up -d

up-monitorizacion:
	$(COMPOSE) $(PERFIL_MONITORIZACION) up -d

up-observabilidad:
	$(COMPOSE) $(PERFIL_OBSERVABILIDAD) up -d

up-dev:
	$(COMPOSE) $(PERFIL_DEV) up -d

# Actualiza el registro `terror.urukais.com` con la IP pública real (OVH DynHost).
# Necesita DYNDNS_USER y DYNDNS_PASSWORD en .env. ddns-f fuerza el cambio.
ddns:
	@bash scripts/ddns-ovh.sh

ddns-f:
	@bash scripts/ddns-ovh.sh --forzar

# Pruebas unitarias de la API (métricas en memoria). Usa el node del host si
# está instalado; si no, las ejecuta dentro de node:22-alpine montando backend/.
test:
	@if command -v node >/dev/null 2>&1; then \
		cd backend && node --test; \
	else \
		echo '→ el host no tiene node: ejecutando node:22-alpine en Docker'; \
		docker run --rm -v "$(CURDIR)/backend:/app" -w /app node:22-alpine node --test; \
	fi

# Aplica las migraciones idempotentes a una base de datos que ya existía.
# Necesario tras actualizar el repositorio: /docker-entrypoint-initdb.d solo
# ejecuta los .sql cuando el volumen de PostgreSQL se crea por primera vez.
migrar:
	@$(COMPOSE) up -d db
	@$(COMPOSE) exec -T db sh -c 'psql -U "$$POSTGRES_USER" -d "$$POSTGRES_DB" -v ON_ERROR_STOP=1 -f /docker-entrypoint-initdb.d/003_busqueda_trgm.sql'
	@$(COMPOSE) exec -T db sh -c 'test -f /docker-entrypoint-initdb.d/004_bloqueo_cuentas.sql || { echo "ERROR: falta 004_bloqueo_cuentas.sql en el contenedor db (revisa el montaje en docker-compose.yml)"; exit 1; }'
	@$(COMPOSE) exec -T db sh -c 'psql -U "$$POSTGRES_USER" -d "$$POSTGRES_DB" -v ON_ERROR_STOP=1 -f /docker-entrypoint-initdb.d/004_bloqueo_cuentas.sql'
	@$(COMPOSE) restart api

down:
	$(COMPOSE) down

down-v:
	$(COMPOSE) down -v

logs:
	$(COMPOSE) logs -f --tail=100

ps:
	$(COMPOSE) ps

rebuild:
	$(COMPOSE) up -d --build --force-recreate

salud:
	@for i in $$(seq 1 15); do \
	  respuesta=$$(curl -fsS http://127.0.0.1:3000/api/salud 2>/dev/null) && { echo "$$respuesta"; exit 0; }; \
	  sleep 2; \
	done; \
	echo 'API no disponible tras 30 s (revisa: docker compose logs --tail=30 api)'; exit 1

backup:
	@bash scripts/backup.sh
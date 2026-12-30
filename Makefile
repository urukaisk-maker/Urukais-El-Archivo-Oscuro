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

.PHONY: help doctor up up-media up-docs up-solicitudes up-estadisticas up-monitorizacion migrar down down-v logs ps salud backup rebuild

help:
	@printf '%s\n' \
		'URUKAIS — El Archivo Oscuro · comandos disponibles:' \
		'  make doctor     Diagnóstico previo: Docker, permisos, .env y puertos' \
		'  make up         Levanta la pila completa (proxy, portal, API, base de datos)' \
		'  make up-media   Añade Jellyfin como servidor multimedia' \
		'  make up-docs    Añade la documentación MkDocs' \
		'  make up-solicitudes   Añade Seerr (solicitudes) + Jellyfin' \
		'  make up-estadisticas  Añade Jellystat (estadísticas de visionado)' \
		'  make up-monitorizacion Añade Uptime Kuma (monitorización)' \
		'  make migrar     Aplica migraciones pendientes a una BD ya creada (idempotente)' \
		'  make down       Detiene los contenedores (conserva los datos)' \
		'  make down-v     Detiene y ELIMINA los volúmenes (borra la base de datos)' \
		'  make logs       Sigue los registros de todos los servicios' \
		'  make ps         Estado de los contenedores' \
		'  make salud      Comprueba /api/salud en local' \
		'  make backup     Copia de seguridad (base de datos + configuración)' \
		'  make rebuild    Reconstruye las imágenes y reinicia'

up:
	$(COMPOSE) up -d --build

doctor:
	@bash scripts/doctor.sh

up-media:
	$(COMPOSE) $(PERFIL_MEDIA) up -d

up-docs:
	$(COMPOSE) $(PERFIL_DOCS) up -d

up-solicitudes:
	$(COMPOSE) $(PERFIL_SOLICITUDES) up -d

up-estadisticas:
	$(COMPOSE) $(PERFIL_ESTADISTICAS) up -d

up-monitorizacion:
	$(COMPOSE) $(PERFIL_MONITORIZACION) up -d

# Aplica las migraciones idempotentes a una base de datos que ya existía.
# Necesario tras actualizar el repositorio: /docker-entrypoint-initdb.d solo
# ejecuta los .sql cuando el volumen de PostgreSQL se crea por primera vez.
migrar:
	@$(COMPOSE) exec -T db sh -c 'psql -U "$$POSTGRES_USER" -d "$$POSTGRES_DB" -v ON_ERROR_STOP=1 -f /docker-entrypoint-initdb.d/003_busqueda_trgm.sql'
	@$(COMPOSE) exec -T db sh -c 'psql -U "$$POSTGRES_USER" -d "$$POSTGRES_DB" -v ON_ERROR_STOP=1 -f /docker-entrypoint-initdb.d/004_bloqueo_cuentas.sql'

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
	@curl -fsS http://127.0.0.1:3000/api/salud || echo 'API no disponible'

backup:
	@bash scripts/backup.sh
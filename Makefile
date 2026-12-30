# ============================================================================
# URUKAIS — EL ARCHIVO OSCURO · Atajos de operación (Makefile)
# Uso:  make <objetivo>     ·     Lista:  make help
# ============================================================================

SHELL := /bin/bash
COMPOSE := docker compose
PERFIL_MEDIA := --profile media
PERFIL_DOCS := --profile docs

.PHONY: help doctor up up-media up-docs down down-v logs ps salud backup rebuild

help:
	@printf '%s\n' \
		'URUKAIS — El Archivo Oscuro · comandos disponibles:' \
		'  make doctor     Diagnóstico previo: Docker, permisos, .env y puertos' \
		'  make up         Levanta la pila completa (proxy, portal, API, base de datos)' \
		'  make up-media   Añade Jellyfin como servidor multimedia' \
		'  make up-docs    Añade la documentación MkDocs' \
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
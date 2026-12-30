# 11 · Mantenimiento

**URUKAIS — El Archivo Oscuro** · Versión 1.0 · 30 de diciembre de 2026

## 1. Rutinas periódicas

| Frecuencia | Tarea | Comando / referencia |
|---|---|---|
| Diaria (opcional) | Copia de seguridad | `./scripts/backup.sh` (o cron: `0 3 * * *`) |
| Diaria (opcional) | Copia cifrada fuera del servidor | `restic`/`rclone` sobre `backups/` |
| Semanal | Revisar logs y estado | `make ps`, `docker compose logs --tail=100` |
| Mensual | Actualizar imágenes y dependencias | `docker compose pull && docker compose up -d --build` |
| Mensual | Revisar uso de disco | `df -h`, `du -sh media backups` |
| Trimestral | Probar restauración de copia | Volcado a una base temporal y verificación |
| Trimestral | Revisar contenido y derechos | Actualizar fichas y procedencias |
| Anual | Revisar contraseñas y secretos | Rotación de `JWT_SECRET` y credenciales |

## 2. Copias de seguridad

### Qué guarda `scripts/backup.sh`

1. `db-AAAAMMDD-HHMMSS.sql` — volcado completo de PostgreSQL (`pg_dump` dentro del contenedor).
2. `config-AAAAMMDD-HHMMSS.tar.gz` — `.env`, `docker-compose.yml` y `proxy/Caddyfile`.
3. Con `--con-media`: `media-AAAAMMDD-HHMMSS.tar.gz` — mediateca completa (puede ser muy pesada).

Las copias se escriben en `./backups` (ignoradas por Git). Se puede cambiar el destino con `DEST=`.

### Automatización sugerida (cron)

```cron
# Todos los días a las 03:15
15 3 * * * cd /ruta/a/Urukais-El-Archivo-Oscuro && ./scripts/backup.sh >> backups/backup.log 2>&1
```

### Restauración

```bash
# 1) Base de datos
docker compose exec -T db psql -U archivo -d archivo_oscuro < backups/db-AAAAMMDD-HHMMSS.sql

# 2) Configuración
tar -xzf backups/config-AAAAMMDD-HHMMSS.tar.gz -C /ruta/del/proyecto
docker compose up -d

# 3) Mediateca (si se incluyó)
tar -xzf backups/media-AAAAMMDD-HHMMSS.tar.gz -C /ruta/del/proyecto
```

> Tras restaurar la base de datos, comprueba la salud (`make salud`) y vuelve a arrancar la API:
> `docker compose restart api`.

### Retención recomendada

- 7 copias diarias + 4 semanales + 6 mensuales (esquema 7-4-6).
- Al menos una copia semanal fuera del servidor (disco externo cifrado o almacenamiento cifrado).

## 3. Actualizaciones

### Imágenes y dependencias

```bash
docker compose pull            # caddy, postgres, jellyfin, mkdocs
cd backend && npm update && cd ..   # dependencias de la API (revisar package-lock)
docker compose up -d --build
```

### El portal va horneado en la imagen `dark-web`

El portal es un sitio estático copiado **dentro** de la imagen `dark-web` (`frontend/Dockerfile`:
`COPY public/ /usr/share/nginx/html/`). Por eso `git pull` **no** cambia lo que se ve en
`http://localhost`: hay que reconstruir el contenedor.

```bash
git pull
make up            # docker compose up -d --build → reconstruye dark-web y dark-api
make migrar        # aplica migraciones idempotentes (p. ej. la 003 de trigramas)
make salud
```

Comprobaciones rápidas:

```bash
docker compose exec dark-web grep -c 'cam-sombra' /usr/share/nginx/html/index.html   # > 0 → portal nuevo
curl -s http://localhost/js/ambiente.js | grep -c fijarSombra                        # 1 → JS nuevo servido
curl -sI http://localhost/css/estilos.css | grep -i cache-control                    # Cache-Control: no-cache
```

**Caché del navegador**: `frontend/nginx.conf` sirve HTML, CSS, JS y datos con `Cache-Control: no-cache`
(revalidación por ETag/Last-Modified), de modo que tras reconstruir basta un refresco normal. Solo las
imágenes (`/img/`) llevan 7 días de caché, y cada cambio es un archivo nuevo (sin riesgo de servir una
versión antigua). Si tenías abierta la versión previa, un `Ctrl+Shift+R` la primera vez termina de
descartarla.

### Migraciones de datos

`/docker-entrypoint-initdb.d` solo ejecuta los `.sql` cuando el volumen `pgdata` se crea. En una
instalación ya existente, aplica las migraciones idempotentes con `make migrar` (equivale a ejecutar
`003_busqueda_trgm.sql` con `psql` dentro de `dark-db`). Reiniciar con `down -v` solo es aceptable en
instalaciones nuevas y con copia previa.

### Regenerar el catálogo maestro

```bash
node scripts/generar-datos.mjs   # reescribe 002_datos.sql y catalogo.json
```

## 4. Monitorización

### Salud de los servicios

```bash
make salud
docker inspect --format '{{.State.Health.Status}}' dark-db dark-api dark-web
```

Cada contenedor principal define `healthcheck` en su Dockerfile o en el compose
(`pg_isready` en `db`, `wget /api/salud` en `api`, `wget /healthz` en `web`).

### Logs

```bash
make logs                      # todos los servicios
docker compose logs -f api     # solo la API
docker compose logs -f proxy   # accesos y errores de Caddy
```

La API registra `MÉTODO RUTA → ESTADO (duración)`. Los errores no controlados llevan la marca `[api]`.

### Métricas básicas

- `GET /api/estadisticas` → piezas, categorías, etiquetas y usuarios.
- Uso de disco de `pgdata`, `jellyfin_config` y `./media`.

## 5. Incidencias frecuentes

| Síntoma | Causa probable | Solución |
|---|---|---|
| `502 Bad Gateway` en el portal | `web` o `api` caídos | `make ps`; `docker compose logs web api`; `docker compose restart api` |
| `/api/salud` devuelve `degradado` | Base de datos sin conexión | `make ps` → `db`; revisar `docker compose logs db`; `pg_isready` dentro del contenedor |
| La API no arranca tras cambiar `.env` | `JWT_SECRET` vacío | Definir `JWT_SECRET` y `docker compose up -d --force-recreate api` |
| Caddy no emite certificado | DNS no apunta al servidor o puertos cerrados | `dig terror.urukais.com`; `ufw status`; revisar `docker compose logs proxy` |
| El portal muestra el catálogo pero no deja iniciar sesión | API inalcanzada (modo instantánea) | Comprobar `make salud` y la ruta `/api` en Caddy |
| El sonido no suena al entrar | Política de autoplay | Es normal: pulsa el altavoz o cualquier parte de la página |
| Jellyfin no carga contenido | Ruta mal montada o formato no soportado | Verificar `./media/...` y las rutas `/media/...` en las bibliotecas |
| Los datos sembrados no aparecen | `pgdata` ya existía sin seed | `docker compose down -v && docker compose up -d` (con copia previa) |
| Error `port is already allocated` | Otro servicio usa 80/443 | `sudo ss -ltnp \| grep -E ':80\|:443'`; detener el servicio en conflicto |
| `permission denied while trying to connect to the docker API` | Usuario fuera del grupo `docker` o daemon parado | `sudo systemctl enable --now docker`; `sudo usermod -aG docker "$USER" && newgrp docker`; o `sudo make up` |
| `.env` con formato de enlace copiado (`SITE_ADDRESS=[…](…)`) | Copia desde una vista con enlaces | Dejar solo el dominio: `SITE_ADDRESS=terror.urukais.com` (o `:80` en local); `make doctor` lo detecta |
| `password authentication failed for user "archivo"` | Se cambió `POSTGRES_PASSWORD` con el volumen `pgdata` ya inicializado | Cambiar la contraseña con `ALTER USER` dentro de la base de datos (ver 10 · Despliegue) o `docker compose down -v` si es una instalación nueva |
| El portal no muestra los cambios tras `git pull` | El portal estático vive dentro de la imagen `dark-web`; `git pull` no reconstruye el contenedor | `make up` (reconstruye `dark-web` y `dark-api`) y refrescar; si venías de una versión anterior, un `Ctrl+Shift+R` la primera vez (ver § 3) |

## 6. Limpieza

```bash
docker system prune -af --volumes   # ¡cuidado! elimina volúmenes no usados (pgdata incluido si no está montado)
docker image prune -f
```

Para limpiar solo lo seguro:

```bash
docker container prune
docker image prune -f
```

Rotación de logs si crecen mucho:

```bash
# Límite por contenedor en /etc/docker/daemon.json
# { "log-driver": "json-file", "log-opts": { "max-size": "10m", "max-file": "3" } }
sudo systemctl restart docker
```

## 7. Historial de cambios del proyecto

| Versión | Fecha | Cambios |
|---|---|---|
| 1.0 | 2026-12-30 | Creación del expediente técnico y de la v1.0 del portal, API, base de datos y Docker |

*Las incidencias relevantes se anotan en este documento para dejar constancia.*
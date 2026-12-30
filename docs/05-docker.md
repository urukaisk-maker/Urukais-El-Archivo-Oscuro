# 05 · Docker

**URUKAIS — El Archivo Oscuro** · Versión 1.0 · 30 de diciembre de 2026

## 1. Estructura de la pila

Todo el sistema se define en un único `docker-compose.yml` (raíz del repositorio), con nombre de proyecto
`archivo-oscuro`. La red interna es `red_archivo` (bridge).

| Servicio | Contenedor | Imagen | Construcción | Perfil |
|---|---|---|---|---|
| `proxy` | `dark-proxy` | `caddy:2-alpine` | No | — (siempre) |
| `web` | `dark-web` | `nginx:1.27-alpine` | `./frontend` | — |
| `api` | `dark-api` | `node:22-alpine` | `./backend` | — |
| `db` | `dark-db` | `postgres:16-alpine` | No | — |
| `jellyfin` | `dark-media` | `jellyfin/jellyfin:12.4` | No | `media`, `solicitudes` |
| `docs` | `dark-docs` | `squidfunk/mkdocs-material` | No | `docs` |
| `seerr` | `dark-seerr` | `ghcr.io/seerr-team/seerr:latest` | No | `solicitudes` |
| `jellystat-db` | `dark-jellystat-db` | `postgres:18-alpine` | No | `estadisticas` |
| `jellystat` | `dark-jellystat` | `cyfershepard/jellystat:latest` | No | `estadisticas` |
| `uptime-kuma` | `dark-monitor` | `louislam/uptime-kuma:2` | No | `monitorizacion` |
| `prometheus` | `dark-prometheus` | `prom/prometheus:v2.55.1` | No | `observability` |
| `grafana` | `dark-grafana` | `grafana/grafana:11.3.0` | No | `observability` |
| `adminer` | `dark-adminer` | `adminer:4.8.1` | No | `dev` |

> **Por qué Jellyfin lleva dos perfiles**: un servicio solo puede referenciar en `depends_on` a otro cuyo
> perfil esté activo. Seerr (perfil `solicitudes`) depende de Jellyfin, así que Jellyfin comparte ese
> perfil: `docker compose --profile solicitudes up -d` levanta Jellyfin + Seerr; el arranque normal de la
> pila (`docker compose up -d`) no toca ninguno de los dos.

## 2. Redes y puertos

- **Red `red_archivo`**: comunicación entre servicios por nombre (`web:80`, `api:3000`, `db:5432`,
  `jellyfin:8096`, `docs:8000`).
- **Públicos**: solo `80` y `443` (TCP) y `443` (UDP, QUIC/HTTP3) publicados por `dark-proxy`.
- **Solo localhost**: `127.0.0.1:3000` (API, para depurar), `127.0.0.1:8000` (documentación MkDocs,
  perfil `docs`), `127.0.0.1:8096` (Jellyfin, si está activo), `127.0.0.1:5055` (Seerr),
  `127.0.0.1:3000` (Jellystat), `127.0.0.1:3001` (Uptime Kuma), `127.0.0.1:3002` (Grafana) y
  `127.0.0.1:8081` (Adminer) — los servicios con perfil solo existen
  cuando se activa su perfil. Prometheus **no publica ningún puerto**: solo habla con Grafana
  por la red interna. El puerto de la documentación se puede cambiar con `DOCS_PORT` (`.env`)
  si el 8000 está ocupado en el host.

`make doctor` comprueba también ese puerto (lee `DOCS_PORT` de `.env`, 8000 por defecto) y distingue
si lo ocupa `dark-docs`, otro contenedor (te dice cuál) o un proceso del host, en cuyo caso sugiere
un puerto alternativo. Para `80` y `443` hace lo mismo: si los publica `dark-proxy` los da por buenos
(el proxy ya está sirviendo) y si es otro contenedor o proceso del host te dice cuál. `make up-docs` espera a que MkDocs termine de construir antes de comprobar la
respuesta, y `make salud` reintenta durante 30 s mientras arranca la API.

## 3. Volúmenes

| Volumen | Montaje | Contenido |
|---|---|---|
| `caddy_data` | `/data` | Certificados TLS y estado de ACME |
| `caddy_config` | `/config` | Configuración automática de Caddy |
| `pgdata` | `/var/lib/postgresql/data` | Base de datos PostgreSQL (catálogo, usuarios…) |
| `jellyfin_config` | `/config` | Bibliotecas, usuarios y metadatos de Jellyfin |
| `jellyfin_cache` | `/cache` | Caché de imágenes y transcodificación |
| `seerr_config` | `/app/config` | Configuración y solicitudes de Seerr |
| `jellystat_pgdata` | `/var/lib/postgresql/data` | Base de datos de estadísticas de Jellystat |
| `jellystat_backup` | `/app/backend/backup-data` | Copias y exportaciones de Jellystat |
| `uptime_kuma` | `/app/data` | Configuración, monitores e historial de Uptime Kuma |
| `prometheus_data` | `/prometheus` | Series de métricas de Prometheus (retención 15 días) |
| `grafana_data` | `/var/lib/grafana` | Paneles, usuarios y configuración de Grafana |
| (bind) `./media` | `/media` (solo lectura) | Mediateca del archivo |
| (bind) `./docs` y `mkdocs.yml` | `/docs` (solo lectura) | Sitio MkDocs |

> **Regla de oro**: los archivos audiovisuales nunca viven dentro de las capas de un contenedor. Están en
> `./media` del servidor y se montan donde hacen falta; así se pueden reconstruir contenedores sin perder
> películas, documentos, música ni configuración.

## 4. Variables de entorno

Se cargan desde `.env` (plantilla en `.env.example`; `.env` está ignorado por Git).

| Variable | Uso | Ejemplo |
|---|---|---|
| `SITE_ADDRESS` | Dirección pública que atiende Caddy | `terror.urukais.com` (o `:80` en local) |
| `SITE_PUBLIC_URL` | URL pública comunicada a Jellyfin | `https://terror.urukais.com` |
| `ACME_EMAIL` | Correo para Let's Encrypt | `admin@urukais.com` |
| `POSTGRES_USER` / `POSTGRES_PASSWORD` / `POSTGRES_DB` | Credenciales de la base de datos | `archivo` / … / `archivo_oscuro` |
| `JWT_SECRET` | Clave de firma de los tokens de sesión | `openssl rand -hex 48` |
| `JWT_EXPIRES` | Caducidad del token | `7d` |
| `CORS_ORIGIN` | Orígenes permitidos (lista separada por comas) | vacío = cualquiera |

## 5. Ciclo de vida del arranque

1. `docker compose up -d --build` crea red, volúmenes e imágenes (`frontend` y `backend`).
2. `db` arranca y ejecuta **solo la primera vez** los scripts de `backend/migrations/` montados en
   `/docker-entrypoint-initdb.d/`: `001_esquema.sql` (tablas, índices, extensiones), `002_datos.sql`
   (categorías, 20 piezas, etiquetas y usuario `admin`), `003_busqueda_trgm.sql` (trigramas) y
   `004_bloqueo_cuentas.sql` (tabla `login_lockouts`). En una base ya creada se aplican con `make migrar`,
   que primero recrea el contenedor `db` para montar las migraciones nuevas.
3. `db` pasa su `healthcheck` (`pg_isready`) → `api` arranca después (`depends_on: condition: service_healthy`).
4. `api` y `web` exponen su propio `healthcheck` (Dockerfile) para que `proxy` pueda depender de ellos.
5. Caddy obtiene el certificado de `SITE_ADDRESS` y sirve el portal.

> **Nota**: los scripts de inicialización de PostgreSQL no se vuelven a ejecutar si el volumen `pgdata`
> ya existe. Para regenerar el esquema o los datos: `docker compose down -v && docker compose up -d` o
> ejecuta el SQL a mano con `psql`.

## 6. Perfiles opcionales

La pila principal (proxy, portal, API, base de datos) arranca sin perfiles. Cada servicio opcional vive
bajo su propio `profiles` y solo se levanta cuando se pide expresamente; **ninguno arranca por defecto**:

=== "Media (Jellyfin)"
    ```bash
    # Añadir el servidor multimedia (Jellyfin) en 127.0.0.1:8096
    docker compose --profile media up -d
    # o: make up-media
    ```

=== "Docs (MkDocs)"
    ```bash
    # Añadir la documentación (MkDocs) en 127.0.0.1:8000
    docker compose --profile docs up -d
    # o: make up-docs
    ```

=== "Solicitudes (Seerr)"
    ```bash
    # Añade Seerr (127.0.0.1:5055) y también Jellyfin, porque depende de él
    docker compose --profile solicitudes up -d
    # o: make up-solicitudes
    ```

=== "Estadísticas (Jellystat)"
    ```bash
    # Añade Jellystat (127.0.0.1:3000) + su PostgreSQL propio
    docker compose --profile estadisticas up -d
    # o: make up-estadisticas
    ```

=== "Monitorización (Uptime Kuma)"
    ```bash
    # Añade Uptime Kuma (127.0.0.1:3001)
    docker compose --profile monitorizacion up -d
    # o: make up-monitorizacion
    ```

Para combinar perfiles, repite `--profile` (o usa `COMPOSE_PROFILES=solicitudes,monitorizacion`):

```bash
docker compose --profile solicitudes --profile monitorizacion up -d
```

Para publicar los servicios opcionales en subdominios propios, descomenta el bloque correspondiente en
`proxy/Caddyfile` y crea los registros DNS `docs.urukais.com` y `media.urukais.com`.

## 7. Construcción de imágenes

### `frontend/Dockerfile`

```dockerfile
FROM nginx:1.27-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY public/ /usr/share/nginx/html/
EXPOSE 80
HEALTHCHECK ... wget -qO- http://127.0.0.1/healthz
CMD ["nginx", "-g", "daemon off;"]
```

`nginx.conf` añade cabeceras de seguridad, gzip, caché de recursos estáticos y `/healthz`.

### `backend/Dockerfile`

```dockerfile
FROM node:22-alpine
ENV NODE_ENV=production
WORKDIR /app
COPY package.json package-lock.json* ./
RUN npm install --omit=dev --no-audit --no-fund
COPY src ./src
RUN addgroup -S archivo && adduser -S archivo -G archivo
USER archivo
EXPOSE 3000
HEALTHCHECK ... wget -qO- http://127.0.0.1:3000/api/salud
CMD ["node", "src/server.js"]
```

Detalles relevantes:

- `package-lock.json` versionado para instalaciones reproducibles (`npm install` usa el lockfile).
- La API corre como usuario sin privilegios (`archivo`).
- El `healthcheck` consulta `/api/salud`, que verifica además la conexión a PostgreSQL.

## 8. Seguridad de los contenedores

| Medida | Detalle |
|---|---|
| Usuario sin privilegios | `dark-api` corre como `archivo`; `postgres` y `nginx` usan sus usuarios estándar |
| Mediateca en solo lectura | `./media:/media:ro` para Jellyfin |
| Configuración en solo lectura | `Caddyfile`, migraciones y documentación montados `:ro` |
| Sin secretos en imágenes | Credenciales y `JWT_SECRET` solo vía `.env` en tiempo de ejecución |
| Puertos mínimos | Solo 80/443 públicos; API y Jellyfin ligados a `127.0.0.1` |
| Actualizaciones | `docker compose pull && docker compose up -d` cuando haya nuevas versiones |

## 9. Comandos útiles

```bash
docker compose config          # validar la configuración
docker compose ps              # estado de los contenedores
docker compose logs -f api     # seguir los registros de la API
docker compose restart web     # reiniciar solo el portal
docker compose exec db psql -U archivo -d archivo_oscuro   # entrar a la base de datos
docker compose down -v         # parar y borrar volúmenes (¡destruye datos!)
```

*Atajos equivalentes: `make up`, `make up-media`, `make up-docs`, `make down`, `make logs`, `make ps`,
`make salud`, `make backup`, `make rebuild`.*
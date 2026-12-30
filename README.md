# 🦇 URUKAIS — El Archivo Oscuro

**Archivo audiovisual de terror, misterio y horror documental** · `terror.urukais.com`
Un proyecto de [Urukais](https://urukais.com) · Documentación: [urukais.com/Urukais-El-Archivo-Oscuro](https://urukais.com/Urukais-El-Archivo-Oscuro/)

![Portada del archivo](frontend/public/img/hero-archivo.jpg)

---

## Qué es

**URUKAIS — El Archivo Oscuro** es una plataforma web personal dedicada al terror documental, el cine de
horror clásico, los vídeos inquietantes, la biblioteca oscura, la mitología y la cámara sonora. No es un
«Netflix con plantilla oscura»: es un **archivo secreto**, con identidad visual siniestra, sonido
sintetizado en vivo y fichas que declaran con honestidad su nivel de evidencia.

Todo funciona dentro de **Docker** (Docker Compose), se publica en `terror.urukais.com` con HTTPS
automático y su código vive en GitHub.

## Seis secciones

| | Sección | Contenido |
|---|---|---|
| I | **Expedientes** | Casos y misterios reconstruidos (documentales) |
| II | **Cinemateca del terror** | Cine clásico en dominio público (*Nosferatu*, *Caligari*, *La noche de los muertos vivientes*…) |
| III | **Vídeos inquietantes** | Cortometrajes y cintas recuperadas de creación propia |
| IV | **Biblioteca oscura** | Dossiers, transcripciones y catálogos |
| V | **Mitología y leyendas** | Leyendas de tradición oral reelaboradas |
| VI | **Cámara sonora** | Ambientes sintetizados (dron, viento, órgano, latido) |

## Características

- **Portal estático** (HTML, CSS y JavaScript sin framework) con grano de película, niebla, viñeta,
  tipografía gótica y **Modo Noche**.
- **API REST** en Node.js + Express + PostgreSQL 16 con búsqueda a texto completo en español.
- **Cuentas y área personal**: registro, inicio de sesión (JWT + scrypt), favoritos e historial.
- **Cámara sonora** sintetizada con Web Audio API: sin archivos, sin derechos de terceros, sin autoplay.
- **Respaldo local**: si la API no responde, el portal funciona con una instantánea `catalogo.json`.
- **Infraestructura Docker**: Caddy (HTTPS), nginx (portal), Node (API), PostgreSQL, y perfiles opcionales
  para **Jellyfin** (multimedia) y **MkDocs Material** (documentación).
- **Expediente técnico completo** (12 documentos + índice) en `docs/`.
- **Copias de seguridad** automatizadas (`scripts/backup.sh`).

## Puesta en marcha

Requisitos: Linux (probado en Garuda), Docker Engine 24+ y el plugin `docker compose` v2.

```bash
git clone https://github.com/urukaisk-maker/Urukais-El-Archivo-Oscuro.git
cd Urukais-El-Archivo-Oscuro

cp .env.example .env          # edita secretos: POSTGRES_PASSWORD y JWT_SECRET
make doctor                   # diagnóstico: Docker, permisos, .env y puertos
make up                       # docker compose up -d --build

make salud                    # comprueba la API en http://127.0.0.1:3000/api/salud
make verificar                # ¿lo servido (portal, docs, API) coincide con el repo?
```

> Si `make up` falla con *permission denied while trying to connect to the docker API*, añade tu usuario
> al grupo `docker` (`sudo usermod -aG docker "$USER"` + `newgrp docker`) y activa el servicio
> (`sudo systemctl enable --now docker`). `make doctor` detecta y explica este problema.

Abre <http://localhost> (o `https://terror.urukais.com` si el DNS ya apunta al servidor).

> **Tras un `git pull`, el portal no cambia hasta reconstruir**: el sitio estático va horneado dentro de
> la imagen `dark-web`. Ejecuta `make up` (reconstruye `dark-web` y `dark-api`); después basta un refresco
> normal, porque HTML/CSS/JS se revalidan (`Cache-Control: no-cache`).

### Perfiles opcionales

```bash
make up-media           # Jellyfin (servidor multimedia) en http://localhost:8096
make up-docs            # Documentación MkDocs en http://localhost:8000 (DOCS_PORT si está ocupado)
make up-solicitudes     # Seerr (solicitudes) en http://localhost:5055 + Jellyfin
make up-estadisticas    # Jellystat (estadísticas) en http://localhost:3000
make up-monitorizacion  # Uptime Kuma (monitorización) en http://localhost:3001
make up-observabilidad   # Prometheus + Grafana (métricas) en http://localhost:3002
make up-dev              # Adminer (inspector de BD) en http://localhost:8081
make migrar             # migraciones idempotentes (p. ej. búsqueda con trigramas)
```

Ninguno de los servicios opcionales arranca con la pila principal: cada uno vive bajo su propio `profiles`.
Para publicarlos en subdominios propios (`media.urukais.com`, `docs.urukais.com`…), descomenta el bloque
correspondiente en `proxy/Caddyfile` y crea los registros DNS. Detalle de configuración en
`docs/13-operacion-visual.md` § 7.

### Pruebas locales sin dominio

En `.env`, pon `SITE_ADDRESS=:80` y Caddy servirá HTTP plano en el puerto 80.

## Estructura del repositorio

```
Urukais-El-Archivo-Oscuro/
├── backend/                  API REST (Node.js + Express + PostgreSQL)
│   ├── Dockerfile
│   ├── migrations/           001_esquema.sql · 002_datos.sql (seed)
│   ├── test/metricas.test.mjs  Pruebas de métricas (`make test`)
│   └── src/                  server.js · db.js · auth.js · routes/ · metricas.js
├── frontend/                 Portal estático (nginx)
│   ├── Dockerfile · nginx.conf
│   └── public/               index.html · css/ · js/ · img/ · data/catalogo.json
├── proxy/Caddyfile           HTTPS automático y reparto de rutas
├── observability/            Prometheus + Grafana del perfil `observability` (config, panel)
├── docs/                     Expediente técnico (MkDocs)
├── media/                    Mediateca (no versionada; estructura con .gitkeep)
├── scripts/
│   ├── generar-datos.mjs     Genera seed SQL + instantánea JSON desde una sola fuente
│   └── backup.sh             Copia de seguridad (base de datos + configuración)
├── .github/workflows/        Publicación de la documentación en GitHub Pages
├── docker-compose.yml        Pila de servicios y perfiles (media, docs, solicitudes, estadisticas, monitorizacion, observability, dev)
├── Makefile                  Atajos: up · down · logs · salud · backup · rebuild · test
├── mkdocs.yml                Configuración de la documentación
└── .env.example              Variables de entorno (plantilla)
```

## Servicios

| Contenedor | Imagen | Puerto interno | Responsabilidad |
|---|---|---|---|
| `dark-proxy` | `caddy:2-alpine` | 80/443 | HTTPS, cabeceras, reparto de rutas |
| `dark-web` | `nginx:1.27-alpine` (build) | 80 | Portal estático |
| `dark-api` | `node:22-alpine` (build) | 3000 | API REST, autenticación, favoritos |
| `dark-db` | `postgres:16-alpine` | 5432 | Catálogo, usuarios, favoritos, historial |
| `dark-media` | `jellyfin/jellyfin:12.4` | 8096 | Reproducción multimedia (perfil `media`) |
| `dark-docs` | `squidfunk/mkdocs-material` | 8000 | Documentación (perfil `docs`) |
| `dark-seerr` | `ghcr.io/seerr-team/seerr` | 5055 | Solicitudes con aprobación (perfil `solicitudes`) |
| `dark-jellystat` + `dark-jellystat-db` | `cyfershepard/jellystat` + `postgres:18-alpine` | 3000 | Estadísticas de visionado (perfil `estadisticas`) |
| `dark-monitor` | `louislam/uptime-kuma:2` | 3001 | Monitorización de servicios (perfil `monitorizacion`) |
| `dark-prometheus` + `dark-grafana` | `prom/prometheus:v2.55.1` + `grafana/grafana:11.3.0` | 9090 (interno) / 3002 | Métricas de la API y paneles (perfil `observability`) |
| `dark-adminer` | `adminer:4.8.1` | 8080 (interno) → `127.0.0.1:8081` | Inspector de la base de datos (perfil `dev`) |

Todos los servicios llevan **healthcheck** (`dark-db` con `pg_isready`, `dark-api` con `/api/salud`,
`dark-web` con la portada) y **límites de CPU y memoria** en `deploy.resources.limits`. `dark-api` espera a
que `dark-db` esté `healthy` (`condition: service_healthy`). Jellyfin admite ajuste con `JELLYFIN_CPUS` y
`JELLYFIN_MEMORY` (2 CPU / 2 GB por defecto; con menos de 16 GB de RAM, 1.5 / 1.5G). Detalle y comprobación
en `docs/10-despliegue.md` § 5.

## Catálogo inicial

El seed incluye **20 piezas** (4 expedientes, 6 películas de dominio público, 3 vídeos propios, 3 documentos,
2 leyendas, 2 ambientes sonoros), **6 categorías**, **46 etiquetas** y un usuario `admin` con rol
`archivista`.

> ⚠️ **Credenciales iniciales**: `admin` / `Urukais#2026`. **Cámbialas en el primer arranque**
> (procedimiento en `docs/09-seguridad.md`).

Regenerar el catálogo maestro (seed SQL + instantánea del portal):

```bash
node scripts/generar-datos.mjs
```

## API (resumen)

| Método | Ruta | Descripción |
|---|---|---|
| GET | `/api/salud` | Healthcheck de API y base de datos |
| GET | `/metrics` | Métricas Prometheus de la API (fuera de `/api`; no la publica Caddy) |
| GET | `/api/categorias` · `/api/items` · `/api/items/:slug` · `/api/busqueda?q=` | Catálogo |
| GET | `/api/etiquetas` · `/api/estadisticas` | Metadatos y estadísticas |
| POST | `/api/auth/registro` · `/api/auth/login` | Cuentas y sesión (JWT) |
| GET | `/api/auth/me` · `/api/favoritos` · `/api/historial` | Área personal (con sesión) |
| POST/DELETE | `/api/favoritos/:itemId` | Favoritos (con sesión) |

Filtros de `/api/items`: `categoria`, `kind`, `status`, `anio`, `pais`, `tag`, `q`, `destacadas`, `limite`,
`offset`. La búsqueda con `q` combina texto completo, `ILIKE` y **similitud de trigramas** para tolerar
erratas (`TRGM_UMBRAL`, por defecto `0.3`) y ordena por título exacto → texto completo → trigramas.
Documentación completa en `docs/07-api.md` y **contrato OpenAPI 3.1** en `docs/openapi/openapi.yaml`, con
visor interactivo (`docs/openapi/viewer.html`, Swagger UI vendorizado, sin CDN) y tabla de endpoints en
`docs/api.md`. Límite de tasa por IP: 60/min lectura, 10/min autenticación, 30/min escritura (`429` +
`Retry-After`, exentas las peticiones internas sin `X-Forwarded-For`). Para comprobar que el contrato sigue
cubriendo el backend: `python3 scripts/validar-openapi.py`. Además, tras 5 fallos consecutivos de login
(por cuenta, no por IP; `AUTH_MAX_FALLOS` / `AUTH_BLOQUEO_MIN`, estado en PostgreSQL) la cuenta se bloquea 15 min
y responde `429` + `Retry-After`.

> **Instalaciones ya existentes**: tras `git pull`, aplica la migración idempotente de búsqueda con
> `make migrar` (la 003 solo se ejecuta sola en bases de datos recién creadas).

## Sonido y Modo Noche

- La **cámara sonora** sintetiza el ambiente en el navegador (Web Audio): dron, viento, órgano y latido, con
  mezclas *Archivo*, *Niebla*, *Órgano* y *Latido*.
- **Modular**: slider **Sombra** (0–100; filtro paso bajo maestro 8000 → 400 Hz exponencial + distorsión
  0 → 0,35) y **XY pad** (*Tensión* 0,05–2 Hz exponencial en un LFO; *Inestabilidad* 0–40 cents lineales),
  con tabla de mapeo por ambiente, transiciones suaves de 50/80 ms y persistencia en `urukais.camara.sombra`
  y `urukais.camara.xy`. Deshabilitados si el sonido está apagado; se restauran al recargar.
- Nunca suena sin un gesto del usuario; recuerda volumen y ambiente en `localStorage`.
- El **Modo Noche** oscurece y enfría el portal y, si el sonido está activo, cambia al ambiente «Noche».

## Documentación

El expediente técnico completo (13 archivos) está en `docs/` y se sirve con MkDocs Material:

```bash
make up-docs                     # http://localhost:8000 (o el DOCS_PORT que fijes en .env)
# o sin Docker:
pip install "mkdocs-material>=9.5" && mkdocs serve
```

Si al abrir la documentación o el portal ves contenido viejo, `make verificar` te dice si es una copia
desactualizada del contenedor (`make rebuild`, `docker compose --profile docs restart docs`) o caché
del navegador (recarga forzada).

| Documento | Contenido |
|---|---|
| [01 · Memoria](docs/01-memoria-del-proyecto.md) | Visión, objetivos, alcance y riesgos |
| [02 · Requisitos](docs/02-requisitos.md) | Requisitos funcionales y no funcionales |
| [03 · Arquitectura](docs/03-arquitectura.md) | Componentes, flujos y decisiones (ADR) |
| [04 · Diseño visual](docs/04-diseno-visual.md) | Identidad, color, tipografía, wireframes |
| [05 · Docker](docs/05-docker.md) | Contenedores, redes, volúmenes y perfiles |
| [06 · Base de datos](docs/06-base-de-datos.md) | Modelo, índices y migraciones |
| [07 · API](docs/07-api.md) | Endpoints, filtros y ejemplos |
| [API · Contrato OpenAPI](docs/api.md) | Contrato OpenAPI 3.1, visor Swagger UI y mantenimiento |
| [08 · Multimedia](docs/08-multimedia.md) | Jellyfin, FFmpeg, derechos y cámara sonora |
| [09 · Seguridad](docs/09-seguridad.md) | Autenticación, secretos, red y hardening |
| [10 · Despliegue](docs/10-despliegue.md) | Instalación, DNS, HTTPS y publicación |
| [11 · Mantenimiento](docs/11-mantenimiento.md) | Rutinas, copias e incidencias |
| [12 · Manual de usuario](docs/12-manual-de-usuario.md) | Guía para visitantes |
| [13 · Operación visual](docs/13-operacion-visual.md) | Portainer, Dockge y VCompose |

## Copias de seguridad

```bash
./scripts/backup.sh               # pg_dump + configuración → ./backups
./scripts/backup.sh --con-media   # incluye la mediateca (pesada)
```

## Derechos y contenido

Las obras audiovisuales alojadas en la mediateca son de **dominio público** o de **creación propia**. Los
expedientes de creación propia se etiquetan como *testimonio*, *leyenda* o *ficción* según su nivel de
evidencia: no representan hechos reales. La música ambiental se sintetiza en vivo y no incluye material de
terceros.

## Licencia

[MIT](LICENSE) © 2026 Urukais — terror.urukais.com
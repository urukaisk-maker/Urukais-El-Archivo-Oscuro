# 03 · Arquitectura

**URUKAIS — El Archivo Oscuro** · Versión 1.0 · 30 de diciembre de 2026

## 1. Vista general

El sistema es una aplicación modular contenida en Docker Compose: un proxy inverso (Caddy) recibe el tráfico
público por HTTPS y lo reparte entre el portal estático, la API, la documentación y, opcionalmente, el
servidor multimedia. La base de datos PostgreSQL guarda el catálogo, los usuarios y el área personal. Los
archivos pesados viven en el sistema de archivos del servidor, montados en los contenedores que los necesitan.

```mermaid
flowchart LR
    U[Visitante] -->|HTTPS 443| P[dark-proxy · Caddy]

    P -->|/| W[dark-web · nginx<br/>portal estático]
    P -->|/api/*| A[dark-api · Node.js<br/>API REST]
    P -->|docs.urukais.com| D[dark-docs · MkDocs]
    P -->|media.urukais.com| J[dark-media · Jellyfin]

    A -->|SQL| B[(dark-db · PostgreSQL 16)]

    subgraph OPCIONALES["Perfiles opcionales · no arrancan por defecto"]
        direction TB
        S["dark-seerr · Seerr<br/>solicitudes · 127.0.0.1:5055"]
        JS["dark-jellystat · Jellystat<br/>estadísticas · 127.0.0.1:3000"]
        JDB[("dark-jellystat-db · PostgreSQL 18")]
        UK["dark-monitor · Uptime Kuma<br/>monitorización · 127.0.0.1:3001"]
    end

    J -.->|/media · solo lectura| M["./media<br/>mediateca"]
    D -.->|.:/docs · solo lectura| R["./docs<br/>expediente técnico"]
    W -.->|./frontend/public| F["portal"]

    S -.->|depends_on: service_started| J
    JS -->|SQL| JDB
    JS -.->|URL interna + clave de API| J
    UK -.->|sondeos HTTP · TCP| P
    UK -.->|sondeos HTTP · TCP| A
    UK -.->|TCP 5432| B
    UK -.->|sondeos HTTP · TCP| J

    classDef opcional fill:#101017,stroke:#3a3a46,stroke-dasharray: 4 3,color:#c9c4b8;
    class S,JS,JDB,UK opcional;
```

> Los bloques discontinuos son montajes de solo lectura o sondeos; el tráfico de datos (media) nunca pasa
> por la API. Los servicios del subgrafo **Perfiles opcionales** viven bajo `profiles` en
> `docker-compose.yml` y solo se levantan con `--profile <nombre>` (ver 05-docker § 6).

## 2. Componentes

| Contenedor | Imagen | Responsabilidad | Puertos internos |
|---|---|---|---|
| `dark-proxy` | `caddy:2-alpine` | HTTPS automático, cabeceras de seguridad, reparto de rutas | 80, 443 (publicados) |
| `dark-web` | `nginx:1.27-alpine` (build local) | Servir el portal estático | 80 |
| `dark-api` | `node:22-alpine` (build local) | API REST, autenticación, favoritos, historial | 3000 |
| `dark-db` | `postgres:16-alpine` | Catálogo, usuarios, favoritos, historial | 5432 |
| `dark-media` | `jellyfin/jellyfin:12.4` | Reproducción multimedia (perfil `media`) | 8096 |
| `dark-docs` | `squidfunk/mkdocs-material` | Sitio de documentación (perfil `docs`) | 8000 |

## 3. Flujos principales

### Navegación del portal

1. El navegador pide `https://terror.urukais.com/`.
2. Caddy termina TLS y reenvía a `web:80` (nginx sirve `index.html`, CSS y JS).
3. El JavaScript del portal consulta `GET /api/items?limite=200`; Caddy lo reenvía a `api:3000`.
4. Si la API no responde, el portal usa la instantánea `data/catalogo.json` servida por el propio portal.

### Autenticación

1. `POST /api/auth/registro` o `/login` → la API verifica y responde con un JWT firmado (`JWT_SECRET`).
2. El portal guarda el token en `localStorage` y lo envía como `Authorization: Bearer <token>`.
3. Las rutas protegidas (`/api/favoritos`, `/api/historial`, `/api/auth/me`) exigen sesión válida.

### Reproducción multimedia

1. El usuario abre una ficha con `content_url` o entra en `media.urukais.com`.
2. Jellyfin sirve el archivo desde `/media/...` (montaje de solo lectura de `./media`).
3. Jellyfin mantiene su estado (bibliotecas, usuarios, carátulas) en el volumen `jellyfin_config`.

### Documentación

1. `dark-docs` ejecuta `mkdocs serve` sobre el repositorio montado en solo lectura.
2. Caddy publica el servicio en `docs.urukais.com` (bloque descomentado en el `Caddyfile`).
3. Alternativa: GitHub Actions construye y publica MkDocs en GitHub Pages.

## 4. Decisiones de arquitectura (ADR)

| ID | Decisión | Contexto y alternativas | Consecuencias |
|---|---|---|---|
| ADR-001 | **Monorepo + Docker Compose** | Proyecto personal con varios servicios; un único repositorio simplifica despliegue y documentación. Alternativa: microservicios separados. | Despliegue reproducible con un comando; los servicios comparten red interna `red_archivo`. |
| ADR-002 | **PostgreSQL 16 con migraciones SQL** | Búsqueda a texto completo en español (GIN + `websearch_to_tsquery`), trigramas y transacciones. Alternativa: SQLite (insuficiente para búsqueda y concurrencia). | Esquema y seed versionados en `backend/migrations/`; inicialización automática vía `docker-entrypoint-initdb.d`. |
| ADR-003 | **API REST con Node.js + Express** | Suficiente para el alcance; curva de aprendizaje conocida. Alternativa: GraphQL (descartado en v1 por complejidad). | Contrato simple y documentado; migración futura a GraphQL sin romper el portal. |
| ADR-004 | **Portal estático sin framework + instantánea de reserva** | Render ligero, sin build; el portal debe funcionar aunque la API caiga. Alternativa: SPA con framework y SSR. | HTML/CSS/JS servidos por nginx; modo degradado con `catalogo.json`. |
| ADR-005 | **Caddy como proxy inverso** | HTTPS automático (Let's Encrypt) y configuración mínima. Alternativa: Nginx + certbot (más piezas). | TLS renovado sin intervención; `SITE_ADDRESS` configurable para pruebas locales. |
| ADR-006 | **Jellyfin separado del portal** | Reproducir vídeo correctamente es complejo (transcodificación, subtítulos, clientes). Alternativa: reproductor propio con `<video>` (sin transcodificación ni catálogo). | El portal aporta experiencia y curaduría; Jellyfin aporta reproducción robusta. |
| ADR-007 | **Sonido sintetizado en vivo (Web Audio)** | Cero archivos, cero derechos de terceros, sin descargas. Alternativa: pistas MP3 propias o con licencia. | Cuatro ambientes procedurales (dron, viento, órgano, latido) y Modo Noche. |
| ADR-008 | **JWT (HS256) + scrypt** | Sesiones sin servidor y contraseñas robustas sin dependencias nativas. Alternativa: sesiones en base de datos o bcrypt. | Token en `localStorage`, caducidad `JWT_EXPIRES`, roles `lector/archivista/admin`. |

## 5. Red y puertos

| Red | Uso |
|---|---|
| `red_archivo` (bridge) | Comunicación interna entre todos los servicios; no expuesta al exterior |

| Puerto | Servicio | Exposición |
|---|---|---|
| 80 / 443 | `dark-proxy` | Público (HTTP → HTTPS por Caddy) |
| 127.0.0.1:3000 | `dark-api` | Solo localhost (depuración) |
| 127.0.0.1:8096 | `dark-media` | Solo localhost (si el perfil `media` está activo) |

## 6. Datos y persistencia

- Volúmenes Docker: `caddy_data`, `caddy_config`, `pgdata`, `jellyfin_config`, `jellyfin_cache`.
- `./media` y `./docs` se montan desde el sistema de archivos del servidor (solo lectura).
- Los datos del catálogo se regeneran con `node scripts/generar-datos.mjs` (seed SQL + instantánea JSON).

## 7. Evolución prevista

| Fase | Ampliación |
|---|---|
| v1.1 | Panel de administración (`dark-admin`) y subida de documentos |
| v1.2 | Búsqueda con `pg_trgm` + ranking; recomendaciones por etiquetas |
| v1.3 | Transcodificación con FFmpeg y caché HLS para la mediateca |
| v1.4 | Monitorización (healthchecks externos, alertas) y copias cifradas fuera del servidor |

*Este documento forma parte del expediente técnico; las decisiones se revisan en cada versión.*
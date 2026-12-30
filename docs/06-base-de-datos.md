# 06 · Base de datos

**URUKAIS — El Archivo Oscuro** · Versión 1.0 · 30 de diciembre de 2026

## 1. Modelo entidad-relación

```mermaid
erDiagram
    CATEGORIAS ||--o{ ITEMS : contiene
    ITEMS ||--o{ ITEM_TAGS : etiquetada
    TAGS ||--o{ ITEM_TAGS : etiqueta
    USERS ||--o{ FAVORITES : guarda
    ITEMS ||--o{ FAVORITES : guardado
    USERS ||--o{ WATCH_HISTORY : consulta
    ITEMS ||--o{ WATCH_HISTORY : consultado

    CATEGORIAS {
        serial id PK
        text slug UK
        text name
        text description
        text icon
    }
    ITEMS {
        serial id PK
        text slug UK
        text title
        text subtitle
        int category_id FK
        text kind
        int year
        text country
        int duration_minutes
        text synopsis
        text status
        text classification
        text content_url
        bool featured
        tsvector search_tsv
    }
    TAGS {
        serial id PK
        text slug UK
        text name
    }
    USERS {
        serial id PK
        text username UK
        text email UK
        text password_hash
        text role
    }
    FAVORITES {
        int user_id PK,FK
        int item_id PK,FK
    }
    WATCH_HISTORY {
        int user_id PK,FK
        int item_id PK,FK
        int progreso
        timestamptz actualizado_en
    }
```

## 2. Tablas

### `categorias` — secciones del archivo

| Columna | Tipo | Notas |
|---|---|---|
| `id` | serial PK | 1–6 en el seed |
| `slug` | text UNIQUE | `expedientes`, `cinemateca`, `videos`, `biblioteca`, `mitologia`, `camara-sonora` |
| `name` | text | Nombre visible |
| `description` | text | Texto de la sección |
| `icon` | text | Identificador del icono |

### `items` — catálogo de piezas

| Columna | Tipo | Restricciones / notas |
|---|---|---|
| `id` | serial PK | 1–20 en el seed |
| `slug` | text UNIQUE | URL amigable |
| `title` / `subtitle` | text / text | Título y subtítulo |
| `category_id` | integer FK → `categorias` | `ON DELETE RESTRICT` |
| `kind` | text CHECK | `documental`, `pelicula`, `video`, `documento`, `leyenda`, `musica` |
| `year` | integer CHECK | 1888–2100 |
| `country` | text | País de origen |
| `duration_minutes` | integer CHECK | > 0 (minutos o páginas si es documento) |
| `synopsis` | text NOT NULL | Sinopsis |
| `status` | text CHECK | `documentado`, `testimonio`, `leyenda`, `ficcion`, `original` |
| `classification` | text | p. ej. `13+`, `16+`, `18+`, `Todo público` |
| `content_url` | text | Ruta al material en Jellyfin o documento (opcional) |
| `featured` | boolean | Destacada en portada |
| `search_tsv` | tsvector GENERATED | Columna generada con pesos A/B/C para búsqueda |

### `tags` e `item_tags`

- `tags`: `id`, `slug` UNIQUE, `name`.
- `item_tags`: tabla puente `(item_id, tag_id)` con PK compuesta y `ON DELETE CASCADE`.

### `users`

| Columna | Tipo | Notas |
|---|---|---|
| `username` | text UNIQUE CHECK | `^[a-zA-Z0-9_]{3,24}$` |
| `email` | text UNIQUE CHECK | formato básico de correo |
| `password_hash` | text | `scrypt$sal$hash` |
| `role` | text CHECK | `lector` (defecto), `archivista`, `admin` |

### `favorites`

`user_id` + `item_id` (PK compuesta, ambos `ON DELETE CASCADE`) y `created_at`.

### `watch_history`

`user_id` + `item_id` (PK compuesta), `progreso` (0–100), `actualizado_en`.

### `login_lockouts` — bloqueo temporal por cuenta (migración 004)

| Columna | Tipo | Notas |
|---|---|---|
| `clave` | text PK | `u:<id de users>` para cuentas existentes (username y correo comparten clave) · `x:<identificador en minúsculas>` para inexistentes |
| `fallos` | integer NOT NULL DEFAULT 0 | intentos fallidos consecutivos; se reinicia al acertar o al vencer el bloqueo |
| `bloqueado_hasta` | timestamptz NULL | instante hasta el que la cuenta responde `429`; NULL si no está bloqueada |
| `actualizado_en` | timestamptz NOT NULL DEFAULT now() | última escritura (se usa para podar filas antiguas) |

Índice `idx_login_lockouts_bloqueado_hasta` sobre `bloqueado_hasta`. Se usa en
`POST /api/auth/login` (ver `09-seguridad.md` § 10).

## 3. Índices y búsqueda

| Índice | Tipo | Uso |
|---|---|---|
| `items_category_idx` | btree | Listados por sección |
| `items_kind_idx` / `items_status_idx` / `items_year_idx` | btree | Filtros |
| `items_search_idx` | GIN sobre `search_tsv` | Búsqueda a texto completo en español |
| `items_title_trgm` | GIN (`pg_trgm`) sobre `title` | Similitud de trigramas y `ILIKE` acelerado (001) |
| `items_subtitle_trgm_idx` | GIN (`pg_trgm`) sobre `subtitle` | Similitud sobre el subtítulo (003) |
| `items_synopsis_trgm_idx` | GIN (`pg_trgm`) sobre `synopsis` | Similitud sobre la sinopsis (003) |
| `item_tags_tag_idx` | btree | Piezas por etiqueta |
| `watch_history_user_idx` | btree | Historial por usuario y fecha |

La búsqueda combina `websearch_to_tsquery('spanish', …)` con `ILIKE` para tolerar términos incompletos.
La extensión `pg_trgm` se crea en el propio script de esquema (001) y la migración **003** añade los índices
de trigramas de subtítulo y sinopsis, la función `similitud_trgm(patron, texto)` y la vista
`v_items_similitud`, que calcula `similarity(título, app.termino)` (0–1) para ordenar por relevancia.
El término activo se fija por transacción con `set_config('app.termino', $1, true)`; el umbral mínimo
es la variable `TRGM_UMBRAL` de la API (por defecto `0.3`).

## 4. Integridad

- Claves foráneas con `RESTRICT` (categorías) o `CASCADE` (etiquetas, favoritos, historial).
- Restricciones `CHECK` en tipos, estados, años, duraciones, progreso y formato de usuario/correo.
- Unicidad en `slug`, `username`, `email` y en las tablas puente.

## 5. Migraciones e inicialización

- `backend/migrations/001_esquema.sql` — extensión, tablas, índices y comentarios.
- `backend/migrations/002_datos.sql` — **generado** por `scripts/generar-datos.mjs` (categorías, 20 piezas,
  46 etiquetas, relaciones y usuario `admin`).
- `backend/migrations/003_busqueda_trgm.sql` — **idempotente**: índices GIN de trigramas (subtítulo y
  sinopsis), función `similitud_trgm()` y vista `v_items_similitud` para la búsqueda con erratas.
- `backend/migrations/004_bloqueo_cuentas.sql` — **idempotente**: tabla `login_lockouts` e índice para
  el bloqueo temporal por cuenta (`AUTH_MAX_FALLOS`, `AUTH_BLOQUEO_MIN`).

Las cuatro se montan en `/docker-entrypoint-initdb.d/` y se ejecutan en el primer arranque de `dark-db`.
`make migrar` recrea el contenedor `db` para montar las migraciones nuevas, las aplica y reinicia la API
(que cachea si la tabla `login_lockouts` existe: sin reinicio, el bloqueo seguiría desactivado).
**Importante**: `/docker-entrypoint-initdb.d` solo se ejecuta cuando el volumen `pgdata` se crea. En una
instalación ya existente hay que aplicar a mano las migraciones idempotentes (003 y 004; se pueden
repetir):

```bash
make migrar        # psql -f 003 y 004 dentro de dark-db
# equivalente manual:
docker compose exec -T db sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -v ON_ERROR_STOP=1 -f /docker-entrypoint-initdb.d/003_busqueda_trgm.sql'
docker compose exec -T db sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -v ON_ERROR_STOP=1 -f /docker-entrypoint-initdb.d/004_bloqueo_cuentas.sql'
```

### Regenerar datos

```bash
node scripts/generar-datos.mjs
```

El script vuelve a escribir `002_datos.sql` y la instantánea `frontend/public/data/catalogo.json` a partir de
una única fuente de verdad. Si la base ya está inicializada, aplícalo con:

```bash
docker compose down -v && docker compose up -d      # reinicia la base de datos
# o bien, sin borrar:
docker compose exec -T db psql -U archivo -d archivo_oscuro < backend/migrations/002_datos.sql
```

> El seed usa `ON CONFLICT DO NOTHING` y ajusta las secuencias (`setval`), por lo que es seguro
> reejecutarlo sobre un esquema vacío o ya sembrado.

## 6. Copias de seguridad

```bash
./scripts/backup.sh                  # pg_dump + configuración → ./backups
./scripts/backup.sh --con-media      # incluye la mediateca (pesada)
```

Restauración:

```bash
docker compose exec -T db psql -U archivo -d archivo_oscuro < backups/db-AAAAMMDD-HHMMSS.sql
```

## 7. Escalado previsto

- Índice GIN adicional por etiquetas frecuentes y materialized views para estadísticas si crece el catálogo.
- Particionado por año solo si el historial crece de forma significativa.
- Réplica de solo lectura o `pgbouncer` si el proyecto se abre a tráfico público considerable.
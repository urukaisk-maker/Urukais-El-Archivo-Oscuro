-- ============================================================================
-- URUKAIS — EL ARCHIVO OSCURO · 001_esquema.sql
-- Esquema de la base de datos del archivo (PostgreSQL 16+).
-- Se ejecuta automáticamente en el primer arranque de dark-db
-- (docker-entrypoint-initdb.d).
-- ============================================================================

SET client_encoding = 'UTF8';

-- ----------------------------------------------------------------------------
-- Extensiones
-- ----------------------------------------------------------------------------

CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- ----------------------------------------------------------------------------
-- Categorías del archivo
-- ----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS categorias (
  id          SERIAL PRIMARY KEY,
  slug        TEXT NOT NULL UNIQUE,
  name        TEXT NOT NULL,
  description TEXT,
  icon        TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

COMMENT ON TABLE  categorias IS 'Secciones del archivo: expedientes, cinemateca, vídeos, biblioteca, mitología, cámara sonora.';
COMMENT ON COLUMN categorias.slug IS 'Identificador estable usado en URLs y consultas (minúsculas, sin acentos).';

-- ----------------------------------------------------------------------------
-- Piezas del archivo (películas, documentales, vídeos, documentos, leyendas, música)
-- ----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS items (
  id               SERIAL PRIMARY KEY,
  slug             TEXT NOT NULL UNIQUE,
  title            TEXT NOT NULL,
  subtitle         TEXT,
  category_id      INTEGER NOT NULL REFERENCES categorias (id) ON DELETE RESTRICT,
  kind             TEXT NOT NULL CHECK (kind IN ('documental', 'pelicula', 'video', 'documento', 'leyenda', 'musica')),
  year             INTEGER CHECK (year BETWEEN 1888 AND 2100),
  country          TEXT,
  duration_minutes INTEGER CHECK (duration_minutes > 0),
  synopsis         TEXT NOT NULL,
  status           TEXT NOT NULL DEFAULT 'documentado'
                   CHECK (status IN ('documentado', 'testimonio', 'leyenda', 'ficcion', 'original')),
  classification   TEXT,
  content_url      TEXT,
  featured         BOOLEAN NOT NULL DEFAULT FALSE,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  search_tsv       TSVECTOR GENERATED ALWAYS AS (
    setweight(to_tsvector('spanish', coalesce(title, '')), 'A') ||
    setweight(to_tsvector('spanish', coalesce(subtitle, '')), 'B') ||
    setweight(to_tsvector('spanish', coalesce(synopsis, '')), 'C')
  ) STORED
);

COMMENT ON TABLE  items IS 'Catálogo de piezas del archivo.';
COMMENT ON COLUMN items.status IS 'Nivel de evidencia: documentado, testimonio, leyenda, ficcion u original.';
COMMENT ON COLUMN items.content_url IS 'Ruta al material audiovisual en Jellyfin o documento descargable (opcional).';
COMMENT ON COLUMN items.featured IS 'Piezas destacadas en la portada del portal.';

CREATE INDEX IF NOT EXISTS items_category_idx  ON items (category_id);
CREATE INDEX IF NOT EXISTS items_kind_idx      ON items (kind);
CREATE INDEX IF NOT EXISTS items_status_idx    ON items (status);
CREATE INDEX IF NOT EXISTS items_year_idx      ON items (year);
CREATE INDEX IF NOT EXISTS items_search_idx    ON items USING gin (search_tsv);
CREATE INDEX IF NOT EXISTS items_title_trgm    ON items USING gin (title gin_trgm_ops);

-- ----------------------------------------------------------------------------
-- Etiquetas
-- ----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS tags (
  id    SERIAL PRIMARY KEY,
  slug  TEXT NOT NULL UNIQUE,
  name  TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS item_tags (
  item_id INTEGER NOT NULL REFERENCES items (id) ON DELETE CASCADE,
  tag_id  INTEGER NOT NULL REFERENCES tags (id) ON DELETE CASCADE,
  PRIMARY KEY (item_id, tag_id)
);

CREATE INDEX IF NOT EXISTS item_tags_tag_idx ON item_tags (tag_id);

-- ----------------------------------------------------------------------------
-- Usuarios
-- ----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS users (
  id            SERIAL PRIMARY KEY,
  username      TEXT NOT NULL UNIQUE CHECK (username ~ '^[a-zA-Z0-9_]{3,24}$'),
  email         TEXT NOT NULL UNIQUE CHECK (email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  password_hash TEXT NOT NULL,
  role          TEXT NOT NULL DEFAULT 'lector' CHECK (role IN ('lector', 'archivista', 'admin')),
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

COMMENT ON TABLE  users IS 'Usuarios del archivo. password_hash usa scrypt (formato scrypt$sal$hash).';
COMMENT ON COLUMN users.role IS 'lector: consulta; archivista: gestiona catálogo; admin: administración del sistema.';

-- ----------------------------------------------------------------------------
-- Favoritos e historial
-- ----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS favorites (
  user_id    INTEGER NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  item_id    INTEGER NOT NULL REFERENCES items (id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, item_id)
);

CREATE TABLE IF NOT EXISTS watch_history (
  user_id       INTEGER NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  item_id       INTEGER NOT NULL REFERENCES items (id) ON DELETE CASCADE,
  progreso      INTEGER NOT NULL DEFAULT 0 CHECK (progreso BETWEEN 0 AND 100),
  actualizado_en TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, item_id)
);

COMMENT ON COLUMN watch_history.progreso IS 'Porcentaje de reproducción o lectura (0-100).';

CREATE INDEX IF NOT EXISTS watch_history_user_idx ON watch_history (user_id, actualizado_en DESC);
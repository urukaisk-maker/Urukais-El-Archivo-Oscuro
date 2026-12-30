-- ============================================================================
-- URUKAIS — EL ARCHIVO OSCURO · Migración 003
-- Búsqueda con tolerancia a erratas tipográficas (pg_trgm)
--
-- QUÉ HACE:
--   1. Activa la extensión de trigramas de PostgreSQL (pg_trgm).
--   2. Crea índices GIN de trigramas sobre las columnas de texto de `items`
--      (title, subtitle, synopsis) para que la similitud sea rápida.
--   3. Añade la función `similitud_trgm(patron, texto)` y la vista
--      `v_items_similitud`, que calcula la similitud de trigramas (0..1) entre
--      el término activo (GUC `app.termino`) y el título de cada pieza, para
--      poder ordenar los resultados por relevancia.
--
-- POR QUÉ:
--   La búsqueda a texto completo (`websearch_to_tsquery('spanish', …)`) y el
--   `ILIKE` no encuentran «Nosferatu» si alguien escribe «Nosferta» o
--   «Nofseratu». Los trigramas recuperan esos resultados y puntúan su
--   similitud para ordenarlos por debajo de las coincidencias exactas.
--
-- IDEMPOTENCIA:
--   Todo el script usa `IF NOT EXISTS` / `CREATE OR REPLACE`: se puede
--   ejecutar varias veces (o sobre una base de datos ya creada) sin romper
--   nada. El índice `items_title_trgm` ya lo creaba 001_esquema.sql; aquí se
--   repite con IF NOT EXISTS para que este archivo sea autosuficiente.
--
-- CÓMO SE APLICA:
--   · Instalaciones nuevas: /docker-entrypoint-initdb.d lo ejecuta al crear el
--     volumen de PostgreSQL.
--   · Instalaciones existentes (volumen ya creado): `make migrar`
--     (equivale a ejecutar este archivo con psql dentro de dark-db).
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- Índices GIN de trigramas sobre las columnas de búsqueda de las piezas
CREATE INDEX IF NOT EXISTS items_title_trgm        ON items USING gin (title gin_trgm_ops);
CREATE INDEX IF NOT EXISTS items_subtitle_trgm_idx ON items USING gin (subtitle gin_trgm_ops);
CREATE INDEX IF NOT EXISTS items_synopsis_trgm_idx ON items USING gin (synopsis gin_trgm_ops);

-- Similitud de trigramas (0..1) entre un patrón y un texto; tolera NULL
CREATE OR REPLACE FUNCTION similitud_trgm(patron text, texto text) RETURNS real
LANGUAGE sql
IMMUTABLE
PARALLEL SAFE
AS $$
  SELECT similarity(coalesce(texto, ''), coalesce(patron, ''))::real;
$$;

COMMENT ON FUNCTION similitud_trgm(text, text) IS
  'Similitud de trigramas (0..1) entre un término buscado y un texto; base del orden por relevancia.';

-- Vista que calcula la similitud entre el término activo y el título de cada pieza.
-- La API fija el término por transacción con: SELECT set_config('app.termino', $1, true);
CREATE OR REPLACE VIEW v_items_similitud AS
SELECT
  i.id,
  i.slug,
  i.title,
  similitud_trgm(current_setting('app.termino', true), i.title) AS similitud
FROM items i;

COMMENT ON VIEW v_items_similitud IS
  'Similitud de trigramas (0..1) entre app.termino y el título de cada pieza, para ordenar la búsqueda con erratas.';
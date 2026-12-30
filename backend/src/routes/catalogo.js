/**
 * URUKAIS — EL ARCHIVO OSCURO · Catálogo
 * Categorías, listado filtrable de piezas, ficha y búsqueda.
 */
import { Router } from 'express';
import { consultar } from '../db.js';

const router = Router();

const TIPOS = new Set(['documental', 'pelicula', 'video', 'documento', 'leyenda', 'musica']);
const ESTADOS = new Set(['documentado', 'testimonio', 'leyenda', 'ficcion', 'original']);

/** Construye WHERE + parámetros a partir de los filtros de la URL. */
function construirFiltros(query) {
  const condiciones = [];
  const params = [];
  let n = 1;

  if (query.categoria) {
    condiciones.push(`c.slug = $${n++}`);
    params.push(String(query.categoria).toLowerCase());
  }
  if (query.kind && TIPOS.has(query.kind)) {
    condiciones.push(`i.kind = $${n++}`);
    params.push(query.kind);
  }
  if (query.status && ESTADOS.has(query.status)) {
    condiciones.push(`i.status = $${n++}`);
    params.push(query.status);
  }
  if (query.anio) {
    const anio = Number(query.anio);
    if (Number.isInteger(anio)) {
      condiciones.push(`i.year = $${n++}`);
      params.push(anio);
    }
  }
  if (query.pais) {
    condiciones.push(`i.country ILIKE $${n++}`);
    params.push(`%${String(query.pais).trim()}%`);
  }
  if (query.tag) {
    condiciones.push(
      `EXISTS (SELECT 1 FROM item_tags it JOIN tags t ON t.id = it.tag_id
               WHERE it.item_id = i.id AND t.slug = $${n++})`,
    );
    params.push(String(query.tag).toLowerCase());
  }
  if (query.destacadas === 'true' || query.destacadas === '1') {
    condiciones.push('i.featured = TRUE');
  }
  if (query.q) {
    const termino = String(query.q).trim();
    if (termino) {
      // Búsqueda a texto completo (español) + coincidencia parcial por LIKE
      condiciones.push(
        `(i.search_tsv @@ websearch_to_tsquery('spanish', $${n})
          OR i.title ILIKE $${n + 1}
          OR i.subtitle ILIKE $${n + 1}
          OR i.synopsis ILIKE $${n + 1})`,
      );
      params.push(termino, `%${termino}%`);
      n += 2;
    }
  }

  return {
    sql: condiciones.length ? `WHERE ${condiciones.join(' AND ')}` : '',
    params,
  };
}

/** Convierte una fila SQL en la representación pública de una pieza. */
function mapearPieza(fila, etiquetas = []) {
  return {
    id: fila.id,
    slug: fila.slug,
    title: fila.title,
    subtitle: fila.subtitle,
    kind: fila.kind,
    year: fila.year,
    country: fila.country,
    duration_minutes: fila.duration_minutes,
    synopsis: fila.synopsis,
    status: fila.status,
    classification: fila.classification,
    content_url: fila.content_url,
    featured: fila.featured,
    category: { slug: fila.categoria_slug, name: fila.categoria_name },
    tags: etiquetas,
    created_at: fila.created_at,
  };
}

/** Carga las etiquetas de un conjunto de piezas en una sola consulta. */
async function cargarEtiquetas(ids) {
  if (!ids.length) return new Map();
  const { rows } = await consultar(
    `SELECT it.item_id, t.slug, t.name
     FROM item_tags it JOIN tags t ON t.id = it.tag_id
     WHERE it.item_id = ANY($1::int[])
     ORDER BY t.name`,
    [ids],
  );
  const mapa = new Map();
  for (const fila of rows) {
    if (!mapa.has(fila.item_id)) mapa.set(fila.item_id, []);
    mapa.get(fila.item_id).push({ slug: fila.slug, name: fila.name });
  }
  return mapa;
}

/* ------------------------------------------------------------------ */
/* GET /api/categorias                                                 */
/* ------------------------------------------------------------------ */
router.get('/categorias', async (_req, res, next) => {
  try {
    const { rows } = await consultar(`
      SELECT c.id, c.slug, c.name, c.description, c.icon,
             (SELECT COUNT(*) FROM items i WHERE i.category_id = c.id)::int AS piezas
      FROM categorias c
      ORDER BY c.id`);
    res.json({ total: rows.length, categorias: rows });
  } catch (error) {
    next(error);
  }
});

/* ------------------------------------------------------------------ */
/* GET /api/items?…   y   GET /api/busqueda?q=…                         */
/* ------------------------------------------------------------------ */
async function listarPiezas(req, res, next) {
  try {
    const { sql: filtro, params } = construirFiltros(req.query);
    const limite = Math.min(Math.max(Number(req.query.limite) || 60, 1), 200);
    const offset = Math.max(Number(req.query.offset) || 0, 0);

    const { rows: conteo } = await consultar(
      `SELECT COUNT(*)::int AS total FROM items i JOIN categorias c ON c.id = i.category_id ${filtro}`,
      params,
    );

    const { rows } = await consultar(
      `SELECT i.*, c.slug AS categoria_slug, c.name AS categoria_name
       FROM items i JOIN categorias c ON c.id = i.category_id
       ${filtro}
       ORDER BY i.featured DESC, i.year DESC NULLS LAST, i.id ASC
       LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
      [...params, limite, offset],
    );

    const etiquetas = await cargarEtiquetas(rows.map((f) => f.id));
    const items = rows.map((fila) => mapearPieza(fila, etiquetas.get(fila.id) || []));

    res.json({ total: conteo[0].total, limite, offset, items });
  } catch (error) {
    next(error);
  }
}

router.get('/items', listarPiezas);
router.get('/busqueda', listarPiezas);

/* ------------------------------------------------------------------ */
/* GET /api/items/:slug                                                */
/* ------------------------------------------------------------------ */
router.get('/items/:slug', async (req, res, next) => {
  try {
    const { rows } = await consultar(
      `SELECT i.*, c.slug AS categoria_slug, c.name AS categoria_name
       FROM items i JOIN categorias c ON c.id = i.category_id
       WHERE i.slug = $1`,
      [req.params.slug],
    );
    if (!rows.length) {
      return res.status(404).json({ error: 'no_encontrado', mensaje: 'Pieza no encontrada en el archivo.' });
    }
    const etiquetas = await cargarEtiquetas([rows[0].id]);
    return res.json({ item: mapearPieza(rows[0], etiquetas.get(rows[0].id) || []) });
  } catch (error) {
    return next(error);
  }
});

/* ------------------------------------------------------------------ */
/* GET /api/etiquetas                                                  */
/* ------------------------------------------------------------------ */
router.get('/etiquetas', async (_req, res, next) => {
  try {
    const { rows } = await consultar(`
      SELECT t.id, t.slug, t.name, COUNT(it.item_id)::int AS piezas
      FROM tags t
      LEFT JOIN item_tags it ON it.tag_id = t.id
      GROUP BY t.id, t.slug, t.name
      ORDER BY t.name`);
    res.json({ total: rows.length, etiquetas: rows });
  } catch (error) {
    next(error);
  }
});

export default router;
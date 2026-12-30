/**
 * URUKAIS — EL ARCHIVO OSCURO · Área personal
 * Favoritos e historial de consulta (requieren sesión).
 */
import { Router } from 'express';
import { consultar } from '../db.js';
import { exigirSesion } from '../auth.js';

const router = Router();
router.use(exigirSesion);

/* ------------------------------------------------------------------ */
/* GET /api/favoritos                                                  */
/* ------------------------------------------------------------------ */
router.get('/favoritos', async (req, res, next) => {
  try {
    const { rows } = await consultar(
      `SELECT i.id, i.slug, i.title, i.subtitle, i.kind, i.year, i.status, i.featured,
              c.slug AS categoria_slug, c.name AS categoria_name, f.created_at
       FROM favorites f
       JOIN items i ON i.id = f.item_id
       JOIN categorias c ON c.id = i.category_id
       WHERE f.user_id = $1
       ORDER BY f.created_at DESC`,
      [req.usuario.id],
    );
    res.json({
      total: rows.length,
      items: rows.map((f) => ({
        id: f.id,
        slug: f.slug,
        title: f.title,
        subtitle: f.subtitle,
        kind: f.kind,
        year: f.year,
        status: f.status,
        featured: f.featured,
        category: { slug: f.categoria_slug, name: f.categoria_name },
        guardado_en: f.created_at,
      })),
    });
  } catch (error) {
    next(error);
  }
});

/* ------------------------------------------------------------------ */
/* POST /api/favoritos/:itemId                                         */
/* ------------------------------------------------------------------ */
router.post('/favoritos/:itemId', async (req, res, next) => {
  try {
    const itemId = Number(req.params.itemId);
    if (!Number.isInteger(itemId)) return res.status(400).json({ error: 'id_invalido' });

    const { rows } = await consultar(
      `INSERT INTO favorites (user_id, item_id) VALUES ($1, $2)
       ON CONFLICT (user_id, item_id) DO NOTHING
       RETURNING item_id`,
      [req.usuario.id, itemId],
    );

    if (!rows.length) {
      // Podría ser un duplicado o un id inexistente: comprobamos la pieza
      const existe = await consultar('SELECT 1 FROM items WHERE id = $1', [itemId]);
      if (!existe.rows.length) {
        return res.status(404).json({ error: 'no_encontrado', mensaje: 'Pieza no encontrada.' });
      }
      return res.status(200).json({ ok: true, mensaje: 'La pieza ya estaba en favoritos.' });
    }

    return res.status(201).json({ ok: true, item_id: itemId });
  } catch (error) {
    return next(error);
  }
});

/* ------------------------------------------------------------------ */
/* DELETE /api/favoritos/:itemId                                       */
/* ------------------------------------------------------------------ */
router.delete('/favoritos/:itemId', async (req, res, next) => {
  try {
    const itemId = Number(req.params.itemId);
    if (!Number.isInteger(itemId)) return res.status(400).json({ error: 'id_invalido' });
    await consultar('DELETE FROM favorites WHERE user_id = $1 AND item_id = $2', [req.usuario.id, itemId]);
    return res.status(204).end();
  } catch (error) {
    return next(error);
  }
});

/* ------------------------------------------------------------------ */
/* GET /api/historial                                                  */
/* ------------------------------------------------------------------ */
router.get('/historial', async (req, res, next) => {
  try {
    const { rows } = await consultar(
      `SELECT i.id, i.slug, i.title, i.kind, i.year, h.progreso, h.actualizado_en
       FROM watch_history h
       JOIN items i ON i.id = h.item_id
       WHERE h.user_id = $1
       ORDER BY h.actualizado_en DESC
       LIMIT 50`,
      [req.usuario.id],
    );
    res.json({ total: rows.length, items: rows });
  } catch (error) {
    next(error);
  }
});

/* ------------------------------------------------------------------ */
/* POST /api/historial/:itemId  { progreso: 0-100 }                    */
/* ------------------------------------------------------------------ */
router.post('/historial/:itemId', async (req, res, next) => {
  try {
    const itemId = Number(req.params.itemId);
    if (!Number.isInteger(itemId)) return res.status(400).json({ error: 'id_invalido' });

    const progreso = Math.min(Math.max(Number(req.body?.progreso) || 0, 0), 100);

    const { rows } = await consultar(
      `INSERT INTO watch_history (user_id, item_id, progreso, actualizado_en)
       VALUES ($1, $2, $3, now())
       ON CONFLICT (user_id, item_id) DO UPDATE SET progreso = EXCLUDED.progreso, actualizado_en = now()
       RETURNING item_id, progreso, actualizado_en`,
      [req.usuario.id, itemId, progreso],
    );
    return res.json({ ok: true, ...rows[0] });
  } catch (error) {
    if (error.code === '23503') return res.status(404).json({ error: 'no_encontrado', mensaje: 'Pieza no encontrada.' });
    return next(error);
  }
});

export default router;
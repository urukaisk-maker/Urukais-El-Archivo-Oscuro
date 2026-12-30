/**
 * URUKAIS — EL ARCHIVO OSCURO · Estadísticas públicas del archivo
 */
import { Router } from 'express';
import { consultar } from '../db.js';

const router = Router();

router.get('/estadisticas', async (_req, res, next) => {
  try {
    const [totales, porCategoria, porEstado, porTipo] = await Promise.all([
      consultar(`
        SELECT
          (SELECT COUNT(*)::int FROM items) AS piezas,
          (SELECT COUNT(*)::int FROM categorias) AS categorias,
          (SELECT COUNT(*)::int FROM tags) AS etiquetas,
          (SELECT COUNT(*)::int FROM users) AS usuarios`),
      consultar(`
        SELECT c.slug, c.name, COUNT(i.id)::int AS piezas
        FROM categorias c LEFT JOIN items i ON i.category_id = c.id
        GROUP BY c.slug, c.name ORDER BY c.id`),
      consultar('SELECT status, COUNT(*)::int AS piezas FROM items GROUP BY status ORDER BY piezas DESC'),
      consultar('SELECT kind, COUNT(*)::int AS piezas FROM items GROUP BY kind ORDER BY piezas DESC'),
    ]);

    res.json({
      ...totales.rows[0],
      por_categoria: porCategoria.rows,
      por_estado: porEstado.rows,
      por_tipo: porTipo.rows,
    });
  } catch (error) {
    next(error);
  }
});

export default router;
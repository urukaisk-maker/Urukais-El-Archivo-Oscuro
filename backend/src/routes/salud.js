/**
 * URUKAIS — EL ARCHIVO OSCURO · Comprobación de salud (healthcheck)
 */
import { Router } from 'express';
import { consultar } from '../db.js';

const router = Router();

router.get('/salud', async (_req, res) => {
  const hora = new Date().toISOString();
  try {
    await consultar('SELECT 1');
    return res.json({
      estado: 'ok',
      servicio: 'archivo-oscuro-api',
      version: '1.0.0',
      base_de_datos: 'conectada',
      hora,
    });
  } catch {
    return res.status(503).json({
      estado: 'degradado',
      servicio: 'archivo-oscuro-api',
      base_de_datos: 'sin conexión',
      hora,
    });
  }
});

export default router;
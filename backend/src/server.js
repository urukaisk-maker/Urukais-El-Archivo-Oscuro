/**
 * URUKAIS — EL ARCHIVO OSCURO · Servidor de la API (REST / JSON)
 *
 * Escucha en 0.0.0.0:${PORT} y sirve exclusivamente bajo /api.
 * El acceso público lo proporciona el proxy inverso (Caddy) sobre HTTPS.
 */
import express from 'express';
import helmet from 'helmet';
import cors from 'cors';

import pool from './db.js';
import routerSalud from './routes/salud.js';
import routerCatalogo from './routes/catalogo.js';
import routerAuth from './routes/auth.js';
import routerUsuario from './routes/usuario.js';
import routerEstadisticas from './routes/estadisticas.js';
import { limitadorTasa } from './rate-limit.js';
import { registrarPeticion, textoMetricas } from './metricas.js';

const app = express();
const PUERTO = Number(process.env.PORT || 3000);

app.disable('x-powered-by');

/* ------------------------------------------------------------------ */
/* Middlewares globales                                                */
/* ------------------------------------------------------------------ */
app.use(helmet());

// CORS: se define en CORS_ORIGIN como lista separada por comas.
// Vacío → se permite cualquier origen (no se usan cookies; el token viaja en Authorization).
const origenes = (process.env.CORS_ORIGIN || '')
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);

app.use(
  cors({
    origin: origenes.length ? origenes : true,
    methods: ['GET', 'POST', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  }),
);

app.use(express.json({ limit: '100kb' }));

// Registro de peticiones (método, ruta, estado, duración)
app.use((req, res, next) => {
  const inicio = Date.now();
  res.on('finish', () => {
    console.log(`${req.method} ${req.originalUrl} → ${res.statusCode} (${Date.now() - inicio} ms)`);
    // Métricas para Prometheus: se excluye /metrics para no contar su propio raspado.
    const ruta = req.originalUrl.split('?')[0];
    if (ruta !== '/metrics') registrarPeticion(req.method, ruta, res.statusCode);
  });
  next();
});

/* ------------------------------------------------------------------ */
/* Límite de tasa por IP (ventana deslizante de 60 s)                  */
/* Se aplica antes de las rutas y de la autenticación. Las peticiones  */
/* internas de la pila (sin X-Forwarded-For) no se limitan.            */
/* ------------------------------------------------------------------ */
app.use('/api', limitadorTasa);

/* ------------------------------------------------------------------ */
/* Rutas                                                               */
/* ------------------------------------------------------------------ */
app.get('/api', (_req, res) => {
  res.json({
    nombre: 'URUKAIS — El Archivo Oscuro · API',
    version: '1.0.0',
    documentacion: '/api',
    endpoints: [
      'GET  /api/salud',
      'GET  /api/categorias',
      'GET  /api/items?categoria=&kind=&status=&anio=&pais=&tag=&q=&destacadas=true&limite=&offset=',
      'GET  /api/items/:slug',
      'GET  /api/busqueda?q=',
      'GET  /api/etiquetas',
      'GET  /api/estadisticas',
      'POST /api/auth/registro',
      'POST /api/auth/login',
      'GET  /api/auth/me',
      'GET  /api/favoritos',
      'POST /api/favoritos/:itemId',
      'DELETE /api/favoritos/:itemId',
      'GET  /api/historial',
      'GET  /metrics (métricas Prometheus, solo red interna)',
      'POST /api/historial/:itemId',
    ],
  });
});

app.use('/api', routerSalud);
app.use('/api', routerCatalogo);
app.use('/api/auth', routerAuth);
app.use('/api', routerUsuario);
app.use('/api', routerEstadisticas);

/* ------------------------------------------------------------------ */
/* Métricas para Prometheus (fuera de /api: Caddy no las publica)      */
/* ------------------------------------------------------------------ */
app.get('/metrics', (_req, res) => {
  res.set('Content-Type', 'text/plain; version=0.0.4; charset=utf-8');
  res.send(textoMetricas());
});

/* ------------------------------------------------------------------ */
/* 404 y errores                                                       */
/* ------------------------------------------------------------------ */
app.use('/api', (_req, res) => {
  res.status(404).json({ error: 'ruta_no_encontrada', mensaje: 'La ruta solicitada no existe en la API.' });
});

// eslint-disable-next-line no-unused-vars
app.use((error, _req, res, _next) => {
  const estado = error.status || error.statusCode || 500;
  if (estado >= 500) console.error('[api] error no controlado:', error);
  res.status(estado).json({
    error: estado === 500 ? 'error_interno' : 'peticion_invalida',
    mensaje: estado === 500 ? 'Se ha producido un error interno.' : 'Petición no válida.',
  });
});

/* ------------------------------------------------------------------ */
/* Arranque y apagado ordenado                                         */
/* ------------------------------------------------------------------ */
const servidor = app.listen(PUERTO, '0.0.0.0', () => {
  console.log(`🦇 Archivo Oscuro · API escuchando en http://0.0.0.0:${PUERTO}`);
  if (!process.env.JWT_SECRET) {
    console.warn('⚠️  JWT_SECRET no está definido: el registro y el inicio de sesión fallarán.');
  }
});

function apagar(senal) {
  console.log(`\n[api] ${senal} recibido: cerrando servidor…`);
  servidor.close(async () => {
    try {
      await pool.end();
    } catch {
      /* nada que hacer */
    }
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 5000).unref();
}

process.on('SIGINT', () => apagar('SIGINT'));
process.on('SIGTERM', () => apagar('SIGTERM'));
/**
 * URUKAIS — EL ARCHIVO OSCURO · Conexión a PostgreSQL
 * Pool único compartido por toda la API.
 *
 * Variables de entorno (estándar de libpq, más cómodo dentro de Docker):
 *   PGHOST, PGPORT, PGUSER, PGPASSWORD, PGDATABASE
 */
import pg from 'pg';

const { Pool } = pg;

const pool = new Pool({
  host: process.env.PGHOST || 'localhost',
  port: Number(process.env.PGPORT || 5432),
  user: process.env.PGUSER || 'archivo',
  password: process.env.PGPASSWORD || '',
  database: process.env.PGDATABASE || 'archivo_oscuro',
  max: Number(process.env.PGPOOL_MAX || 10),
  idleTimeoutMillis: 30_000,
  connectionTimeoutMillis: 5_000,
});

pool.on('error', (error) => {
  console.error('[db] error inesperado del pool:', error.message);
});

/** Consulta de conveniencia. */
export function consultar(texto, params = []) {
  return pool.query(texto, params);
}

export default pool;
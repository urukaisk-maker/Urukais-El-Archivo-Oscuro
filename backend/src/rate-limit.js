/**
 * URUKAIS — EL ARCHIVO OSCURO · Límite de tasa por IP
 *
 * Protege los endpoints públicos de la API con una ventana deslizante de 60 s:
 *   · lectura    → GET del catálogo, categorías, etiquetas, estadísticas, /auth/me
 *   · auth       → POST /auth/login y /auth/registro (fuerza bruta)
 *   · escritura  → POST/DELETE de favoritos e historial (requieren sesión)
 *
 * Reglas de la casa:
 *   - Se aplica ANTES de la autenticación: un atacante no puede gastar la base
 *     de datos probando credenciales.
 *   - Solo se limita lo que llega a través del proxy: Caddy añade `X-Forwarded-For`
 *     con la IP real del cliente. Si la petición no trae esa cabecera, viene de
 *     otro contenedor de la pila (healthchecks, portal, herramientas internas) y
 *     se deja pasar sin límite.
 *   - Al superar el límite responde 429 con `Retry-After` y las cabeceras
 *     `RateLimit-Limit`, `RateLimit-Remaining` y `RateLimit-Reset`.
 *   - Los límites se ajustan con RATE_LIMIT_LECTURA, RATE_LIMIT_AUTH y
 *     RATE_LIMIT_ESCRITURA (peticiones por minuto).
 */

const VENTANA_MS = 60_000;
const MAX_CLAVES = 5000; // tope de memoria del mapa IP+cubo

function numeroPositivo(valor, porDefecto) {
  const n = Number(valor);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : porDefecto;
}

export const LIMITES = {
  lectura: numeroPositivo(process.env.RATE_LIMIT_LECTURA, 60),
  auth: numeroPositivo(process.env.RATE_LIMIT_AUTH, 10),
  escritura: numeroPositivo(process.env.RATE_LIMIT_ESCRITURA, 30),
};

/** Elige el cubo de límite según la ruta y el método (sin tocar la autenticación). */
export function cuboDe(ruta, metodo) {
  const r = String(ruta || '').toLowerCase();
  const m = String(metodo || '').toUpperCase();
  if (r.startsWith('/auth/login') || r.startsWith('/auth/registro')) return 'auth';
  if (m === 'POST' || m === 'PUT' || m === 'PATCH' || m === 'DELETE') return 'escritura';
  return 'lectura';
}

/** IP real del cliente según X-Forwarded-For; null si la petición es interna. */
export function ipCliente(req) {
  const xff = req.headers?.['x-forwarded-for'];
  if (typeof xff === 'string' && xff.trim()) return xff.split(',')[0].trim();
  return null;
}

const registros = new Map(); // `${cubo}:${ip}` → marcas de tiempo (ms)

function podar(ahora) {
  for (const [clave, marcas] of registros) {
    if (!marcas.some((t) => ahora - t < VENTANA_MS)) registros.delete(clave);
  }
}

// Limpieza periódica para que el mapa no crezca sin control (no impide apagar el proceso)
const limpiador = setInterval(() => podar(Date.now()), VENTANA_MS);
if (typeof limpiador.unref === 'function') limpiador.unref();

export function limitadorTasa(req, res, next) {
  const ip = ipCliente(req);
  if (!ip) return next(); // petición interna de la pila: sin límite

  const cubo = cuboDe(req.path, req.method);
  const limite = LIMITES[cubo] ?? LIMITES.lectura;
  const ahora = Date.now();
  const clave = `${cubo}:${ip}`;
  const usados = (registros.get(clave) || []).filter((t) => ahora - t < VENTANA_MS);

  if (usados.length >= limite) {
    const esperaMs = Math.max(1, usados[0] + VENTANA_MS - ahora);
    const esperaS = Math.ceil(esperaMs / 1000);
    res.set('Retry-After', String(esperaS));
    res.set('RateLimit-Limit', String(limite));
    res.set('RateLimit-Remaining', '0');
    res.set('RateLimit-Reset', String(esperaS));
    console.warn(`[rate-limit] ${ip} · cubo ${cubo} · ${usados.length}/${limite} → 429 (reintento en ${esperaS} s)`);
    return res.status(429).json({
      error: 'demasiadas_peticiones',
      mensaje: `Demasiadas peticiones: el límite es ${limite} por minuto en esta ruta. Reinténtalo en ${esperaS} s.`,
    });
  }

  usados.push(ahora);
  registros.set(clave, usados);
  if (registros.size > MAX_CLAVES) podar(ahora);

  res.set('RateLimit-Limit', String(limite));
  res.set('RateLimit-Remaining', String(Math.max(0, limite - usados.length)));
  next();
}

export default limitadorTasa;
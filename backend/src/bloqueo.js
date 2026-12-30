/**
 * URUKAIS — EL ARCHIVO OSCURO · Bloqueo temporal por cuenta
 *
 * Complemento del límite de tasa por IP (rate-limit.js): mientras el límite de
 * tasa frena ráfagas desde una misma dirección, este mecanismo protege a la
 * cuenta concreta aunque los intentos lleguen desde IPs distintas.
 *
 * Reglas:
 *   · Los fallos se cuentan POR CUENTA, no por IP: la clave es `u:<id>` para
 *     una cuenta existente (username y correo comparten clave) o `x:<clave>`
 *     para un identificador inexistente.
 *   · Tras AUTH_MAX_FALLOS fallos consecutivos (5 por defecto) la cuenta queda
 *     bloqueada AUTH_BLOQUEO_MIN minutos (15 por defecto) y responde 429 con
 *     `Retry-After`. El mensaje es idéntico para cuentas existentes e
 *     inexistentes: no revela qué cuentas existen.
 *   · El estado vive en PostgreSQL (`login_lockouts`, migración 004), así que
 *     sobrevive a reinicios de la API y funciona con varias instancias.
 *   · Un inicio de sesión correcto borra la fila. Un bloqueo vencido se reinicia
 *     solo en el siguiente fallo.
 *
 * Variables de entorno:
 *   AUTH_MAX_FALLOS    → intentos fallidos permitidos antes de bloquear (5)
 *   AUTH_BLOQUEO_MIN   → duración del bloqueo en minutos (15)
 */

const MAX_FALLOS_POR_DEFECTO = 5;
const BLOQUEO_MIN_POR_DEFECTO = 15;

function enteroPositivo(valor, porDefecto) {
  const n = Number(valor);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : porDefecto;
}

export const MAX_FALLOS = enteroPositivo(process.env.AUTH_MAX_FALLOS, MAX_FALLOS_POR_DEFECTO);
export const BLOQUEO_MIN = enteroPositivo(process.env.AUTH_BLOQUEO_MIN, BLOQUEO_MIN_POR_DEFECTO);
export const BLOQUEO_MS = BLOQUEO_MIN * 60_000;

/**
 * Clave estable de la cuenta. Si existe el usuario se usa su id (username y
 * correo apuntan a la misma fila); si no existe, el identificador normalizado.
 */
export function claveDeCuenta(usuario, identificador) {
  return usuario ? `u:${usuario.id}` : `x:${String(identificador || '').trim().toLowerCase()}`;
}

/** ¿Está la tabla creada? Se comprueba una sola vez (como `haySimilitudTrgm`). */
let tablaDisponible = null;
export async function hayTablaBloqueo(consultar) {
  if (tablaDisponible !== null) return tablaDisponible;
  try {
    const { rows } = await consultar(
      "SELECT to_regclass('login_lockouts') IS NOT NULL AS disponible",
    );
    tablaDisponible = Boolean(rows[0]?.disponible);
    if (!tablaDisponible) {
      console.warn(
        '[bloqueo] falta la tabla login_lockouts: ejecuta «make migrar» (migración 004). ' +
          'El bloqueo por cuenta está desactivado hasta entonces.',
      );
    }
  } catch {
    tablaDisponible = false;
  }
  return tablaDisponible;
}

/** Segundos que faltan para que la clave deje de estar bloqueada (0 si no lo está). */
export async function segundosDeBloqueo(consultar, clave, ahora = Date.now()) {
  const { rows } = await consultar(
    'SELECT bloqueado_hasta FROM login_lockouts WHERE clave = $1',
    [clave],
  );
  const hasta = rows[0]?.bloqueado_hasta ? new Date(rows[0].bloqueado_hasta).getTime() : 0;
  if (hasta > ahora) return Math.max(1, Math.ceil((hasta - ahora) / 1000));
  return 0;
}

/**
 * Registra un intento fallido.
 *
 * Devuelve `{ fallos, bloqueado, esperaS }`:
 *   · `bloqueado` indica que ESTE fallo ha agotado el cupo y la cuenta queda
 *     bloqueada a partir del siguiente intento.
 *   · `esperaS` son los segundos de bloqueo recién fijados (0 si no se bloquea).
 */
export async function registrarFallo(
  consultar,
  clave,
  { maxFallos = MAX_FALLOS, bloqueoMs = BLOQUEO_MS, ahora = Date.now() } = {},
) {
  const { rows } = await consultar(
    `INSERT INTO login_lockouts (clave, fallos, actualizado_en)
     VALUES ($1, 1, now())
     ON CONFLICT (clave) DO UPDATE
       SET fallos = CASE
             WHEN login_lockouts.bloqueado_hasta IS NOT NULL AND login_lockouts.bloqueado_hasta <= now() THEN 1
             ELSE login_lockouts.fallos + 1
           END,
           actualizado_en = now()
     RETURNING fallos`,
    [clave],
  );
  const fallos = rows[0].fallos;
  if (fallos < maxFallos) return { fallos, bloqueado: false, esperaS: 0 };

  const { rows: bloqueo } = await consultar(
    `UPDATE login_lockouts
        SET bloqueado_hasta = now() + ($2::double precision * interval '1 second'),
            actualizado_en  = now()
      WHERE clave = $1
      RETURNING bloqueado_hasta`,
    [clave, Math.round(bloqueoMs / 1000)],
  );
  const hasta = new Date(bloqueo[0].bloqueado_hasta).getTime();
  return {
    fallos,
    bloqueado: true,
    esperaS: Math.max(1, Math.ceil((hasta - ahora) / 1000)),
  };
}

/** Borra el contador y el bloqueo de la clave (inicio de sesión correcto). */
export async function limpiarBloqueo(consultar, clave) {
  await consultar('DELETE FROM login_lockouts WHERE clave = $1', [clave]);
}

/** Desbloqueo manual (lo usa psql desde la documentación, no la API). */
export async function desbloquearCuenta(consultar, clave) {
  await consultar(
    'UPDATE login_lockouts SET fallos = 0, bloqueado_hasta = NULL, actualizado_en = now() WHERE clave = $1',
    [clave],
  );
}

export default {
  MAX_FALLOS,
  BLOQUEO_MIN,
  BLOQUEO_MS,
  claveDeCuenta,
  hayTablaBloqueo,
  segundosDeBloqueo,
  registrarFallo,
  limpiarBloqueo,
  desbloquearCuenta,
};
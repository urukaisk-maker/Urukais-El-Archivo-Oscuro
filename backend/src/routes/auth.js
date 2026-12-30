/**
 * URUKAIS — EL ARCHIVO OSCURO · Cuentas de usuario
 * Registro, inicio de sesión y sesión actual.
 */
import { Router } from 'express';
import { consultar } from '../db.js';
import { cifrarContrasena, verificarContrasena, firmarToken, exigirSesion } from '../auth.js';
import {
  claveDeCuenta,
  hayTablaBloqueo,
  segundosDeBloqueo,
  registrarFallo,
  limpiarBloqueo,
} from '../bloqueo.js';

const router = Router();

const RE_USUARIO = /^[a-zA-Z0-9_]{3,24}$/;
const RE_CORREO = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

function responderSesion(res, usuario, codigo = 200) {
  const token = firmarToken(usuario);
  return res.status(codigo).json({
    token,
    usuario: { id: usuario.id, username: usuario.username, email: usuario.email, role: usuario.role },
  });
}

/** Respuesta de cuenta bloqueada: 429 + Retry-After. Mensaje idéntico exista o no la cuenta. */
function responderBloqueo(res, esperaS) {
  res.set('Retry-After', String(esperaS));
  return res.status(429).json({
    error: 'demasiadas_peticiones',
    mensaje: `Demasiados intentos fallidos. Reinténtalo en ${esperaS} s.`,
  });
}

/* ------------------------------------------------------------------ */
/* POST /api/auth/registro                                             */
/* ------------------------------------------------------------------ */
router.post('/registro', async (req, res, next) => {
  try {
    const { username, email, password } = req.body ?? {};
    const errores = [];

    if (!RE_USUARIO.test(String(username || ''))) {
      errores.push('El nombre de usuario debe tener entre 3 y 24 caracteres (letras, números y guion bajo).');
    }
    if (!RE_CORREO.test(String(email || ''))) errores.push('El correo no tiene un formato válido.');
    if (typeof password !== 'string' || password.length < 8 || password.length > 100) {
      errores.push('La contraseña debe tener entre 8 y 100 caracteres.');
    }
    if (errores.length) return res.status(400).json({ error: 'datos_invalidos', mensaje: errores.join(' ') });

    const { rows: existentes } = await consultar(
      'SELECT id, username, email FROM users WHERE lower(username) = lower($1) OR lower(email) = lower($2)',
      [username, email],
    );
    if (existentes.length) {
      return res.status(409).json({
        error: 'ya_existe',
        mensaje: 'Ya existe una cuenta con ese nombre de usuario o ese correo.',
      });
    }

    const { rows } = await consultar(
      `INSERT INTO users (username, email, password_hash, role)
       VALUES ($1, $2, $3, 'lector')
       RETURNING id, username, email, role`,
      [username.trim(), email.trim(), cifrarContrasena(password)],
    );

    return responderSesion(res, rows[0], 201);
  } catch (error) {
    return next(error);
  }
});

/* ------------------------------------------------------------------ */
/* POST /api/auth/login                                                */
/* ------------------------------------------------------------------ */
router.post('/login', async (req, res, next) => {
  try {
    const { email, username, usuario: usuarioAlias, password } = req.body ?? {};
    // 'usuario' se acepta como alias de 'username' (lo envía el formulario del portal).
    const identificador = String(email || username || usuarioAlias || '').trim();
    if (!identificador || typeof password !== 'string') {
      return res.status(400).json({ error: 'datos_invalidos', mensaje: 'Indica usuario o correo y contraseña.' });
    }

    const { rows } = await consultar(
      'SELECT id, username, email, role, password_hash FROM users WHERE lower(email) = lower($1) OR lower(username) = lower($1) LIMIT 1',
      [identificador],
    );
    const usuario = rows[0];

    // Bloqueo por cuenta (tabla login_lockouts). Si la migración 004 no está
    // aplicada, se avisa una vez y el login sigue funcionando sin bloqueo.
    const clave = claveDeCuenta(usuario, identificador);
    const bloqueoActivo = await hayTablaBloqueo(consultar);

    if (bloqueoActivo) {
      const espera = await segundosDeBloqueo(consultar, clave);
      if (espera > 0) return responderBloqueo(res, espera);
    }

    // Mensaje genérico para no revelar qué cuentas existen: es el mismo si la
    // cuenta no existe, si la contraseña es incorrecta o si el cupo de fallos
    // se ha agotado (el bloqueo se comunica con 429 en el intento siguiente).
    if (!usuario || !verificarContrasena(password, usuario.password_hash)) {
      if (bloqueoActivo) {
        const { fallos, bloqueado, esperaS } = await registrarFallo(consultar, clave);
        if (bloqueado) {
          console.warn(
            `[bloqueo] cuenta bloqueada · clave ${clave} · ${fallos} fallos consecutivos · ${esperaS} s`,
          );
        }
      }
      return res.status(401).json({ error: 'credenciales_invalidas', mensaje: 'Credenciales incorrectas.' });
    }

    if (bloqueoActivo) await limpiarBloqueo(consultar, clave);
    return responderSesion(res, usuario);
  } catch (error) {
    return next(error);
  }
});

/* ------------------------------------------------------------------ */
/* GET /api/auth/me                                                    */
/* ------------------------------------------------------------------ */
router.get('/me', exigirSesion, async (req, res, next) => {
  try {
    const { rows } = await consultar(
      'SELECT id, username, email, role, created_at FROM users WHERE id = $1',
      [req.usuario.id],
    );
    if (!rows.length) return res.status(404).json({ error: 'no_encontrado', mensaje: 'Cuenta no encontrada.' });
    return res.json({ usuario: rows[0] });
  } catch (error) {
    return next(error);
  }
});

export default router;
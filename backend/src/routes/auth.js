/**
 * URUKAIS — EL ARCHIVO OSCURO · Cuentas de usuario
 * Registro, inicio de sesión y sesión actual.
 */
import { Router } from 'express';
import { consultar } from '../db.js';
import { cifrarContrasena, verificarContrasena, firmarToken, exigirSesion } from '../auth.js';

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
    const { email, username, password } = req.body ?? {};
    const identificador = String(email || username || '').trim();
    if (!identificador || typeof password !== 'string') {
      return res.status(400).json({ error: 'datos_invalidos', mensaje: 'Indica usuario o correo y contraseña.' });
    }

    const { rows } = await consultar(
      'SELECT id, username, email, role, password_hash FROM users WHERE lower(email) = lower($1) OR lower(username) = lower($1) LIMIT 1',
      [identificador],
    );
    const usuario = rows[0];

    // Mensaje genérico para no revelar qué cuentas existen
    if (!usuario || !verificarContrasena(password, usuario.password_hash)) {
      return res.status(401).json({ error: 'credenciales_invalidas', mensaje: 'Credenciales incorrectas.' });
    }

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
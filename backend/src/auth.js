/**
 * URUKAIS — EL ARCHIVO OSCURO · Autenticación y autorización
 *
 * - Contraseñas: scrypt (crypto nativo de Node) con sal aleatoria de 16 bytes.
 *   Formato almacenado: scrypt$salHex$hashHex
 * - Sesiones: JWT HS256 firmado con JWT_SECRET (caducidad JWT_EXPIRES).
 * - Roles: lector < archivista < admin.
 */
import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import jwt from 'jsonwebtoken';

const claveSecreta = () => {
  const clave = process.env.JWT_SECRET || '';
  if (!clave) throw new Error('JWT_SECRET no configurado');
  return clave;
};

const caducidad = () => process.env.JWT_EXPIRES || '7d';

/** Cifra una contraseña con scrypt + sal aleatoria. */
export function cifrarContrasena(contrasena) {
  const sal = randomBytes(16).toString('hex');
  const hash = scryptSync(String(contrasena), sal, 64).toString('hex');
  return `scrypt$${sal}$${hash}`;
}

/** Comprueba una contraseña contra el hash almacenado (comparación en tiempo constante). */
export function verificarContrasena(contrasena, almacenado) {
  try {
    const [algoritmo, sal, hash] = String(almacenado).split('$');
    if (algoritmo !== 'scrypt' || !sal || !hash) return false;
    const calculado = scryptSync(String(contrasena), sal, 64);
    const original = Buffer.from(hash, 'hex');
    return original.length === calculado.length && timingSafeEqual(original, calculado);
  } catch {
    return false;
  }
}

/** Emite un token de sesión para un usuario. */
export function firmarToken(usuario) {
  return jwt.sign(
    { sub: usuario.id, username: usuario.username, role: usuario.role },
    claveSecreta(),
    { expiresIn: caducidad() },
  );
}

/** Verifica un token y devuelve sus datos, o null si no es válido. */
export function verificarToken(token) {
  try {
    return jwt.verify(token, claveSecreta());
  } catch {
    return null;
  }
}

/** Middleware: exige una sesión válida (cabecera Authorization: Bearer <token>). */
export function exigirSesion(req, res, next) {
  const cabecera = req.headers.authorization || '';
  const token = cabecera.startsWith('Bearer ') ? cabecera.slice(7) : null;
  const datos = token ? verificarToken(token) : null;

  if (!datos) {
    return res.status(401).json({ error: 'sesion_requerida', mensaje: 'Debes iniciar sesión.' });
  }

  req.usuario = { id: datos.sub, username: datos.username, role: datos.role };
  return next();
}

/** Middleware: exige uno de los roles indicados (usar después de exigirSesion). */
export function exigirRol(...roles) {
  return (req, res, next) => {
    if (!req.usuario || !roles.includes(req.usuario.role)) {
      return res.status(403).json({ error: 'sin_permiso', mensaje: 'No tienes permisos para esta operación.' });
    }
    return next();
  };
}
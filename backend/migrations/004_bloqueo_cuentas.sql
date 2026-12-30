-- ============================================================================
-- URUKAIS — EL ARCHIVO OSCURO · Migración 004
-- Bloqueo temporal de cuentas tras intentos fallidos de inicio de sesión
--
-- QUÉ HACE:
--   1. Crea la tabla `login_lockouts`, que guarda por cuenta el número de
--      intentos fallidos consecutivos y el instante hasta el que queda
--      bloqueada.
--   2. Es IDEMPOTENTE: se puede aplicar tantas veces como haga falta
--      (`make migrar`) sin duplicar filas ni perder datos.
--
-- CÓMO SE USA (backend/src/bloqueo.js y backend/src/routes/auth.js):
--   · clave = 'u:<id de users>'  → cuenta existente (username y correo comparten
--     clave, así que alternar entre ambos no esquiva el bloqueo).
--   · clave = 'x:<identificador en minúsculas>' → cuenta inexistente (se cuenta
--     igual, para que la respuesta sea idéntica a la de una cuenta bloqueada).
--   · Al alcanzar AUTH_MAX_FALLOS (5 por defecto) se fija
--     bloqueado_hasta = now() + AUTH_BLOQUEO_MIN (15 minutos por defecto).
--   · Un inicio de sesión correcto borra la fila; un bloqueo vencido se reinicia
--     solo en el siguiente intento fallido.
-- ============================================================================

CREATE TABLE IF NOT EXISTS login_lockouts (
    clave            TEXT PRIMARY KEY,
    fallos           INTEGER     NOT NULL DEFAULT 0,
    bloqueado_hasta  TIMESTAMPTZ,
    actualizado_en   TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_login_lockouts_bloqueado_hasta
    ON login_lockouts (bloqueado_hasta);

COMMENT ON TABLE  login_lockouts IS
    'Bloqueo temporal de cuentas: intentos fallidos consecutivos y fin del bloqueo. Una fila por cuenta (u:<id>) o por identificador inexistente (x:<clave>).';
COMMENT ON COLUMN login_lockouts.clave IS
    'u:<id de users> para cuentas existentes (username y correo comparten clave); x:<identificador en minúsculas> para cuentas inexistentes.';
COMMENT ON COLUMN login_lockouts.fallos IS
    'Intentos fallidos consecutivos. Se reinicia a 1 al acertar (fila borrada) o cuando el bloqueo anterior ha vencido.';
COMMENT ON COLUMN login_lockouts.bloqueado_hasta IS
    'Instante UTC hasta el que la cuenta responde 429; NULL si no está bloqueada.';

-- Limpieza de filas antiguas (opcional y segura): el backend poda al vuelo las
-- claves vencidas y borra las de más de un día desde actualizado_en.
DELETE FROM login_lockouts
 WHERE actualizado_en < now() - interval '7 days';
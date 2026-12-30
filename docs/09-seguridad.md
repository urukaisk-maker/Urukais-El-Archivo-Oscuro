# 09 · Seguridad

**URUKAIS — El Archivo Oscuro** · Versión 1.0 · 30 de diciembre de 2026

## 1. Modelo de amenazas (resumen STRIDE)

| Categoría | Amenaza concreta | Mitigación aplicada |
|---|---|---|
| Suplantación | Cuentas falsas o sesiones robadas | JWT firmado con secreto largo; HTTPS; contraseñas mínimas de 8 caracteres; registro abierto solo para `lector` |
| Manipulación | Alterar piezas sin permiso | API de escritura limitada a favoritos/historial propios; roles; base de datos no expuesta |
| Repudio | Acciones no trazables | Registro de peticiones en consola (método, ruta, estado, duración) |
| Divulgación | Fuga de secretos o datos personales | `.env` ignorado por Git; API solo en red interna; sin cookies de terceros; contraseñas con hash |
| Denegación de servicio | Abuso de login o del catálogo | Límite de cuerpo 100 kB; `helmet`; Caddy absorbe peticiones; límite de tasa **pendiente** |
| Elevación de privilegios | Acceso a rutas administrativas | Middleware `exigirSesion` y `exigirRol`; rutas admin aún no expuestas |

## 2. Autenticación

- **Contraseñas**: `scrypt` (N por defecto, r=8, p=1, 64 bytes) con sal aleatoria de 16 bytes. Formato
  almacenado: `scrypt$sal$hash`. Verificación con `timingSafeEqual`.
- **Sesiones**: JWT HS256 con `sub`, `username` y `role`; caducidad `JWT_EXPIRES` (por defecto 7 días).
- **Flujo**: el portal guarda el token en `localStorage` y lo envía como `Authorization: Bearer`.
- **Roles**: `lector` (consulta y favoritos), `archivista` (gestión de catálogo), `admin` (sistema).
- **Registro**: abierto; los nuevos usuarios reciben siempre el rol `lector`.

### Cuenta inicial y cambio obligatorio de contraseña

El seed crea el usuario `admin` con la contraseña **Urukais#2026**. Es una credencial conocida: cámbiala en
el primer arranque.

```bash
# Opción A — con psql (genera el hash con Node)
node -e "const{scryptSync,randomBytes}=require('crypto');const s=randomBytes(16).toString('hex');console.log('scrypt$'+s+'$'+scryptSync('TU-NUEVA-CLAVE',s,64).toString('hex'))"

docker compose exec -T db psql -U archivo -d archivo_oscuro \
  -c "UPDATE users SET password_hash = '<hash-generado>' WHERE username = 'admin';"
```

También puedes iniciar sesión con `admin` y usar la API para futuras gestiones de cuenta (v1.1).

## 3. Secretos y configuración

- `.env` no se versiona (`.gitignore`); `.env.example` sirve de plantilla.
- `JWT_SECRET`: mínimo 32 bytes aleatorios (`openssl rand -hex 48`).
- `POSTGRES_PASSWORD`: contraseña única, no reutilizada.
- La API falla (y avisa en consola) si `JWT_SECRET` no está definido; el registro/login devuelven error.
- Permisos recomendados del archivo: `chmod 600 .env`.

## 4. Red y exposición

- Solo `80/tcp`, `443/tcp` y `443/udp` están publicados en el host.
- La API escucha en la red interna y en `127.0.0.1:3000`; Jellyfin en `127.0.0.1:8096`.
- Firewall del servidor (UFW en Garuda): permitir únicamente 80 y 443.

```bash
sudo ufw allow 80,443/tcp
sudo ufw enable
```

## 5. Transporte y cabeceras

Caddy termina TLS (Let's Encrypt, renovación automática) y añade:

- `Strict-Transport-Security: max-age=31536000; includeSubDomains`
- `X-Content-Type-Options: nosniff`
- `X-Frame-Options: SAMEORIGIN`
- `Referrer-Policy: strict-origin-when-cross-origin`
- `Permissions-Policy: geolocation=(), microphone=(), camera=()`
- Cabecera `Server` eliminada.

El contenedor `dark-web` (nginx) repite las cabeceras básicas como segunda línea de defensa.

## 6. Endurecimiento recomendado (v1.1)

| Medida | Prioridad |
|---|---|
| Bloqueo temporal por cuenta/IP tras N fallos (backoff), sobre el límite de tasa ya activo (§ 9) | Media |
| CSP estricta en el portal (`default-src 'self'; … fonts.googleapis.com/fonts.gstatic.com`) | Alta |
| Rotación de logs (logrotate o `json-file` con límites) | Media |
| `fail2ban` sobre los logs de Caddy/nginx | Media |
| Copias cifradas fuera del servidor (restic/rclone) | Media |
| Verificación de integridad de descargas de la mediateca (SHA-256) | Baja |

## 7. Copias de seguridad y recuperación

- `scripts/backup.sh` produce volcado SQL + archivo de configuración en `./backups` (ignorado por Git).
- Recomendación 3-2-1: tres copias, dos soportes, una fuera del servidor (p. ej. disco externo cifrado).
- Probar la restauración al menos una vez por trimestre (ver 11-mantenimiento).

## 8. Privacidad

- Datos almacenados por usuario: nombre de usuario, correo, hash de contraseña, favoritos e historial.
- Sin cookies de terceros, sin analítica externa, sin píxeles de seguimiento.
- Las preferencias de sonido y Modo Noche viven solo en el navegador (`localStorage`).
- El registro abierto no exige correo real; el correo solo se usa como identificador alternativo.

## 9. Límite de tasa por IP

Módulo propio (`backend/src/rate-limit.js`), sin dependencias externas, montado en `server.js` con
`app.use('/api', limitadorTasa)` **antes** de las rutas y de la autenticación.

| Cubo | Rutas | Límite por defecto | Variable de entorno |
|---|---|---|---|
| `lectura` | `GET /api`, `/salud`, `/categorias`, `/items`, `/items/:slug`, `/busqueda`, `/etiquetas`, `/estadisticas`, `/auth/me`, `/favoritos`, `/historial` | 60/min | `RATE_LIMIT_LECTURA` |
| `auth` | `POST /auth/login`, `POST /auth/registro` | 10/min | `RATE_LIMIT_AUTH` |
| `escritura` | `POST`/`DELETE /favoritos/:itemId`, `POST /historial/:itemId` | 30/min | `RATE_LIMIT_ESCRITURA` |

### Comportamiento

- **Ventana deslizante de 60 s** por IP y cubo: se guardan las marcas de tiempo (ms) de cada
  petición y se descartan las que salen de la ventana. No hay contadores por minuto fijo.
- **IP real**: se toma el primer valor de `X-Forwarded-For`, que escribe Caddy. Si la cabecera no
  existe, la petición viene de otro contenedor de la pila (healthcheck de Docker, portal, pruebas
  internas) y **no se limita**.
- **Al superar el límite**: `429` con `{ "error": "demasiadas_peticiones", "mensaje": "…" }` y las
  cabeceras `Retry-After`, `RateLimit-Limit`, `RateLimit-Remaining: 0` y `RateLimit-Reset`.
  Las peticiones rechazadas **no** cuentan para la ventana, así que esperar un minuto restaura el cupo.
- **Cabeceras informativas** en las respuestas correctas: `RateLimit-Limit` y `RateLimit-Remaining`.
- **Memoria acotada**: el mapa de IPs se poda cada 60 s (intervalos sin actividad, `unref`, no
  impide apagar el contenedor) y se fuerza la poda si supera `MAX_CLAVES` (5000). Un ataque
  distribuido con miles de IPs no agota la memoria.
- **Registro**: cada rechazo deja una línea `[rate-limit] IP · cubo X · n/limite → 429 (reintento en N s)`
  en la consola del contenedor `dark-api`.

### Configuración

```bash
# .env (ya presentes en .env.example y en docker-compose.yml)
RATE_LIMIT_LECTURA=60
RATE_LIMIT_AUTH=10
RATE_LIMIT_ESCRITURA=30

docker compose up -d          # las variables se inyectan en dark-api
```

Valores no numéricos, cero o negativos se descartan y se usa el valor por defecto del cubo.
Los límites son enteros de peticiones por minuto.

### Qué protege y qué no

| Riesgo | ¿Mitigado? |
|---|---|
| Fuerza bruta de contraseñas desde una IP | Sí: 10 intentos/min en login y registro |
| Scraping masivo del catálogo | Parcial: 60 peticiones/min por IP (cada una puede traer hasta 200 piezas) |
| Registro masivo de cuentas | Parcial: 10 registros/min por IP; sin verificación de correo ni CAPTCHA |
| Bots con IP rotativas | No: el límite es por IP; el bloqueo por cuenta (backoff) queda pendiente (§ 6) |
| Falsificación de `X-Forwarded-For` | No aplica en la red actual: solo Caddy publica 80/443 y la API queda en `127.0.0.1:3000` + red interna `red_archivo`; si algún día la API se publica directamente, el límite debe revisarse |

### Monitorización

```bash
# Rechazos recientes con IP, cubo y espera
docker compose logs --tail=50 api | grep 'rate-limit'

# Contador de rechazos desde el último reinicio del contenedor
docker compose logs api | grep -c '→ 429'
```

Si aparece un 429 sostenido en `/api/salud` visto desde fuera, algo está llamando al endpoint
público en bucle: el healthcheck de Docker va por la red interna y no se limita. La prueba
manual del límite está en `07-api.md` § 8.

## 10. Registro y auditoría

- La API registra cada petición en la consola del contenedor (`docker compose logs api`).
- Los errores no controlados se escriben en `stderr` con marca `[api]`.
- Se recomienda conservar los registros al menos 30 días.

## 11. Lista de comprobación previa a publicar

- [ ] `JWT_SECRET` y `POSTGRES_PASSWORD` únicos y robustos.
- [ ] Contraseña de `admin` cambiada tras el primer arranque.
- [ ] `.env` con permisos 600 y fuera de Git.
- [ ] DNS de `terror.urukais.com` apuntando al servidor.
- [ ] Firewall con solo 80/443 abiertos.
- [ ] `https://terror.urukais.com/api/salud` responde `estado: ok`.
- [ ] Límite de tasa comprobado: 10 `401` y luego `429` con `Retry-After` en login (§ 9).
- [ ] Cabecera HSTS presente.
- [ ] `scripts/backup.sh` ejecutado y copia verificada.
- [ ] Contenido alojado revisado en cuanto a derechos de autor.
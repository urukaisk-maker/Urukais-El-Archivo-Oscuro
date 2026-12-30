# 07 · API

**URUKAIS — El Archivo Oscuro** · Versión 1.0 · 30 de diciembre de 2026

## 1. Convenciones

- **Base**: `/api` (en producción, `https://terror.urukais.com/api`).
- **Formato**: JSON; codificación UTF-8; cuerpos con `Content-Type: application/json`.
- **Errores**: siempre JSON con `{ "error": "<código>", "mensaje": "<texto en español>" }`.
- **Paginación**: `limite` (1–200, por defecto 60) y `offset` (por defecto 0). La respuesta incluye `total`.
- **Autenticación**: cabecera `Authorization: Bearer <token>` en las rutas protegidas.
- **CORS**: orígenes configurables con `CORS_ORIGIN`; vacío = cualquiera (no se usan cookies).
- **Contrato**: la API tiene un contrato **OpenAPI 3.1** en `docs/openapi/openapi.yaml`, con visor
  interactivo y tabla de endpoints en `api.md` (página «API · Contrato OpenAPI»). Este documento es la
  guía de uso; el contrato es la referencia formal de tipos, códigos y ejemplos.

## 2. Endpoints

| Método | Ruta | Sesión | Descripción |
|---|---|---|---|
| GET | `/api` | No | Índice de endpoints |
| GET | `/api/salud` | No | Healthcheck: estado de la API y de la base de datos |
| GET | `/api/categorias` | No | Secciones del archivo con número de piezas |
| GET | `/api/items` | No | Catálogo filtrable (ver §3) |
| GET | `/api/items/:slug` | No | Ficha completa de una pieza con etiquetas |
| GET | `/api/busqueda?q=` | No | Alias de `/api/items` pensado para el buscador |
| GET | `/api/etiquetas` | No | Etiquetas con recuento de piezas |
| GET | `/api/estadisticas` | No | Totales, por categoría, estado y tipo |
| POST | `/api/auth/registro` | No | Crear cuenta `{username, email, password}` → `{token, usuario}` |
| POST | `/api/auth/login` | No | Iniciar sesión `{username, password}` (también `email` o `usuario`) → `{token, usuario}` |
| GET | `/api/auth/me` | Sí | Datos de la cuenta autenticada |
| GET | `/api/favoritos` | Sí | Lista de favoritos del usuario |
| POST | `/api/favoritos/:itemId` | Sí | Añadir favorito (idempotente) |
| DELETE | `/api/favoritos/:itemId` | Sí | Quitar favorito (`204`) |
| GET | `/api/historial` | Sí | Últimas 50 piezas consultadas con progreso |
| POST | `/api/historial/:itemId` | Sí | Guardar progreso `{progreso: 0-100}` |
| GET | `/metrics` | No | Métricas Prometheus de la API (fuera de `/api`, no la publica Caddy) |

> Las métricas son contadores en memoria del proceso (se reinician al reiniciar el contenedor):
> `archivo_peticiones_total{metodo,ruta}`, `archivo_peticiones_por_estado{estado}`,
> `archivo_rechazos_429_total`, `archivo_api_arranque_segundos` y `archivo_api_info{version}`.
> Solo las lee el perfil `observability` (Prometheus scrapea `api:3000/metrics` cada 15 s).

## 3. Filtros del catálogo (`GET /api/items`)

| Parámetro | Ejemplo | Efecto |
|---|---|---|
| `categoria` | `expedientes` | Slug de la sección |
| `kind` | `pelicula` | `documental`, `pelicula`, `video`, `documento`, `leyenda`, `musica` |
| `status` | `testimonio` | `documentado`, `testimonio`, `leyenda`, `ficcion`, `original` |
| `anio` | `1968` | Año exacto |
| `pais` | `alemania` | Búsqueda parcial sin distinguir mayúsculas |
| `tag` | `vampiros` | Slug de etiqueta |
| `q` | `hotel cerro` | Texto completo (español) + coincidencia parcial + **similitud de trigramas** para erratas (ver § 3.1) |
| `destacadas` | `true` | Solo piezas destacadas |
| `limite` / `offset` | `60` / `0` | Paginación |

### 3.1 Búsqueda con tolerancia a erratas (pg_trgm)

Cuando la migración `003_busqueda_trgm.sql` está aplicada, la búsqueda con `q` combina tres señales y
ordena por relevancia:

1. **Título exacto** (sin distinguir mayúsculas) → primero.
2. **Texto completo** (`search_tsv @@ websearch_to_tsquery('spanish', …)`) o coincidencia parcial `ILIKE`.
3. **Similitud de trigramas** (`similarity(título, término) >= umbral`) → recupera erratas como
   «Nosferta» o «Caligri».

La similitud se calcula en la vista `v_items_similitud` (con la función `similitud_trgm(patron, texto)`),
que lee el término de la GUC `app.termino`; la API la fija con `set_config('app.termino', $1, true)`
dentro de la misma transacción de la consulta. El umbral se configura con la variable de entorno
**`TRGM_UMBRAL`** (por defecto `0.3`, rango 0–1) sin tocar código. Cada resultado de una búsqueda con
trigramas incluye además el campo `similitud` (0–1).

Si la migración 003 no está aplicada en una base de datos antigua, la API lo detecta una vez
(`to_regclass('v_items_similitud')`) y degrada con elegancia a texto completo + `ILIKE`, manteniendo el
orden por título exacto. Para aplicarla en una instalación existente: `make migrar`.

```mermaid
flowchart LR
    N[Navegador<br/>GET /api/busqueda?q=Nosferta] -->|HTTPS 443| P[dark-proxy · Caddy]
    P -->|/api/*| A[dark-api · Node.js<br/>listarPiezas]
    A -->|1 · ¿existe v_items_similitud?| C{haySimilitudTrgm}
    C -->|sí| A1[BEGIN · set_config app.termino<br/>+ COUNT con filtro trigram]
    A1 --> B[(dark-db · PostgreSQL 16<br/>search_tsv + ILIKE + v_items_similitud)]
    B -->|2 · filas con similitud| A2[ORDER BY título exacto<br/>→ texto completo → trigramas]
    A2 --> R["JSON: total, limite, offset, items[]"]
    C -->|no| A3[Degradar a texto completo + ILIKE]
    A3 --> B
    R -->|200 OK| N
```

## 4. Ejemplos

### Catálogo con filtros

```bash
curl -s 'https://terror.urukais.com/api/items?categoria=cinemateca&anio=1922&limite=5'
```

### Respuesta de una ficha

```json
{
  "item": {
    "id": 5,
    "slug": "nosferatu-1922",
    "title": "Nosferatu, eine Symphonie des Grauens",
    "subtitle": "F. W. Murnau · 1922 · dominio público",
    "kind": "pelicula",
    "year": 1922,
    "country": "Alemania",
    "duration_minutes": 94,
    "synopsis": "La sombra que entra por la ventana…",
    "status": "ficcion",
    "classification": "13+",
    "content_url": null,
    "featured": true,
    "category": { "slug": "cinemateca", "name": "Cinemateca del terror" },
    "tags": [
      { "slug": "clasico", "name": "Clásico" },
      { "slug": "vampiros", "name": "Vampiros" }
    ],
    "created_at": "2026-12-30T00:00:00.000Z"
  }
}
```

### Búsqueda

```bash
curl -s 'https://terror.urukais.com/api/busqueda?q=niebla&limite=8'
```

### Búsqueda con errata (prueba manual documentada)

```bash
# 1) Exacta: «Caligari» → la pieza sale primera
curl -s 'https://terror.urukais.com/api/busqueda?q=Caligari&limite=3'

# 2) Con errata: «Nosferta» o «Nofseratu» → debe aparecer Nosferatu, con similitud menor
curl -s 'https://terror.urukais.com/api/busqueda?q=Nosferta&limite=3'
curl -s 'https://terror.urukais.com/api/busqueda?q=Nofseratu&limite=3'

# 3) Palabra inexistente: «xyzplugh» → total 0, items vacío
curl -s 'https://terror.urukais.com/api/busqueda?q=xyzplugh&limite=3'
```

Resultado esperado: la búsqueda exacta devuelve la pieza en primer lugar; la errata la devuelve con una
`similitud` por debajo de 1 (p. ej. 0.4–0.6) pero presente; la palabra inexistente no devuelve nada.
Para comprobar que se usa el índice GIN, en la base de datos:

```bash
docker compose exec -T db sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB"' <<'SQL'
SET app.termino = 'Nosferta';
EXPLAIN (COSTS OFF)
SELECT id, slug, title, similitud FROM v_items_similitud
WHERE similitud >= 0.3 ORDER BY similitud DESC;
SQL
# El plan debe mostrar "Bitmap Index Scan" sobre items_title_trgm_idx / items_title_trgm
```

### Registro e inicio de sesión

```bash
curl -s -X POST 'https://terror.urukais.com/api/auth/registro' \
  -H 'Content-Type: application/json' \
  -d '{"username":"lector","email":"lector@ejemplo.com","password":"una-clave-larga"}'

curl -s -X POST 'https://terror.urukais.com/api/auth/login' \
  -H 'Content-Type: application/json' \
  -d '{"usuario":"admin","password":"Urukais#2026"}'
# → { "token": "eyJ…", "usuario": { "id": 1, "username": "admin", "email": "…", "role": "archivista" } }
```

### Favoritos (con token)

```bash
TOKEN='eyJ…'

curl -s -X POST 'https://terror.urukais.com/api/favoritos/5' -H "Authorization: Bearer $TOKEN"
curl -s 'https://terror.urukais.com/api/favoritos' -H "Authorization: Bearer $TOKEN"
curl -s -X DELETE 'https://terror.urukais.com/api/favoritos/5' -H "Authorization: Bearer $TOKEN"
```

### Historial

```bash
curl -s -X POST 'https://terror.urukais.com/api/historial/5' \
  -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' \
  -d '{"progreso": 42}'
```

### Salud y estadísticas

```bash
curl -s 'https://terror.urukais.com/api/salud'
# → { "estado": "ok", "servicio": "archivo-oscuro-api", "base_de_datos": "conectada", … }

curl -s 'https://terror.urukais.com/api/estadisticas'
# → { "piezas": 20, "categorias": 6, "etiquetas": 46, "usuarios": 1, "por_categoria": […], … }
```

## 5. Códigos de error

| HTTP | `error` | Cuándo |
|---|---|---|
| 400 | `datos_invalidos` | Validación fallida o parámetros incorrectos |
| 400 | `peticion_invalida` | Cuerpo JSON mal formado o mayor de 100 KB |
| 400 | `id_invalido` | `{itemId}` no es un entero |
| 401 | `credenciales_invalidas` | Login fallido (mensaje genérico) |
| 401 | `sesion_requerida` | Falta o expira el token |
| 403 | `sin_permiso` | Rol insuficiente (reservado a futuras rutas de administración) |
| 404 | `no_encontrado` | Pieza o ruta inexistente |
| 404 | `ruta_no_encontrada` | Ruta `/api/*` desconocida |
| 409 | `ya_existe` | Usuario o correo duplicados |
| 429 | `demasiadas_peticiones` | Límite de tasa por IP superado (§8) o cuenta bloqueada tras fallos de login (§9) |
| 500 | `error_interno` | Error no controlado (se registra en consola) |
| 503 | — | `/api/salud` con la base de datos caída |

## 6. Seguridad de la API

- `helmet` añade cabeceras defensivas; `express.json({ limit: '100kb' })` limita cuerpos.
- Contraseñas con **scrypt** (sal aleatoria de 16 bytes, comparación en tiempo constante).
- Tokens **JWT HS256** firmados con `JWT_SECRET` (caducidad `JWT_EXPIRES`).
- Roles: `lector` < `archivista` < `admin`; los permisos finos se aplican con `exigirRol` (reservado).
- La API solo escucha en la red interna y en `127.0.0.1:3000`; el acceso público es por Caddy.
- Límite de tasa por IP implementado en `backend/src/rate-limit.js` y aplicado en `server.js` **antes de
  la autenticación**: lectura 60/min, autenticación 10/min, escritura 30/min (ventana deslizante de 60 s;
  `429` + `Retry-After`). Las peticiones sin `X-Forwarded-For` (internas de Docker) no se limitan.
  Límites y variables: 09-seguridad § 9 · prueba manual: § 8 de este documento.
- Bloqueo temporal por cuenta (`backend/src/bloqueo.js`): tras `AUTH_MAX_FALLOS` fallos
  consecutivos (5 por defecto) la cuenta queda bloqueada `AUTH_BLOQUEO_MIN` minutos (15) y responde
  `429` + `Retry-After` aunque la contraseña sea correcta. El contador es por cuenta (no por IP), se
  guarda en PostgreSQL (`login_lockouts`, migración 004) y el mensaje es idéntico exista o no la
  cuenta. Detalle: 09-seguridad § 10 · prueba manual: § 9 de este documento.

## 7. Próximos pasos

- Bloqueo temporal por IP tras N intentos fallidos (backoff) además del límite de tasa (§ 8).
- Históricas de métricas (Prometheus + Grafana, perfil `observability`): ver `13-operacion-visual.md` § 7.5.
- Rutas de administración para `archivista`/`admin` (alta y edición de piezas).
- Mantener el contrato OpenAPI al día: procedimiento en `api.md` § 8 y
  `python3 scripts/validar-openapi.py`.

## 8. Prueba manual del límite de tasa (`429`)

El límite por IP es **60/min** en lectura, **10/min** en autenticación y **30/min** en escritura.
Para comprobarlo en el servidor (a través de Caddy, que es la única vía que aplica el límite):

```bash
# 12 intentos de login seguidos: los 10 primeros se atienden y del 11.º en adelante → 429
for i in $(seq 1 12); do
  curl -s -o /dev/null -w '%{http_code} ' -X POST https://terror.urukais.com/api/auth/login     -H 'Content-Type: application/json' -d '{"username":"admin","password":"incorrecta"}'
done; echo
# Esperado: 401 401 401 401 401 401 401 401 401 401 429 429
# (los 401 son credenciales malas; el 429 aparece al superar el cubo auth de 10/min)
```

Ver las cabeceras del rechazo:

```bash
curl -s -i -X POST https://terror.urukais.com/api/auth/login   -H 'Content-Type: application/json' -d '{"username":"admin","password":"incorrecta"}'   | grep -i -E '^(HTTP|retry-after|ratelimit)'
# HTTP/2 429 · retry-after: 60 · ratelimit-limit: 10 · ratelimit-remaining: 0 · ratelimit-reset: 60
```

Notas:

- Con credenciales correctas ocurre igual: 10 `200` y luego `429`. El límite cuenta peticiones, no fallos.
- La ventana es deslizante de 60 s: si dejas pasar un minuto sin peticiones, vuelve a estar a cero.
- Sin `X-Forwarded-For` no hay límite. `curl` directo a `http://127.0.0.1:3000/api/auth/login` (salto
  directo al contenedor) nunca devuelve `429`; es la vía de los healthchecks.
- Para probar el cubo de escritura: `POST /api/favoritos/1` con token, 31 veces seguidas.
- El rechazo se registra en la consola del contenedor:

  ```bash
  docker compose logs --tail=20 api | grep 'rate-limit'
  # [rate-limit] 203.0.113.77 · cubo auth · 10/10 → 429 (reintento en 60 s)
  ```

- Para ajustar los límites: `RATE_LIMIT_LECTURA`, `RATE_LIMIT_AUTH`, `RATE_LIMIT_ESCRITURA` en `.env`
  y `docker compose up -d` (ver 09-seguridad § 9).
- Exponer `similitud` también en `/api/items` cuando hay `q` (hoy solo en la búsqueda con trigramas).

## 9. Prueba manual del bloqueo por cuenta (`429` tras N fallos)

Con `AUTH_MAX_FALLOS=5` (por defecto), los **cinco primeros** intentos fallidos con la misma cuenta
devuelven `401 credenciales_invalidas` y **del sexto en adelante** la respuesta es
`429 demasiadas_peticiones` con `Retry-After`. El contador es por cuenta, así que da igual si
alternas `username` y `email`.

```bash
# 6 intentos fallidos seguidos con la misma cuenta
for i in $(seq 1 6); do
  curl -s -o /dev/null -w '%{http_code} ' -X POST http://localhost/api/auth/login \
    -H 'Content-Type: application/json' -d '{"username":"admin","password":"incorrecta"}'
done; echo
# Esperado: 401 401 401 401 401 429
```

Ver las cabeceras y el cuerpo del bloqueo:

```bash
curl -s -i -X POST http://localhost/api/auth/login \
  -H 'Content-Type: application/json' -d '{"username":"admin","password":"incorrecta"}' \
  | grep -i -E '^(HTTP|retry-after)'
# HTTP/2 429 · retry-after: 900

curl -s -X POST http://localhost/api/auth/login \
  -H 'Content-Type: application/json' -d '{"username":"admin","password":"incorrecta"}'
# { "error": "demasiadas_peticiones", "mensaje": "Demasiados intentos fallidos. Reinténtalo en 900 s." }
```

Notas:

- Si acabas de hacer la prueba de § 8 (límite de tasa), espera un minuto antes de esta: el cubo
  `auth` admite 10 peticiones/minuto por IP y, si está lleno, el `429` vendría del límite de tasa.
- **La contraseña correcta también da 429 durante el bloqueo**: el bloqueo se comprueba antes de
  validar la contraseña. Espera a que expire (o desbloquea con SQL, 09-seguridad § 10) y vuelve a
  entrar con normalidad.
- **No se filtra qué cuentas existen**: `POST /auth/login` con `{"username":"no-existe","password":"x"}`
  da los mismos `401` y, al agotar el cupo, el mismo `429` y el mismo cuerpo que la cuenta `admin`.
- **Persistencia**: tras `docker compose restart api` el bloqueo sigue activo (el estado está en la
  tabla `login_lockouts`). Compruébalo con
  `docker compose exec -T db psql -U archivo -d archivo_oscuro -c "SELECT clave, fallos, bloqueado_hasta FROM login_lockouts;"`
  (con `archivo`/`archivo_oscuro` o los valores de `POSTGRES_USER`/`POSTGRES_DB` de tu `.env`).
- **Desbloqueo manual** (sin esperar a que expire):
  `docker compose exec -T db psql -U archivo -d archivo_oscuro -c "UPDATE login_lockouts SET fallos = 0, bloqueado_hasta = NULL WHERE clave = 'u:1';"`
- **Prueba rápida con otro umbral**: en `.env`, `AUTH_MAX_FALLOS=3` y `AUTH_BLOQUEO_MIN=1`;
  `docker compose up -d`; entonces el cuarto intento ya responde `429` y el bloqueo dura 60 s.
- **Registro**: `docker compose logs --tail=20 api | grep '\[bloqueo\]'`.
- **Si no has aplicado la migración 004**, la API no bloquea y lo avisa en consola una vez
  (`[bloqueo] falta la tabla login_lockouts…`). Ejecuta `make migrar`.

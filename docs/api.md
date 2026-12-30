# API · Contrato OpenAPI

**URUKAIS — El Archivo Oscuro** · Versión 1.0 · 30 de diciembre de 2026

La API tiene un contrato formal en **OpenAPI 3.1** que describe los 16 endpoints reales del
backend, con métodos, parámetros, cuerpos, respuestas y ejemplos. El contrato es la referencia
para integrar clientes (el portal, scripts, Jellyfin, herramientas externas) y para detectar
desviaciones entre la documentación y el código.

| Recurso | Ruta |
|---|---|
| Contrato (YAML) | [`docs/openapi/openapi.yaml`](openapi/openapi.yaml) · publicado en <https://urukais.com/Urukais-El-Archivo-Oscuro/openapi/openapi.yaml> |
| Visor interactivo | [`docs/openapi/viewer.html`](openapi/viewer.html) · <https://urukais.com/Urukais-El-Archivo-Oscuro/openapi/viewer.html> |
| Validador | [`scripts/validar-openapi.py`](https://github.com/urukaisk-maker/Urukais-El-Archivo-Oscuro/blob/master/scripts/validar-openapi.py) |

## 1. Ficha del contrato

| Campo | Valor |
|---|---|
| Título | URUKAIS — El Archivo Oscuro · API |
| Versión | `1.0.0` |
| Especificación | OpenAPI `3.1.0` |
| Servidores declarados | producción, local con Caddy y acceso directo al contenedor |
| Autenticación | `bearerAuth` (JWT HS256, `Authorization: Bearer <token>`) |
| Visor | Swagger UI 5.36.0 **vendorizado** en `docs/openapi/swagger-ui/` (sin CDN) |

### URLs base

| Entorno | URL base | Cuándo usarla |
|---|---|---|
| Producción | `https://terror.urukais.com/api` | Tráfico real a través de Caddy |
| Local con Caddy (`SITE_ADDRESS=:80`) | `http://localhost/api` | Pruebas sin dominio en el servidor |
| Directo al contenedor | `http://localhost:3000/api` | Solo `127.0.0.1` o la red interna de Docker |

El acceso directo al contenedor **no atraviesa Caddy**: las peticiones llegan sin
`X-Forwarded-For` y, por tanto, **no se limitan** (ver §7). Es la ruta de los healthchecks de
Docker y de las pruebas de humo.

## 2. Visor interactivo

<iframe src="../openapi/viewer.html" title="Visor Swagger UI del contrato OpenAPI" width="100%" height="620" style="border:1px solid #2b2b35;border-radius:4px;background:#0c0c0f;" loading="lazy"></iframe>

[ Abrir el visor a pantalla completa ↗ ](openapi/viewer.html){target="_blank"}

El visor carga `openapi.yaml` directamente, sin dependencias externas (`validatorUrl` desactivado).
Con **Try it out** se envían peticiones reales a la URL base seleccionada; por defecto está la de
producción, así que las pruebas de escritura (registro, favoritos) afectan al archivo publicado.
Para ensayar sin tocar producción, cambia el servidor en el desplegable o usa `curl` contra
`http://localhost/api` (ver §8).

## 3. Índice de endpoints

| # | Método | Ruta | Sesión | Cubo de límite | Resumen |
|---|---|---|---|---|---|
| 1 | `GET` | `/api` | No | lectura | Índice de endpoints y versión |
| 2 | `GET` | `/api/salud` | No | lectura | Healthcheck de API y base de datos (`200`/`503`) |
| 3 | `GET` | `/api/categorias` | No | lectura | Secciones con número de piezas |
| 4 | `GET` | `/api/items` | No | lectura | Catálogo filtrable y paginado |
| 5 | `GET` | `/api/items/{slug}` | No | lectura | Ficha completa con etiquetas |
| 6 | `GET` | `/api/busqueda?q=` | No | lectura | Búsqueda por relevancia (alias de `/items`) |
| 7 | `GET` | `/api/etiquetas` | No | lectura | Etiquetas con recuento |
| 8 | `GET` | `/api/estadisticas` | No | lectura | Totales y desgloses |
| 9 | `POST` | `/api/auth/registro` | No | **auth** | Crear cuenta → `{token, usuario}` |
| 10 | `POST` | `/api/auth/login` | No | **auth** | Iniciar sesión → `{token, usuario}` |
| 11 | `GET` | `/api/auth/me` | Sí | lectura | Cuenta autenticada |
| 12 | `GET` | `/api/favoritos` | Sí | lectura | Favoritos del usuario |
| 13 | `POST` | `/api/favoritos/{itemId}` | Sí | escritura | Añadir favorito (idempotente) |
| 14 | `DELETE` | `/api/favoritos/{itemId}` | Sí | escritura | Quitar favorito (`204`) |
| 15 | `GET` | `/api/historial` | Sí | lectura | Últimas 50 piezas con progreso |
| 16 | `POST` | `/api/historial/{itemId}` | Sí | escritura | Guardar progreso `0–100` |

### Parámetros de consulta del catálogo (`/api/items` y `/api/busqueda`)

| Parámetro | Tipo | Por defecto | Descripción |
|---|---|---|---|
| `categoria` | string | — | Slug de la sección (`expedientes`, `cinemateca`…) |
| `kind` | enum | — | `documental` · `pelicula` · `video` · `documento` · `leyenda` · `musica` |
| `status` | enum | — | `documentado` · `testimonio` · `leyenda` · `ficcion` · `original` |
| `anio` | integer | — | Año exacto |
| `pais` | string | — | Búsqueda parcial, sin distinguir mayúsculas |
| `tag` | string | — | Slug de etiqueta |
| `q` | string | — | Búsqueda combinada: texto completo + `ILIKE` + trigramas (umbral `TRGM_UMBRAL`, 0.3) |
| `destacadas` | `'true'` o `'1'` | — | Solo piezas destacadas |
| `limite` | integer 1–200 | `60` | Tamaño de página |
| `offset` | integer ≥ 0 | `0` | Desplazamiento |

## 4. Errores

Toda respuesta de error tiene la misma forma:

```json
{ "error": "no_encontrado", "mensaje": "Pieza no encontrada en el archivo." }
```

| HTTP | `error` | Cuándo |
|---|---|---|
| `400` | `datos_invalidos` | Validación fallida (registro, login sin credenciales) |
| `400` | `peticion_invalida` | Cuerpo JSON mal formado o mayor de 100 KB |
| `400` | `id_invalido` | `{itemId}` no es un entero |
| `401` | `credenciales_invalidas` | Login fallido (mensaje genérico) |
| `401` | `sesion_requerida` | Falta el token o ha caducado |
| `403` | `sin_permiso` | Rol insuficiente (reservado a futuras rutas de administración) |
| `404` | `no_encontrado` | Pieza o cuenta inexistente |
| `404` | `ruta_no_encontrada` | Ruta `/api/*` desconocida |
| `409` | `ya_existe` | Usuario o correo duplicados |
| `429` | `demasiadas_peticiones` | Límite de tasa por IP superado (§6) o cuenta bloqueada tras fallos de login (§6) |
| `500` | `error_interno` | Error no controlado (se registra en consola) |
| `503` | — | `/api/salud` con la base de datos caída |

## 5. Autenticación

- **Cómo se envía**: cabecera `Authorization: Bearer <token>`.
- **Cómo se obtiene**: `POST /api/auth/registro` (cuenta nueva, rol `lector`) o
  `POST /api/auth/login` (cuenta existente). Ambos devuelven `{ "token": "…", "usuario": {…} }`.
- **Caducidad**: `JWT_EXPIRES` (por defecto 7 días). Un token caducado produce `401 sesion_requerida`.
- **Roles**: `lector` < `archivista` < `admin`. Los permisos finos (`exigirRol`) están reservados a
  las rutas de administración pendientes.
- **Cuentas**: el registro es público y no pide verificación de correo; el correo sirve como
  identificador alternativo para iniciar sesión.

## 6. Límite de tasa

Por IP del cliente, ventana deslizante de 60 s, **antes** de la autenticación.

| Cubo | Rutas | Límite | Variable |
|---|---|---|---|
| `lectura` | Todo `GET` del catálogo, `/auth/me`, `/salud` y `GET /api` | 60/min | `RATE_LIMIT_LECTURA` |
| `auth` | `POST /auth/login`, `POST /auth/registro` | 10/min | `RATE_LIMIT_AUTH` |
| `escritura` | `POST`/`DELETE` de favoritos e historial | 30/min | `RATE_LIMIT_ESCRITURA` |

- Al superar el límite: **`429`** + `Retry-After` + `RateLimit-Limit`, `RateLimit-Remaining: 0`,
  `RateLimit-Reset`.
- Las respuestas correctas también llevan `RateLimit-Limit` y `RateLimit-Remaining`.
- **Exención**: sin `X-Forwarded-For` (contenedores de la pila, healthchecks, portal) no se limita.
  Solo se aplica lo que entra por Caddy, que antepone la IP real del cliente.
- Detalle y monitorización: `09-seguridad.md` § 9 · prueba manual: `07-api.md` § 8.

### Bloqueo temporal por cuenta (`POST /auth/login`)

Mientras el límite de tasa frena ráfagas por IP, el bloqueo protege **a la cuenta concreta** aunque
los intentos lleguen desde IPs distintas. Módulo `backend/src/bloqueo.js`, estado en PostgreSQL
(`login_lockouts`, migración 004).

| Parámetro | Por defecto | Variable |
|---|---|---|
| Fallos consecutivos permitidos | 5 | `AUTH_MAX_FALLOS` |
| Duración del bloqueo | 15 minutos | `AUTH_BLOQUEO_MIN` |

- Los fallos se cuentan **por cuenta**: `u:<id de users>` para cuentas existentes (`username` y
  `email` comparten contador) y `x:<identificador>` para inexistentes.
- Con el valor por defecto, los **cinco primeros** intentos fallidos responden
  `401 credenciales_invalidas`; ese quinto deja la cuenta bloqueada y **del sexto en adelante** la
  respuesta es `429` + `Retry-After` + `Demasiados intentos fallidos. Reinténtalo en N s.`
- **No se revela qué cuentas existen**: el `401` es idéntico para contraseña incorrecta y cuenta
  inexistente, y el `429` de una cuenta bloqueada es idéntico al de una inexistente que ha agotado
  su cupo. Durante el bloqueo se rechaza todo intento con esa cuenta, aunque la contraseña sea
  correcta.
- Un inicio de sesión correcto borra la fila; un bloqueo vencido se reinicia en el siguiente fallo.
- Sobrevive a reinicios de la API. Desbloqueo manual con SQL en `09-seguridad.md` § 10 ·
  prueba manual en `07-api.md` § 9.

## 7. Ejemplos

### 7.1 Índice y salud

```bash
curl -s https://terror.urukais.com/api | head -c 300
curl -s https://terror.urukais.com/api/salud
```

```json
{ "estado": "ok", "servicio": "archivo-oscuro-api", "version": "1.0.0",
  "base_de_datos": "conectada", "hora": "2026-12-30T10:15:30.000Z" }
```

### 7.2 Catálogo con filtros

```bash
curl -s 'https://terror.urukais.com/api/items?kind=documental&status=testimonio&limite=2'
```

```json
{
  "total": 4, "limite": 2, "offset": 0,
  "items": [
    {
      "id": 1, "slug": "expediente-001-el-hotel-del-cerro",
      "title": "Expediente 001 · El Hotel del Cerro",
      "subtitle": "Cuarenta y siete habitaciones y ninguna ventana al exterior",
      "kind": "documental", "year": 2021, "country": "España",
      "duration_minutes": 48, "status": "testimonio", "classification": "16+",
      "content_url": null, "featured": true,
      "category": { "slug": "expedientes", "name": "Expedientes" },
      "tags": [ { "slug": "desapariciones", "name": "Desapariciones" } ],
      "created_at": "2026-12-30T00:00:00.000Z"
    }
  ]
}
```

### 7.3 Búsqueda con errata

```bash
curl -s 'https://terror.urukais.com/api/busqueda?q=Nosferta'
```

Con la migración 003 aplicada, cada resultado incluye `similitud` (0–1):

```json
{ "total": 1, "limite": 8, "offset": 0,
  "items": [ { "slug": "nosferatu-1922", "title": "Nosferatu, eine Symphonie des Grauens", "similitud": 0.42, "…": "…" } ] }
```

### 7.4 Ficha

```bash
curl -s https://terror.urukais.com/api/items/expediente-001-el-hotel-del-cerro
```

```json
{ "item": { "id": 1, "slug": "expediente-001-el-hotel-del-cerro",
  "title": "Expediente 001 · El Hotel del Cerro", "…": "…",
  "category": { "slug": "expedientes", "name": "Expedientes" },
  "tags": [ { "slug": "desapariciones", "name": "Desapariciones" },
            { "slug": "hotel", "name": "Hotel" } ] } }
```

### 7.5 Registro e inicio de sesión

```bash
curl -s -X POST https://terror.urukais.com/api/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"username":"admin","password":"Urukais#2026"}'
```

```json
{ "token": "eyJhbGciOiJIUzI1NiIs…",
  "usuario": { "id": 1, "username": "admin", "email": "admin@terror.urukais.com", "role": "archivista" } }
```

### 7.6 Área personal (con token)

```bash
TOKEN=$(curl -s -X POST https://terror.urukais.com/api/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"username":"admin","password":"…"}' | python3 -c 'import sys,json;print(json.load(sys.stdin)["token"])')

curl -s https://terror.urukais.com/api/auth/me -H "Authorization: Bearer $TOKEN"
curl -s -X POST https://terror.urukais.com/api/favoritos/1 -H "Authorization: Bearer $TOKEN"
curl -s -X POST https://terror.urukais.com/api/historial/1 \
  -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' -d '{"progreso":42}'
curl -s https://terror.urukais.com/api/favoritos -H "Authorization: Bearer $TOKEN"
```

```json
{ "ok": true, "item_id": 1 }
{ "ok": true, "item_id": 1, "progreso": 42, "actualizado_en": "2026-12-30T10:00:00.000Z" }
{ "total": 1, "items": [ { "id": 1, "slug": "expediente-001-el-hotel-del-cerro", "guardado_en": "2026-12-30T09:00:00.000Z", "…": "…" } ] }
```

### 7.7 Estadísticas

```bash
curl -s https://terror.urukais.com/api/estadisticas
```

```json
{ "piezas": 20, "categorias": 6, "etiquetas": 46, "usuarios": 1,
  "por_categoria": [ { "slug": "expedientes", "name": "Expedientes", "piezas": 4 } ],
  "por_estado": [ { "status": "ficcion", "piezas": 8 } ],
  "por_tipo": [ { "kind": "pelicula", "piezas": 6 } ] }
```

### 7.8 Errores y `429`

```bash
# 404
curl -s -i https://terror.urukais.com/api/items/no-existe | head -1        # HTTP/2 404

# 429: la 11.ª petición de login en el mismo minuto
for i in $(seq 1 11); do
  curl -s -o /dev/null -w '%{http_code} ' -X POST https://terror.urukais.com/api/auth/login \
    -H 'Content-Type: application/json' -d '{"username":"admin","password":"mala"}'
done; echo
# → 401 401 … 401 429   (10×401 y luego 429)
```

```bash
curl -s -i -X POST https://terror.urukais.com/api/auth/login \
  -H 'Content-Type: application/json' -d '{"username":"admin","password":"mala"}' | grep -i -E '^(HTTP|retry-after|ratelimit)'
```

```http
HTTP/2 429
retry-after: 60
ratelimit-limit: 10
ratelimit-remaining: 0
ratelimit-reset: 60
```

```json
{ "error": "demasiadas_peticiones",
  "mensaje": "Demasiadas peticiones: el límite es 10 por minuto en esta ruta. Reinténtalo en 43 s." }
```

Bloqueo por cuenta (5 fallos consecutivos con la misma cuenta; del 6.º en adelante):

```bash
for i in $(seq 1 6); do
  curl -s -o /dev/null -w '%{http_code} ' -X POST http://localhost/api/auth/login \
    -H 'Content-Type: application/json' -d '{"username":"admin","password":"mala"}'
done; echo        # → 401 401 401 401 401 429
```

```http
HTTP/2 429
retry-after: 900
```

```json
{ "error": "demasiadas_peticiones", "mensaje": "Demasiados intentos fallidos. Reinténtalo en 900 s." }
```

## 8. Mantener el contrato actualizado

El contrato y el código pueden divergir en cuanto se añade un endpoint a mano. Este es el
procedimiento para que eso no ocurra:

1. **Cambia el código** en `backend/src/routes/*.js` (o en `server.js`).
2. **Actualiza el contrato** en `docs/openapi/openapi.yaml`:
   - ruta nueva → añade la entrada en `paths` con método, `summary`, `tags`, parámetros,
     `requestBody` si lo hay y **todas** las respuestas con su código y ejemplo;
   - campo nuevo en una respuesta → añádelo al esquema correspondiente en `components.schemas`;
   - validación nueva → añade el código de error al esquema `Error` y a la tabla de § 4 de esta página.
   - Si añades una ruta a `/api`, actualiza también el array `endpoints` de `GET /api` en
     `backend/src/server.js` (es el índice que devuelve la propia API).
3. **Valida** antes de publicar:

   ```bash
   python3 scripts/validar-openapi.py
   ```

   El script comprueba: YAML válido, referencias `$ref` internas resolubles, cobertura exacta
   de rutas (ni endpoints sin documentar, ni rutas fantasma), `summary`/`tags`/respuesta 2xx en
   cada operación y parámetros de ruta obligatorios. Ejemplo de salida:

   ```text
   Contrato : docs/openapi/openapi.yaml · OpenAPI 3.1.0
   Operaciones: 16 documentadas · 16 en el backend
   Metaesquema: openapi-spec-validator no instalado (se omite; instala con pip para validación oficial)

   Contrato OpenAPI correcto: cubre el backend y las referencias resuelven.
   ```

   Si algo no cuadra, falla con código 1 y lista los desajustes, por ejemplo
   `ruta real sin documentar: GET /etiquetas`.

4. **Validación oficial (opcional)**: contra el metaesquema de OpenAPI 3.1.

   ```bash
   pip install openapi-spec-validator
   python3 scripts/validar-openapi.py --estricto
   ```

5. **Construye la documentación** para comprobar que la página y el visor se generan:

   ```bash
   mkdocs build --strict
   ```

   El visor no hay que tocarlo: lee `openapi.yaml` en tiempo de carga, así que cualquier cambio
   en el YAML se refleja al publicar.

> El contrato no se genera automáticamente desde el código: se mantiene a mano y se contrasta con
> `scripts/validar-openapi.py`. Ese script es la red de seguridad; ejecútalo en cada cambio de API
> (idealmente también en CI, ver `.github/workflows/docs.yml`).
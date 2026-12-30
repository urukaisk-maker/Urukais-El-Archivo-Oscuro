# 07 · API

**URUKAIS — El Archivo Oscuro** · Versión 1.0 · 30 de diciembre de 2026

## 1. Convenciones

- **Base**: `/api` (en producción, `https://terror.urukais.com/api`).
- **Formato**: JSON; codificación UTF-8; cuerpos con `Content-Type: application/json`.
- **Errores**: siempre JSON con `{ "error": "<código>", "mensaje": "<texto en español>" }`.
- **Paginación**: `limite` (1–200, por defecto 60) y `offset` (por defecto 0). La respuesta incluye `total`.
- **Autenticación**: cabecera `Authorization: Bearer <token>` en las rutas protegidas.
- **CORS**: orígenes configurables con `CORS_ORIGIN`; vacío = cualquiera (no se usan cookies).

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
| POST | `/api/auth/login` | No | Iniciar sesión `{usuario, password}` → `{token, usuario}` |
| GET | `/api/auth/me` | Sí | Datos de la cuenta autenticada |
| GET | `/api/favoritos` | Sí | Lista de favoritos del usuario |
| POST | `/api/favoritos/:itemId` | Sí | Añadir favorito (idempotente) |
| DELETE | `/api/favoritos/:itemId` | Sí | Quitar favorito (`204`) |
| GET | `/api/historial` | Sí | Últimas 50 piezas consultadas con progreso |
| POST | `/api/historial/:itemId` | Sí | Guardar progreso `{progreso: 0-100}` |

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
| 401 | `credenciales_invalidas` | Login fallido (mensaje genérico) |
| 401 | `sesion_requerida` | Falta o expira el token |
| 403 | `sin_permiso` | Rol insuficiente (reservado a futuras rutas de administración) |
| 404 | `no_encontrado` | Pieza o ruta inexistente |
| 404 | `ruta_no_encontrada` | Ruta `/api/*` desconocida |
| 409 | `ya_existe` | Usuario o correo duplicados |
| 500 | `error_interno` | Error no controlado (se registra en consola) |
| 503 | — | `/api/salud` con la base de datos caída |

## 6. Seguridad de la API

- `helmet` añade cabeceras defensivas; `express.json({ limit: '100kb' })` limita cuerpos.
- Contraseñas con **scrypt** (sal aleatoria de 16 bytes, comparación en tiempo constante).
- Tokens **JWT HS256** firmados con `JWT_SECRET` (caducidad `JWT_EXPIRES`).
- Roles: `lector` < `archivista` < `admin`; los permisos finos se aplican con `exigirRol` (reservado).
- La API solo escucha en la red interna y en `127.0.0.1:3000`; el acceso público es por Caddy.
- Límite de tasa por IP: **pendiente** para la v1.1 (ver 09-seguridad).

## 7. Próximos pasos

- Publicar un contrato OpenAPI 3.1 y una vista `/api/docs` (Swagger UI).
- Añadir limitación de intentos de login (backoff + bloqueo temporal).
- Rutas de administración para `archivista`/`admin` (alta y edición de piezas).
- Exponer `similitud` también en `/api/items` cuando hay `q` (hoy solo en la búsqueda con trigramas).
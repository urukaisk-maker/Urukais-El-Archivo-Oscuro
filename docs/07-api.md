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
| `q` | `hotel cerro` | Texto completo (español) + coincidencia parcial |
| `destacadas` | `true` | Solo piezas destacadas |
| `limite` / `offset` | `60` / `0` | Paginación |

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
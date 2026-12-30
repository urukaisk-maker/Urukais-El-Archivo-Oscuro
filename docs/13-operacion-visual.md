# 13 · Operación visual (Portainer y Dockge)

**URUKAIS — El Archivo Oscuro** · Versión 1.0 · 30 de diciembre de 2026

## 1. Para qué sirven

El proyecto se despliega y mantiene perfectamente desde la terminal (`make up`, `docker compose`, `scripts/backup.sh`).
Portainer y Dockge son **opcionales**: añaden una interfaz web para ver el estado de los contenedores, leer
logs y arrancar/detener servicios sin escribir comandos.

- **Portainer CE** = panel general de Docker: contenedores, imágenes, volúmenes, redes, logs y stacks.
- **Dockge** = gestor específico de stacks de Docker Compose, con editor y botones por stack.
- **VCompose** = editor visual de YAML (opcional, se usa en el navegador).

> ⚠️ Ambos exponen el socket de Docker. **No los publiques en Internet sin autenticación y HTTPS**; lo
> recomendable es dejarlos en `localhost` (o tras una VPN tipo Tailscale/WireGuard).

## 2. Portainer CE

### Instalación

```bash
docker volume create portainer_data

docker run -d \
  --name portainer \
  --restart=always \
  -p 8000:8000 \
  -p 9443:9443 \
  -v /var/run/docker.sock:/var/run/docker.sock \
  -v portainer_data:/data \
  portainer/portainer-ce:lts
```

### Primer acceso

1. Abrir <https://localhost:9443> (aceptar el aviso del certificado autofirmado).
2. Crear el usuario administrador.
3. Elegir el entorno local («Get started» / Docker standalone).

### Qué podrás hacer

| Tarea | Dónde en Portainer |
|---|---|
| Ver estado de `dark-proxy`, `dark-web`, `dark-api`, `dark-db`… | *Containers* |
| Leer logs sin terminal | *Containers → botón Logs* |
| Ver volúmenes (`pgdata`, `caddy_data`…) | *Volumes* |
| Reiniciar o detener un servicio | *Containers → Restart / Stop* |
| Desplegar el stack completo | *Stacks → Add stack* |

### Desplegar el stack desde Portainer (opcional)

*Stacks → Add stack → Repository*:

- **Repository URL**: `https://github.com/urukaisk-maker/Urukais-El-Archivo-Oscuro`
- **Branch**: `master` (o la rama que corresponda)
- **Compose path**: `docker-compose.yml`
- **Variables de entorno**: las de `.env.example` — como mínimo `POSTGRES_PASSWORD`, `JWT_SECRET`,
  `POSTGRES_USER`, `POSTGRES_DB` (Portainer permite subir un archivo `.env` o rellenar los campos).

Al desplegarlo desde aquí, el proyecto Docker se llamará `archivo-oscuro` (el `name` del compose). No
mezcles despliegues duplicados: si el stack ya está levantado por `make up`, deténlo antes
(`make down`) para evitar conflictos de nombres.

## 3. Dockge

### Instalación (comandos oficiales)

```bash
sudo mkdir -p /opt/stacks /opt/dockge
cd /opt/dockge

curl https://raw.githubusercontent.com/louislam/dockge/master/compose.yaml --output compose.yaml
sudo docker compose up -d
```

Dockge queda en <http://localhost:5001>.

### Usar Dockge con este proyecto

Dockge busca los stacks en `/opt/stacks/<nombre>/compose.yaml`. Como nuestro `docker-compose.yml` usa rutas
relativas (`./frontend`, `./backend`, `./proxy`, `./media`, `./docs`), el stack debe vivir junto a todo el
repositorio:

```bash
# 1) Detener el stack si está levantado
make down

# 2) Copiar el proyecto completo al directorio de stacks de Dockge
sudo cp -r /ruta/a/Urukais-El-Archivo-Oscuro /opt/stacks/urukais
sudo cp /opt/stacks/urukais/docker-compose.yml /opt/stacks/urukais/compose.yaml
sudo cp /opt/stacks/urukais/.env.example /opt/stacks/urukais/.env   # y editar secretos
sudo chown -R "$USER":"$USER" /opt/stacks/urukais

# 3) En Dockge: menú superior derecho → «Scan Stacks Folder»
```

El stack **urukais** aparecerá en la lista con sus botones: **Start, Stop, Restart**, ver logs, abrir
terminal y editar el `compose.yaml`. A partir de ahí puedes gestionarlo desde Dockge o desde el Makefile,
pero no a la vez sin detenerlo primero.

Otros detalles útiles:

- Dockge convierte comandos `docker run` en `compose.yaml` automáticamente.
- Actualizar Dockge: `cd /opt/dockge && sudo docker compose pull && sudo docker compose up -d`.
- Para cambiar el directorio de stacks: variable `DOCKGE_STACKS_DIR` y montaje con **la misma ruta en
  host y contenedor** (`/opt/stacks:/opt/stacks`).

## 4. VCompose (opcional)

Editor visual de `docker-compose.yml` en el navegador (arrastrar servicios y dependencias; genera el YAML).
Resulta útil para **dibujar y entender** la arquitectura del archivo, pero para este proyecto el
`docker-compose.yml` ya está escrito, comentado y versionado: úsalo como herramienta de consulta o para
probar cambios antes de llevarlos al repositorio.

## 5. Recomendación para este proyecto

| Necesidad | Herramienta recomendada |
|---|---|
| Desplegar por primera vez en Garuda | Terminal: `cp .env.example .env && make up` |
| Actualizar | `git pull && docker compose up -d --build` |
| Copias de seguridad | `./scripts/backup.sh` |
| Ver logs y estado en cualquier momento | Portainer (panel general) |
| Arrancar/parar el stack con un clic | Dockge (si lo adoptas en `/opt/stacks/urukais`) |
| Publicar los paneles | Solo en localhost o tras VPN; si se exponen, con HTTPS y contraseña fuerte |

Ninguna de estas herramientas sustituye a los scripts ni al expediente técnico: son una capa de
supervisión cómoda, no una pieza obligatoria del sistema.
## 6. Banco de imágenes del portal

Todas las imágenes del portal son **propias del archivo** (generadas para URUKAIS, sin material de terceros
ni marcas de agua) y viven en `frontend/public/img/`. Se sirven desde `dark-web` (nginx) con caché larga.

| Uso | Ruta | Tamaño / peso | Estado |
|---|---|---|---|
| Portada rotativa (3 capas) | `img/hero-archivo.jpg`, `img/hero-2.jpg`, `img/hero-3.jpg` | 1672×941 · 245–310 KB | 3 de 3 |
| Banners de sección (6) | `img/secciones/<slug>.jpg` | 1672×941 · 185–271 KB | 6 de 6 |
| Carátulas por pieza | `img/piezas/<slug>.jpg` + `manifiesto.json` | 1672×941 · 153–325 KB | 20 de 20 |
| Portada social (OG/Twitter) | `img/og-cover.jpg` | 1672×941 · 296 KB | 1 de 1 |

El banco completo ronda los **7 MB** y se sirve estático desde `dark-web` (nginx) con caché larga. La
portada social (`og-cover.jpg`) es la única que lleva tipografía —el wordmark *URUKAIS* en la esquina
inferior derecha— porque su uso es Open Graph/Twitter (`og:image` y `twitter:image` en `index.html`);
el resto del banco va sin texto para que los recortes responsivos nunca corten letras.

### Portada rotativa

`index.html` pinta tres capas (`.hero-fondo-1/2/3`) y CSS las funde en un ciclo de 36 s
(`@keyframes ciclo-portada`: entra en 5 %, visible hasta el 33 %, se apaga en el 38 %), con
`animation-delay` escalonado de 12 s y la respiración lenta (`respirar`) encima. Con
`prefers-reduced-motion` se queda solo la primera portada y sin animación.

### Banners de sección

Cada `<section id="…">` lleva delante un `.seccion-banner` con la imagen en la variable CSS
`--imagen` (`style="--imagen: url('img/secciones/<slug>.jpg')"`). Un degradado y una textura de líneas
lo funden con el fondo del portal; el banner se oculta en pantallas muy estrechas si molesta
(`clamp(170px, 24vw, 300px)` de alto).

### Carátulas por pieza

`app.js` lee `img/piezas/manifiesto.json` al arrancar (`cargarCaratulas()`), guarda los slugs en el
conjunto `CARATULAS` y, si la pieza está en la lista, añade la clase `con-imagen` y la variable
`--imagen: url('img/piezas/<slug>.jpg')` tanto en la **tarjeta** como en la **ficha**. Las piezas sin
carátula siguen usando el fondo por categoría de siempre. Para añadir una carátula basta con:

1. Copiar el archivo como `frontend/public/img/piezas/<slug>.jpg` (el slug exacto del catálogo).
2. Añadir el slug al array `piezas` de `img/piezas/manifiesto.json`.
3. Nada más: ni HTML ni CSS ni backend. Si se elimina la imagen, el manifiesto deja de listarla y el
   portal vuelve al fondo de categoría sin romperse.

Las 20 piezas del catálogo tienen ya su carátula (una por slug, verificado contra `catalogo.json`).

### Convenciones para imágenes nuevas

- 16:9 (1672×941 o superior), JPEG optimizado (~200–330 KB), oscuro y cinematográfico, **sin texto**.
- Nombres: `img/hero-<n>.jpg` (portadas), `img/secciones/<slug>.jpg` (secciones) y
  `img/piezas/<slug>.jpg` (carátulas, con el slug del catálogo).
- Una portada nueva requiere tocar `index.html` (una capa más) y `estilos.css` (delay y variable de la
  capa). Un banner nuevo es solo copiar el archivo si el id de la sección ya existe.

## 7. Servicios opcionales de operación: Seerr, Jellystat y Uptime Kuma

Los tres viven bajo perfiles propios en `docker-compose.yml`, **no arrancan con la pila principal** y
solo exponen su puerto en `127.0.0.1`. Cada uno tiene su volumen persistente para conservar la
configuración entre reinicios.

| Servicio | Perfil | Contenedor | Puerto local | Volumen | Función |
|---|---|---|---|---|---|
| **Seerr** | `solicitudes` | `dark-seerr` | `127.0.0.1:5055` | `seerr_config` → `/app/config` | Solicitudes de contenido con aprobación |
| **Jellystat** (+ su Postgres) | `estadisticas` | `dark-jellystat`, `dark-jellystat-db` | `127.0.0.1:3000` | `jellystat_pgdata`, `jellystat_backup` | Estadísticas de visionado |
| **Uptime Kuma** | `monitorizacion` | `dark-monitor` | `127.0.0.1:3001` | `uptime_kuma` → `/app/data` | Monitorización de servicios |

```bash
make up-solicitudes      # docker compose --profile solicitudes up -d   → Jellyfin + Seerr
make up-estadisticas     # docker compose --profile estadisticas up -d  → Jellystat + su BD
make up-monitorizacion   # docker compose --profile monitorizacion up -d → Uptime Kuma
```

> **Orden recomendado**: Jellyfin tiene que estar levantado al menos una vez para generar su clave de API
> (Dashboard → *Users* → tu usuario → *API Keys* → **+**). Uptime Kuma no depende de Jellyfin, pero sus
> monitores solo estarán en verde cuando los servicios estén accesibles.

### 7.1 Seerr (perfil `solicitudes`)

1. Levanta el perfil: `make up-solicitudes` (arranca Jellyfin y Seerr; Seerr espera a que Jellyfin esté
   iniciado con `depends_on: condition: service_started`).
2. Abre <http://localhost:5055> y completa el asistente inicial: crea la cuenta de administrador y elige
   **Jellyfin** como proveedor.
3. Introduce la **URL interna de Jellyfin** (`http://jellyfin:8096`; en la red `red_archivo` el servicio
   se llama `jellyfin`) y una **clave de API** generada en Jellyfin (*Dashboard → Users → tu usuario →
   API Keys → +*, por ejemplo `seerr`).
4. Comprueba que Seerr detecta la biblioteca y muestra las películas disponibles.
5. Crea un usuario normal (sin permisos de administrador) y, desde esa cuenta, solicita una película: la
   solicitud aparece en el panel de aprobación de Seerr; al aprobarla se envía a Jellyfin o se marca como
   disponible.
6. La configuración queda en el volumen `seerr_config`; el healthcheck consulta
   `/api/v1/settings/public`.

### 7.2 Jellystat (perfil `estadisticas`)

1. Levanta el perfil: `make up-estadisticas` (arranca `dark-jellystat-db` y `dark-jellystat`; Jellystat
   espera a que su PostgreSQL esté `healthy`).
2. Antes de activarlo, define en `.env` `JELLYSTAT_DB_PASSWORD` y `JELLYSTAT_JWT_SECRET` (valores
   aleatorios: `openssl rand -hex 24` y `openssl rand -hex 48`). La conexión a su Postgres es interna y sin
   TLS (`POSTGRES_SSL_ENABLED=false`).
3. Abre <http://localhost:3000>, crea la cuenta de administrador y entra en *Settings*: introduce la
   **URL interna de Jellyfin** (`http://jellyfin:8096`) y la **clave de API** de Jellyfin (clave `jellystat`).
   Esta configuración se hace desde la interfaz, no en el Compose, para no guardar secretos en el repo.
4. Métricas que ofrece: visionados por usuario, tiempo de reproducción, películas más vistas, tasas de
   finalización, historial de sesiones y monitorización de reproducciones en curso.
5. Para probarlo: visiona unos minutos de una película en Jellyfin, espera a que Jellystat sincronice
   (puedes forzar *Sync library* / refrescar el panel) y comprueba que el visionado aparece y que los logs
   del contenedor no muestran errores de conexión. Las copias/exportaciones van a `jellystat_backup`.

### 7.3 Uptime Kuma (perfil `monitorizacion`)

1. Levanta el perfil: `make up-monitorizacion` y abre <http://localhost:3001>; crea la cuenta de
   administrador.
2. Crea un monitor por servicio (intervalo **60 s**, timeout **10 s**, reintentos 3):

   | Monitor | Tipo | URL / destino interno | Nota |
   |---|---|---|---|
   | Proxy (portada) | HTTP(s) | `http://proxy/` | Comprueba la puerta de entrada |
   | Portal estático | HTTP | `http://web/` | Raíz servida por nginx |
   | API | HTTP | `http://api:3000/api/salud` | Endpoint de salud |
   | Base de datos | TCP | `db:5432` | Puerto PostgreSQL |
   | Jellyfin | HTTP | `http://jellyfin:8096/health` | Solo con el perfil `media` activo |
   | Documentación | HTTP | `http://docs:8000/` | Solo con el perfil `docs` activo |

3. Configura alertas (Telegram, correo, webhook…) en *Settings → Notifications* y, si quieres, una página
   de estado pública. El panel muestra el estado global y el historial de cada monitor.
4. Prueba de caída: detén un servicio (`docker compose stop api`), espera un ciclo y comprueba que el
   monitor pasa a rojo y llega la notificación; vuelve a levantarlo y verás el verde de nuevo.

### 7.4 Publicar estos servicios (opcional)

Por defecto solo escuchan en `127.0.0.1`. Si quieres exponerlos por HTTPS, crea subdominios propios
(`solicitudes.urukais.com`, `estadisticas.urukais.com`, `estado.urukais.com`), añade sus bloques a
`proxy/Caddyfile` (mismo patrón que `docs.urukais.com` y `media.urukais.com`) y usa contraseñas fuertes:
estos paneles no llevan autenticación adicional de la pila. No los publiques sin HTTPS.

### 7.5 Observabilidad: métricas con Prometheus y Grafana (perfil `observability`)

Sirve para ver, sin abrir los logs, cuántas peticiones recibe la API, por qué rutas, con qué código de
respuesta, cuántos `429` lleva y cuánto tiempo lleva levantada.

1. Levanta el perfil: `make up-observabilidad` (`docker compose --profile observability up -d`).
   Arrancan `dark-prometheus` y `dark-grafana`; `docker compose ps` los lista.
2. Comprueba que la API expone métricas (desde el servidor):

   ```bash
   curl -s http://127.0.0.1:3000/metrics | head
   # archivo_peticiones_total{metodo="GET",ruta="/api/items"} 12
   # archivo_api_arranque_segundos 3600.4
   ```

   Prometheus las scrapea cada 15 s en `api:3000/metrics` según `observability/prometheus.yml`. Verifica
   que el target está arriba: `docker compose logs prometheus | grep -i error` (debe quedar vacío) y en
   <http://localhost:3002> → *Explore* → busca `archivo_peticiones_total`.
3. La interfaz va en **español** (`GF_USERS_DEFAULT_LANGUAGE=es-ES`) y la portada es el panel del archivo
   (`GF_DASHBOARDS_DEFAULT_HOME_DASHBOARD_PATH`), no la bienvenida en inglés. Si algún día se ve en
   inglés, avatar → *Profile* → *Preferences* → *Language* → **Español** (la preferencia del usuario manda
   sobre el valor por defecto) y recarga con Ctrl+F5.
   Abre <http://localhost:3002> y entra con `GRAFANA_ADMIN_USER` / `GRAFANA_ADMIN_PASSWORD` de `.env`.
   Si tu `.env` no tiene esas variables, valen las del Compose: `admin` / `cambia-esta-clave-de-grafana`.
   **Ojo**: Grafana solo usa esa contraseña al crear el usuario la primera vez. Si ya levantaste el
   contenedor una vez, cambiar el `.env` no cambia la clave guardada: cámbiala desde la interfaz
   (avatar → *Profile* → *Change password*) o con

   ```bash
   docker compose exec grafana grafana cli admin reset-admin-password "NuevaClaveLarga"
   ```
4. El panel **«URUKAIS · API del archivo»** se aprovisiona solo desde
   `observability/grafana/dashboards/archivo-api.json` (datasource `Prometheus` →
   `http://prometheus:9090`, todo por la red interna). Contiene peticiones por segundo por ruta,
   respuestas por clase de estado (`2xx`/`4xx`/`5xx`), rechazos `429` de la última hora y uptime de la API.
5. Para probarlo: navega por el portal, entra, haz un par de peticiones y refresca el panel; la gráfica
   de peticiones sube y `archivo_peticiones_total` crece. Los contadores son **en memoria**: se reinician
   al reiniciar el contenedor `dark-api` (las series sí quedan en el volumen `prometheus_data`, 15 días).
6. Apagarlo: `docker compose --profile observability down` (conserva `prometheus_data` y `grafana_data`).

### 7.6 Inspector de base de datos (perfil `dev`)

Un cliente de base de datos para mirar y corregir datos a mano (tablas `items`, `users`, `favorites`,
`watch_history`, `login_lockouts`…). No es una pieza del portal: es una herramienta de desarrollo.

1. Levanta el perfil: `make up-dev` (`docker compose --profile dev up -d`) y abre
   <http://localhost:8081>.
2. En Adminer elige el sistema **PostgreSQL**, servidor `db` (nombre interno de `dark-db`), usuario
   `archivo` (`POSTGRES_USER` de `.env`) y la contraseña de `POSTGRES_PASSWORD`; base de datos
   `archivo_oscuro`.
3. Solo escucha en `127.0.0.1` y no tiene bloque en `proxy/Caddyfile`: no es accesible desde fuera.
   Si algún día quisieras usarlo desde otro equipo, abre un túnel SSH
   (`ssh -L 8081:127.0.0.1:8081 usuario@servidor`) en vez de publicarlo.
4. No guarda estado propio (no tiene volumen): apagarlo no pierde nada.
5. Para terminar, apágalo: `docker compose --profile dev down` (o `docker compose stop dark-adminer`).

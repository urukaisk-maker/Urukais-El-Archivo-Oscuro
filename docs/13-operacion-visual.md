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

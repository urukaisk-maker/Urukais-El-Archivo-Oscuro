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
# 10 · Despliegue

**URUKAIS — El Archivo Oscuro** · Versión 1.0 · 30 de diciembre de 2026

## 1. Requisitos del servidor

| Elemento | Mínimo | Recomendado |
|---|---|---|
| Sistema operativo | Linux Garuda (cualquier derivada de Arch) | Linux Garuda actualizada |
| Docker Engine | 24+ | 26+ |
| Docker Compose | plugin v2 (`docker compose`) | v2.29+ |
| CPU | 2 núcleos | 4 núcleos |
| RAM | 4 GB | 8 GB |
| Disco | 20 GB libres | 100 GB+ SSD (mediateca) |
| Red | IP pública o DDNS | IP fija, 100 Mbps |

## 2. Preparación del servidor (Garuda)

```bash
# 1) Instalar Docker y el plugin de Compose
sudo pacman -Syu docker docker-compose

# 2) Habilitar y arrancar Docker
sudo systemctl enable --now docker

# 3) Añadir el usuario al grupo docker (opcional, evita sudo)
sudo usermod -aG docker "$USER"   # cerrar sesión y volver a entrar (o ejecutar: newgrp docker)

# 4) Firewall: solo web
sudo pacman -S ufw
sudo ufw allow 80,443/tcp
sudo ufw enable
```

> **Si aparece** `permission denied while trying to connect to the docker API at unix:///var/run/docker.sock`:
> tu usuario aún no está en el grupo `docker` (los grupos se aplican al iniciar sesión) o el servicio está
> parado. Ejecuta `newgrp docker` y `sudo systemctl enable --now docker`, o lanza `make doctor` para que el
> diagnóstico te lo indique.

## 3. DNS

| Registro | Nombre | Tipo | Valor |
|---|---|---|---|
| A | `terror` | A | IP pública del servidor |
| A (opcional) | `docs` | A | Misma IP (si se publica la documentación) |
| A (opcional) | `media` | A | Misma IP (si se publica Jellyfin) |

Comprueba la propagación antes de levantar Caddy:

```bash
dig +short terror.urukais.com
```

> **Si el dominio no resuelve**: el registro `A` de `terror` ha desaparecido o tu IP pública ha
> cambiado. Compruébalo con `dig +short terror.urukais.com @1.1.1.1` y `curl -s https://ifconfig.me`:
> si el DNS devuelve una IP distinta (o nada), corrige el registro en el panel del DNS.

### DNS dinámico (IP de operadora)

El dominio `urukais.com` usa la zona DNS de **OVHcloud** (`ns200.anycast.me` / `dns200.anycast.me`).
Si tu operadora cambia la IP pública, el portal deja de resolver hasta que actualizas el registro.
La solución es un **DynHost** de OVH + el script del repositorio:

1. OVHcloud → *Web Cloud* → *Dominios* → `urukais.com` → pestaña **DynHost**:
   - *Gestionar acceso* → crear usuario (sufijo, subdominio `terror`, contraseña).
   - *Añadir un DynHost* → subdominio `terror` → IP destino: tu IP pública actual
     (OVH lo guarda como registro `A` con TTL 60).
2. Pon las credenciales en `.env`:

   ```bash
   DYNDNS_HOSTNAME=terror.urukais.com
   DYNDNS_USER=...
   DYNDNS_PASSWORD=...
   ```

3. Prueba a mano:

   ```bash
   make ddns          # actualiza solo si la IP ha cambiado
   make ddns-f        # fuerza la actualización
   dig +short terror.urukais.com
   ```

4. Prográmalo con cron cada 15 minutos:

   ```cron
   */15 * * * * /ruta/al/repo/scripts/ddns-ovh.sh >> /var/log/ddns-ovh.log 2>&1
   ```

`scripts/ddns-ovh.sh` averigua la IP pública (`ifconfig.me`, `ipify.org`, `ident.me` o `myip.opendns.com`),
la compara con lo que hay en el DNS y solo llama a OVH si ha cambiado (`good` / `nochg`).
## 4. Instalación del proyecto

=== "Producción (terror.urukais.com)"

    ```bash
    # 1) Clonar el repositorio
    git clone https://github.com/urukaisk-maker/Urukais-El-Archivo-Oscuro.git
    cd Urukais-El-Archivo-Oscuro

    # 2) Configurar entorno
    cp .env.example .env
    nano .env          # SITE_ADDRESS=terror.urukais.com · ACME_EMAIL · contraseñas · JWT_SECRET

    # 3) Levantar la pila completa (construye las imágenes)
    make up
    # equivale a: docker compose up -d --build

    # 4) Comprobar estado
    make ps
    make salud         # curl http://127.0.0.1:3000/api/salud
    ```

    Caddy pedirá el certificado a Let's Encrypt en el primer arranque; el DNS de `terror.urukais.com` debe
    apuntar ya al servidor (ver § 3).

=== "Local (sin dominio)"

    ```bash
    # 1) Clonar el repositorio
    git clone https://github.com/urukaisk-maker/Urukais-El-Archivo-Oscuro.git
    cd Urukais-El-Archivo-Oscuro

    # 2) Configurar entorno
    cp .env.example .env
    nano .env          # SITE_ADDRESS=:80  ·  SITE_PUBLIC_URL=http://localhost
                       # ACME_EMAIL no se usa en local

    # 3) Levantar la pila completa
    make up

    # 4) Comprobar estado
    make ps
    curl -s http://localhost/api/salud
    # Portal: http://localhost  ·  API: http://localhost:3000/api/salud
    ```

    Caddy sirve HTTP plano (sin certificados) mientras `SITE_ADDRESS` empiece por `:`. Los puertos 80 y
    443 deben estar libres.

## 5. Salud de los contenedores y límites de recursos

Cada servicio declara su `healthcheck` y sus límites de CPU y memoria en `docker-compose.yml`:

| Servicio | Comprobación de salud | CPU | Memoria |
|---|---|---|---|
| `dark-db` · PostgreSQL 16 | `pg_isready -U $POSTGRES_USER -d $POSTGRES_DB` cada 10 s (5 reintentos, gracia 10 s) | 1.0 | 512M |
| `dark-api` · Node | `GET /api/salud` cada 15 s (3 reintentos, gracia 15 s) | 0.5 | 256M |
| `dark-web` · nginx | portada `http://127.0.0.1/` cada 30 s (3 reintentos, gracia 10 s) | 0.25 | 128M |
| `dark-proxy` · Caddy | — | 0.25 | 128M |
| `dark-media` · Jellyfin | — | 2.0 | 2G |
| `dark-docs` · MkDocs | — | 0.25 | 256M |

Puntos clave:

- **Orden de arranque**: `dark-api` espera a que `dark-db` esté `healthy`
  (`depends_on: dark-db: condition: service_healthy`), no solo a que el contenedor arranque. La
  comprobación de `dark-db` usa las variables `POSTGRES_USER` y `POSTGRES_DB` del propio contenedor,
  no valores fijos.
- **`dark-api`** solo queda `healthy` cuando `/api/salud` responde; como ese endpoint exige conexión a
  la base de datos, un fallo de PostgreSQL se refleja en el estado de la API.
- **Límites**: `deploy.resources.limits` (cpus y memory) lo respeta Docker Compose v2 (≥ 2.20) en local
  y se convierte en límites reales del contenedor. Si tu versión fuera anterior, sustituye cada bloque
  `deploy` por las claves directas de servicio (`cpus:` y `mem_limit:`), por ejemplo `cpus: "0.5"` y
  `mem_limit: 256M`.
- **Jellyfin** es el más pesado porque transcodifica vídeo: 2 CPU y 2 GB por defecto. Con menos de
  16 GB de RAM, baja a `JELLYFIN_CPUS=1.5` y `JELLYFIN_MEMORY=1.5G` en `.env` (el compose lee esas
  variables). Deja siempre al menos 2 GB libres para el sistema.

Comprobarlo:

```bash
make down && make up
docker compose ps                                              # dark-db healthy antes de dark-api
docker inspect dark-db --format '{{.State.Health.Status}}'    # healthy
docker stats --no-stream                                       # consumo real frente a los límites
```

En Portainer, la ficha de cada contenedor muestra el estado de salud y la pestaña de estadísticas enseña
los límites aplicados. Si un contenedor intenta superarlos, Docker lo frena en lugar de dejar que consuma
toda la memoria del sistema.

## 6. Verificación


```bash
# Portal por HTTPS (esperado: 200)
curl -I https://terror.urukais.com/

# API a través del proxy (esperado: estado ok)
curl -s https://terror.urukais.com/api/salud

# Catálogo
curl -s 'https://terror.urukais.com/api/items?limite=2'
```

En el navegador:

1. Abrir <https://terror.urukais.com> y comprobar el candado de certificado.
2. Recorrer las seis secciones; pulsar una tarjeta y abrir la ficha.
3. Probar el buscador (`/`) y el Modo Noche.
4. Activar la cámara sonora (botón de altavoz) y mover el volumen.

## 7. Primer arranque: tareas posteriores

### Cambiar la contraseña de `admin`

Sigue el procedimiento de [09 · Seguridad](09-seguridad.md) (§2). Es obligatorio antes de abrir el sitio al
público.

### Cambiar la contraseña de la base de datos después del primer arranque

PostgreSQL **solo aplica `POSTGRES_PASSWORD` cuando inicializa el volumen `pgdata`** por primera vez. Si
cambias la variable en `.env` y haces `docker compose up -d`, la API fallará con
`password authentication failed for user "archivo"`. Dos formas de resolverlo:

```bash
# A) Instalación nueva sin datos propios (recomendado): recrear el volumen
docker compose down -v && make up

# B) Conservar los datos: cambiar la contraseña dentro de la base de datos
docker compose exec db psql -U archivo -d archivo_oscuro \
  -c "ALTER USER archivo WITH PASSWORD 'TU-NUEVA-CLAVE';"
docker compose up -d        # recrea la API con la nueva variable
```

### Crear la mediateca y las bibliotecas de Jellyfin (opcional)

```bash
make up-media          # levanta Jellyfin en 127.0.0.1:8096
```

1. Abrir <http://localhost:8096> y completar el asistente (idioma español, usuario administrador).
2. Crear bibliotecas sobre `/media/peliculas`, `/media/documentales`, `/media/videos`, `/media/musica`,
   `/media/imagenes`.
3. Copiar el material audiovisual a `./media/...` con los nombres recomendados (ver 08 · Multimedia).
4. Si se quiere publicar en `media.urukais.com`, descomenta el bloque correspondiente en `proxy/Caddyfile`
   y recarga Caddy (`docker compose restart proxy`).
5. Si se sirve bajo subruta `/jf/`, fija en Jellyfin *Ajustes de red → URL base: /jf*.

### Publicar la documentación

```bash
make up-docs           # MkDocs en http://localhost:8000 (o DOCS_PORT si el 8000 está ocupado)
```

La documentación **ya está publicada** en GitHub Pages con cada push a `master`:
<https://urukais.com/Urukais-El-Archivo-Oscuro/> (el flujo `.github/workflows/docs.yml` construye el sitio con
`mkdocs build --strict` y lo despliega).

Para tenerla además en su propio subdominio `docs.urukais.com`, crea el registro DNS `CNAME docs → urukaisk-maker.github.io`
(o el que uses) y descomenta el bloque de documentación en `proxy/Caddyfile`; después reinicia `proxy`.

**Activar GitHub Pages (una sola vez)**: en el repositorio, *Settings → Pages → Build and deployment* →
*Source* = **GitHub Actions**, y guardar. Después, *Actions → Documentación (MkDocs → GitHub Pages)* →
*Re-run jobs*. El flujo lo comprueba antes de publicar: si Pages no está activado, falla con

```
::error::GitHub Pages no está activado en este repositorio.
::error::Ve a Settings -> Pages -> Build and deployment -> Source: «GitHub Actions» y vuelve a lanzar este flujo.
```

y no llega a la publicación. Mientras tanto, la documentación se sirve en local con `make up-docs`
(`http://localhost:${DOCS_PORT:-8000}/`).

## 8. Pruebas locales sin dominio

La pestaña **Local** de § 4 ya recoge el arranque completo sin dominio. En resumen:

```bash
# En .env:  SITE_ADDRESS=:80
docker compose up -d --build
# Portal: http://localhost  ·  API: http://localhost/api/salud
```

Caddy servirá HTTP plano (sin certificados) mientras `SITE_ADDRESS` empiece por `:`. Para pasar después a
producción basta con cambiar `SITE_ADDRESS` y `SITE_PUBLIC_URL` en `.env` y ejecutar
`docker compose up -d --force-recreate proxy`.

## 9. Actualizar el proyecto

```bash
git pull
docker compose pull                 # imágenes oficiales (caddy, postgres, jellyfin…)
docker compose up -d --build        # reconstruye portal y API
make migrar                         # aplica migraciones idempotentes si hay (p. ej. 003 trigramas)
```

### Perfiles opcionales de forma selectiva

Los servicios opcionales no arrancan por defecto: cada uno vive bajo su `profiles` y se levanta solo
cuando lo pides (detalle en `05-docker.md` § 6).

```bash
make up                              # solo pila principal
make up-solicitudes                  # + Seerr (y Jellyfin, su dependencia)
make up-estadisticas                 # + Jellystat y su PostgreSQL
make up-monitorizacion               # + Uptime Kuma
docker compose --profile solicitudes --profile monitorizacion up -d   # varios a la vez
```

Comprobar que nada opcional ha arrancado por accidente:

```bash
docker compose ps                  # sin perfiles activos: proxy, web, api y db (y solo esos)
```

Si cambian las migraciones y hay que reaplicarlas:

```bash
docker compose down -v              # ¡borra la base de datos!
docker compose up -d --build
```

## 10. Subdominios opcionales (Seerr, Jellystat, Uptime Kuma)

Los tres servicios de operación viven en su propio subdominio y a través de Caddy. **Ninguno está
activo por defecto**: los bloques del `proxy/Caddyfile` están comentados y los contenedores solo
arrancan con su perfil de Compose. Mientras no toques nada, lo único publicado es `terror.urukais.com`
(y `docs.urukais.com` / `media.urukais.com` si los descomentaste).

> **Aviso de exposición.** Al descomentar un bloque, Caddy emite certificado de Let's Encrypt y
> sirve esa herramienta en HTTPS sin pedir confirmación: queda accesible desde cualquier parte de
> Internet. Antes de publicarla, comprueba que tiene su propio inicio de sesión con contraseña
> robusta (y 2FA en Uptime Kuma). Si solo la vas a usar desde tu red, no la publiques: abre un túnel
> SSH (`ssh -L 5055:127.0.0.1:5055 usuario@servidor`) y usa `http://localhost:5055`.

| Subdominio | Servicio | Contenedor interno | Perfil y orden | DNS |
|---|---|---|---|---|
| `solicitudes.urukais.com` | Seerr | `seerr:5055` | `solicitudes` · `make up-solicitudes` | A/CNAME → IP del servidor |
| `estadisticas.urukais.com` | Jellystat | `jellystat:3000` | `estadisticas` · `make up-estadisticas` | A/CNAME → IP del servidor |
| `estado.urukais.com` | Uptime Kuma | `uptime-kuma:3001` | `monitorizacion` · `make up-monitorizacion` | A/CNAME → IP del servidor |

Los bloques comentados están al final de `proxy/Caddyfile`, cada uno con su perfil, su nota de DNS
y su nota de seguridad.

### Procedimiento (por subdominio)

1. **DNS**: crea el registro `A` (o `CNAME`) del subdominio hacia la IP del servidor en el panel de
   tu proveedor de dominio. Comprueba que resuelve:

   ```bash
   dig +short solicitudes.urukais.com        # debe devolver la IP del servidor
   ```

2. **Levanta el perfil** y comprueba que el contenedor queda sano:

   ```bash
   make up-solicitudes                      # Seerr + Jellyfin (su dependencia)
   make up-estadisticas                     # Jellystat + su PostgreSQL propio
   make up-monitorizacion                   # Uptime Kuma
   docker compose ps
   ```

3. **Descomenta el bloque** del subdominio en `proxy/Caddyfile` (el de `solicitudes.`, el de
   `estadisticas.` o el de `estado.`). No hace falta tocar el resto del archivo.

4. **Recarga Caddy** (al reconstruir el contenedor se lee el Caddyfile nuevo; los certificados
   siguen en los volúmenes `caddy_data` y `caddy_config`):

   ```bash
   docker compose up -d --force-recreate proxy
   docker compose logs --tail=30 proxy      # busca errores de certificado o de reverse_proxy
   curl -sI https://solicitudes.urukais.com | head -1     # esperado: HTTP/2 200
   ```

   Caddy emite el certificado automáticamente si el DNS ya apunta al servidor y los puertos 80/443
   están abiertos. Si el DNS no está listo, Caddy no consigue certificado y el subdominio no
   responderá por HTTPS hasta que lo esté.

5. **Cierra el círculo de seguridad** en la propia herramienta:

   | Herramienta | Qué hacer en el primer acceso |
   |---|---|
   | Seerr | Al entrar pide crear la cuenta de administrador. Hazlo de inmediato: hasta entonces no hay credenciales. Seerr puede usar además LDAP/`AUTH_…` si lo necesitas. |
   | Jellystat | El primer arranque pide usuario y contraseña de administrador; la sesión se firma con `JWT_SECRET` (ya en `.env`). Si se pierden las credenciales, `JS_USER` y `JS_PASSWORD` actúan de acceso de emergencia. |
   | Uptime Kuma | Crear administrador con contraseña robusta y **activar 2FA** en *Settings → Security → Two Factor Authentication*. Restringe el acceso por IP si tu proveedor lo permite. |

### Cómo cerrarlo otra vez

- **Solo el subdominio**: comenta de nuevo el bloque en `proxy/Caddyfile` y
  `docker compose up -d --force-recreate proxy`. El contenedor sigue en la red interna (su puerto
  sigue publicado solo en `127.0.0.1`, nunca en `0.0.0.0`).
- **También el servicio**: `docker compose --profile monitorizacion stop dark-monitor` (o el perfil
  que corresponda). `docker compose down` sin perfiles no toca los servicios con perfil activo.

### Perfiles internos: `observability` y `dev`

Dos perfiles más viven en el mismo `docker-compose.yml`, pero **no son subdominios** ni se publican:
son herramientas de operación que se levantan solo cuando las necesitas y se escuchan en `127.0.0.1`.

| Perfil | Servicios | Puerto local | Para qué | Volúmenes |
|---|---|---|---|---|
| `observability` | `prometheus` + `grafana` | `127.0.0.1:3002` (Grafana) | Métricas de la API: peticiones por ruta, clases de estado, rechazos 429, uptempo | `prometheus_data`, `grafana_data` |
| `dev` | `adminer` | `127.0.0.1:8081` | Inspector de la base de datos (`db` interno) | ninguno (cliente sin estado) |

```bash
make up-observabilidad      # = docker compose --profile observability up -d
make up-dev                 # = docker compose --profile dev up -d
docker compose ps           # muestra dark-prometheus, dark-grafana, dark-adminer
```

- `docker compose up -d` **no** arranca ninguno de los dos: hacen falta sus perfiles.
- `docker compose --profile observability down` (o `stop dark-prometheus dark-grafana`) los apaga sin
  tocar el resto; los datos siguen en `prometheus_data` y `grafana_data`.
- Grafana pide usuario y contraseña (`GRAFANA_ADMIN_USER` / `GRAFANA_ADMIN_PASSWORD` en `.env`;
  si no están, valen `admin` / `cambia-esta-clave-de-grafana`). Esa contraseña solo se aplica **al
  crear el usuario en el primer arranque**: si el volumen `grafana_data` ya existe, se cambia desde
  la interfaz (avatar → *Profile* → *Change password*) o con
  `docker compose exec grafana grafana cli admin reset-admin-password "NuevaClaveLarga"`.
- Ninguno tiene bloque en `proxy/Caddyfile`: si algún día quieres publicar Grafana, hazlo igual que en
  § 10 (subdominio + DNS + bloque descomentado), con contraseña robusta.

## 11. Rollback

```bash
git log --oneline -5
git checkout <commit-anterior>      # o: git revert <commit>
docker compose up -d --build
```

Si el problema está en los datos, restaura la última copia con `psql` (ver 11 · Mantenimiento).

## 12. Resumen de URLs

| Servicio | URL |
|---|---|
| Portal | <https://terror.urukais.com> |
| API | <https://terror.urukais.com/api> |
| Salud | <https://terror.urukais.com/api/salud> |
| Documentación | <https://docs.urukais.com> (si se publica) |
| Reproductor | <https://media.urukais.com> (si se publica) |
| Contrato OpenAPI | <https://docs.urukais.com/openapi/viewer.html> · <https://docs.urukais.com/openapi/openapi.yaml> |
| Solicitudes (Seerr, opcional) | <https://solicitudes.urukais.com> (bloque comentado en `proxy/Caddyfile`) |
| Estadísticas (Jellystat, opcional) | <https://estadisticas.urukais.com> (bloque comentado en `proxy/Caddyfile`) |
| Monitorización (Uptime Kuma, opcional) | <https://estado.urukais.com> (bloque comentado en `proxy/Caddyfile`) |
| Grafana (perfil `observability`, opcional) | <http://localhost:3002> (solo red local del servidor) |
| Adminer (perfil `dev`, opcional) | <http://localhost:8081> (solo red local del servidor) |
| Repositorio | <https://github.com/urukaisk-maker/Urukais-El-Archivo-Oscuro> |
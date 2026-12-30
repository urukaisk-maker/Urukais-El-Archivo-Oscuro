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
make up-docs           # MkDocs en http://localhost:8000
```

Para publicarla en `docs.urukais.com`, descomenta el bloque de documentación en `proxy/Caddyfile` y reinicia
`proxy`. Alternativa sin servidor: el workflow de GitHub Actions (`.github/workflows/docs.yml`) construye el
sitio y lo publica en GitHub Pages (activa Pages con origen «GitHub Actions» en los ajustes del repositorio).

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

## 10. Rollback

```bash
git log --oneline -5
git checkout <commit-anterior>      # o: git revert <commit>
docker compose up -d --build
```

Si el problema está en los datos, restaura la última copia con `psql` (ver 11 · Mantenimiento).

## 11. Resumen de URLs

| Servicio | URL |
|---|---|
| Portal | <https://terror.urukais.com> |
| API | <https://terror.urukais.com/api> |
| Salud | <https://terror.urukais.com/api/salud> |
| Documentación | <https://docs.urukais.com> (si se publica) |
| Reproductor | <https://media.urukais.com> (si se publica) |
| Repositorio | <https://github.com/urukaisk-maker/Urukais-El-Archivo-Oscuro> |
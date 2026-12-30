# 08 · Multimedia

**URUKAIS — El Archivo Oscuro** · Versión 1.0 · 30 de diciembre de 2026

## 1. Filosofía: dos piezas separadas

- **El portal** (`dark-web` + `dark-api` + `dark-db`) aporta la experiencia, las fichas, la curaduría y la
  navegación.
- **Jellyfin** (`dark-media`, perfil `media`) aporta la reproducción audiovisual: catálogo, usuarios,
  transcodificación, subtítulos y clientes.

Así el archivo conserva su identidad sin reinventar un reproductor completo. El enlace entre ambos es el
campo `content_url` de cada pieza (ruta al material en Jellyfin) y los enlaces `media.urukais.com` /
`/jf/` del portal.

## 2. Mediateca (`./media`)

```
media/
├── peliculas/      largometrajes de la Cinemateca (dominio público)
├── documentales/   expedientes documentales
├── videos/         cortometrajes y cintas recuperadas
├── musica/         pistas de la Cámara sonora
├── imagenes/       carteles y material gráfico
└── subtitulos/     .srt / .vtt
```

La carpeta está en el sistema de archivos del servidor (no en capas de contenedor), se monta en Jellyfin
como `/media` **en solo lectura** y no se versiona en Git (solo se conservan `.gitkeep`).

### Bibliotecas recomendadas en Jellyfin

| Biblioteca | Ruta |
|---|---|
| Películas | `/media/peliculas` |
| Documentales | `/media/documentales` |
| Vídeos | `/media/videos` |
| Música | `/media/musica` |
| Fotos | `/media/imagenes` |

## 3. Formatos recomendados

| Elemento | Recomendación |
|---|---|
| Contenedor | `mp4` o `mkv` |
| Vídeo | H.264 (máxima compatibilidad) o HEVC si el equipo lo soporta |
| Audio | AAC (estéreo 5.1 opcional) o Opus |
| Resolución | 1080p para streaming doméstico; 720p para material antiguo restaurado |
| Nombre de archivo | Limpio y estable: `Nosferatu_1922.mp4` |
| Subtítulos | Mismo nombre + idioma: `Nosferatu_1922.es.srt`, `.en.srt` |

## 4. Flujo con FFmpeg (cuando se active la mediateca)

Normalización y generación de subtítulos:

```bash
# Normalizar a MP4 H.264/AAC con pista de subtítulos
ffmpeg -i entrada.mkv -c:v libx264 -preset medium -crf 21 -pix_fmt yuv420p \
       -c:a aac -b:a 192k -movflags +faststart salida.mp4

# Extraer pista de subtítulos a .srt
ffmpeg -i entrada.mkv -map 0:s:0 subtitulo.es.srt

# Transcodificación bajo demanda a HLS (opcional, si no se usa la de Jellyfin)
ffmpeg -i salida.mp4 -c:v libx264 -preset veryfast -g 48 -sc_threshold 0 \
       -hls_time 4 -hls_playlist_type vod -hls_segment_type mpegts \
       -c:a aac -b:a 128k out_%03d.m3u8 out_%03d.ts
```

Jellyfin ya incluye transcodificación; el flujo anterior queda como herramienta de preparación del material
y como alternativa si algún día se sustituye el reproductor.

## 5. Derechos y licencias

Regla del archivo: **solo se aloja lo que se puede alojar**.

| Tipo de material | Condición de uso | Ejemplos del catálogo |
|---|---|---|
| Cine de dominio público | Obras cuyo copyright ha expirado (EE. UU.: publicadas antes de 1931 en la fecha de este documento; verificar siempre caso por caso) | *Nosferatu* (1922), *El gabinete del Dr. Caligari* (1920), *La noche de los muertos vivientes* (1968), *Carnaval de almas* (1962), *La mansión de los horrores* (1959), *El último hombre sobre la tierra* (1964) |
| Documentales y vídeos de creación propia | Autoría del proyecto; sin terceros | Expedientes 001–004, *Nocturno nº 01*, *Cinta recuperada 14 de octubre* |
| Documentos y dossiers | Redacción propia con fuentes citadas | Dossier de rituales, transcripción, catálogo |
| Leyendas y mitología | Tradición oral; reelaboración propia | *La luz de los muertos*, *El lector de sombras* |
| Música ambiental | Síntesis en vivo (Web Audio), sin archivos | Ambientes de la Cámara sonora |

Notas prácticas:

- Antes de añadir una película al catálogo, anota en la ficha su procedencia y el motivo por el que está en
  dominio público.
- No se enlazan ni alojan copias de obras con derechos vigentes.
- Las canciones o bandas sonoras de terceros no se incluyen; la música del archivo es original o sintetizada.

## 6. Cámara sonora

La música ambiental del portal **no son archivos**: se sintetiza en el navegador con la Web Audio API.

| Capa | Síntesis | Parámetros |
|---|---|---|
| Dron | 3 osciladores (La0, La1, Mi2) + filtro paso bajo con LFO a 0,07 Hz | corte 380 Hz, LFO ±140 Hz |
| Viento | Ruido marrón en bucle (3 s) + paso de banda con barrido | 480 Hz ±260 Hz, Q 0,7 |
| Órgano | Acorde de La menor (4 osciladores triangle) + temblor | LFO 0,5 Hz ±0,12 |
| Latido | Seno 46 Hz modulado por LFO 0,85 Hz | ~51 pulsos/min |

Mezclas: `archivo`, `niebla`, `organo`, `latido` y `noche` (automática con el Modo Noche). Ganancias,
corte del filtro maestro, volumen y estado se gestionan en `frontend/public/js/ambiente.js` y se persisten
en `localStorage` (`archivo.audio`).

Ventajas: cero descargas, cero derechos de terceros, peso mínimo, control total del usuario. Limitación:
no hay melodías complejas ni voces; es paisaje sonoro, no música con estructura.

## 7. Rendimiento y almacenamiento

- Coloca `./media` en disco SSD si es posible; evita discos USB para reproducción concurrente.
- Jellyfin guarda su caché de imágenes en `jellyfin_cache`; el volumen `jellyfin_config` crece con las
  bibliotecas (prever copias de seguridad periódicas).
- Para vídeo 1080p con transcodificación, un equipo con 4 núcleos y 8 GB de RAM va sobrado; la GPU solo es
  imprescindible con varias reproducciones simultáneas en 4K.
- La mediateca no se sirve a través de Caddy salvo que se desbloquee el bloque de subdominio; el streaming
  directo reduce latencia.

## 8. Plugins de Jellyfin (perfil `media`)

> Los plugins son software de terceros que corre con acceso total al servidor. Instala solo los que se
> enlazan aquí, desde el repositorio oficial de su autor, y antes de actualizar Jellyfin comprueba que
> tienen versión para la tuya: Jellyfin 12 usa .NET 10 y los plugins hechos para 10.11 **no cargan** (hay
> que reinstalarlos desde su repositorio cuando el autor publique la versión compatible).

Se instalan desde el panel de administración (`http://localhost:8096` en local) en **Dashboard →
Plugins → Catálogo** (*Catalog*), después de añadir el repositorio del autor en **Dashboard → Plugins →
Repositorios**. Tras cada instalación, reinicia el servidor (**Dashboard → botón *Reiniciar***) y
comprueba que aparece en **Plugins → Mis plugins** (*My Plugins*) con su versión.

| Orden | Plugin | Para qué sirve | Repositorio (manifest) |
|---|---|---|---|
| 1 | **Home Screen Sections** (requiere **File Transformation** y **Plugin Pages**) | Sustituye el inicio por secciones dinámicas tipo Netflix | `https://www.iamparadox.dev/jellyfin/plugins/manifest.json` |
| 2 | **Editor's Choice** | Carrusel de contenido destacado a pantalla completa en la portada | `https://github.com/lachlandcp/jellyfin-editors-choice-plugin/raw/main/manifest.json` |
| 3 | **Achievement Badges** | Insignias y logros por visionado (primer visionado, maratones, madrugadas…) | `https://raw.githubusercontent.com/ZL154/AchievementBadges_for_Jellyfin/main/manifest.json` |
| 4 | **Animated Covers** | Miniaturas animadas (WebP) generadas desde los propios vídeos, sin transcodificar | `https://raw.githubusercontent.com/pa-philos/jellyfin-plugin-animated-covers/master/manifest.json` |

### 8.1 Home Screen Sections y la sección «Expedientes destacados»

1. **Crea la colección** en Jellyfin (biblioteca de películas → menú «…» junto al nombre → *Nueva
   colección*): nombre **Expedientes destacados**, y añade los cuatro expedientes del catálogo
   (`Expediente 001 · El Hotel del Cerro`, `002 · Hospital San Lázaro`, `003 · El silencio de Atapuerca`,
   `004 · Las voces de la niebla`). Marca la colección como destacada.
2. Instala **File Transformation**, **Plugin Pages** y **Home Screen Sections** (mismo repositorio) y
   reinicia.
3. En la pantalla de inicio, menú hamburguesa → **Modular Home** → activa *support* → elige las secciones
   → guarda → recarga forzada (Ctrl+F5). La configuración es **por usuario**.
4. **Matiz importante**: Home Screen Sections no permite crear una fila con nombre libre que apunte a una
   colección concreta; sus secciones son de tipo fijo (*My Media*, *Continue Watching*, *Next Up*,
   *Recently Added*, *Latest Movies/TV Shows*, *Because You Watched*, *Watch Again*, *Genre*,
   *Studio/Network*, *Decade*, *Finish These Collections*, *Discover*, *My Requests*). Para que
   «Expedientes destacados» tenga presencia propia:
   - La colección aparece en la fila **My Media / Collections** del inicio modular (vía más simple), o
   - Instala **Custom Tabs** (mismo repositorio `iamparadox.dev`), crea una pestaña llamada
     «Expedientes destacados» y enlázala a la URL de la colección (se copia de la barra de direcciones al
     abrirla).

### 8.2 Editor's Choice: carrusel con las seis películas de dominio público

Editor's Choice dibuja su carrusel a partir de **los favoritos de un usuario concreto** (o de una
selección aleatoria), con filtro opcional de nota mínima. Para el archivo:

1. Marca como favoritas las seis películas de dominio público del catálogo: *Nosferatu* (1922),
   *El gabinete del Dr. Caligari* (1920), *La noche de los muertos vivientes* (1968), *Carnaval de almas*
   (1962), *La mansión de los horrores* (1959) y *El último hombre sobre la tierra* (1964). Hazlo con la
   cuenta que vaya a alimentar el carrusel (por ejemplo `admin`, o un usuario dedicado).
2. **Dashboard → Plugins → Editor's Choice**: elige ese usuario como origen, el diseño *Hero* (ancho
   completo) o el carrusel por defecto, ajusta la nota mínima si procede y guarda.
3. El plugin carga su script en el cliente web mediante **File Transformation** (ya instalado en 8.1); no
   hace falta configurar nada más. Solo funciona en la web y la app móvil, no en Android TV.

### 8.3 Achievement Badges

1. Instala y reinicia.
2. **Dashboard → Plugins → Achievement Badges**: activa los logros que quieras (por defecto hay más de
   200), los rangos y, si procede, insignias personalizadas. Los umbrales (por ejemplo «primer visionado»
   tras X minutos o porcentaje) se ajustan en la configuración del plugin.
3. Cada usuario ve sus insignias en su perfil. Para probarlo: visiona un par de minutos de una película,
   espera a que el plugin procese la sesión y recarga el perfil.

### 8.4 Animated Covers

1. Instala y reinicia.
2. **Dashboard → Plugins → Animated Covers**: delimita el ámbito por biblioteca (por ejemplo solo
   *Cinemateca*), elige la calidad y decide si sobrescribe las carátulas estáticas. Genera WebP animados
   ligeros a partir de los propios vídeos (sin transcodificar).
3. Al pasar el ratón por una portada de esa biblioteca, la miniatura se anima.

### 8.5 Lista de comprobación para reinstalar desde cero

| Paso | Acción | Comprobación |
|---|---|---|
| 1 | Añadir los 3 repositorios de plugins | Aparecen en *Plugins → Repositorios* |
| 2 | Instalar File Transformation + Plugin Pages → reiniciar | *My Plugins* muestra versión |
| 3 | Instalar Home Screen Sections → reiniciar | Menú *Modular Home* disponible |
| 4 | Crear la colección «Expedientes destacados» con los 4 expedientes | Visible en *My Media / Collections* |
| 5 | Instalar Editor's Choice → reiniciar | Carrusel con las 6 películas favoritas |
| 6 | Instalar Achievement Badges → reiniciar | Insignias en el perfil tras visionar |
| 7 | Instalar Animated Covers → reiniciar | Portada animada en *Cinemateca* |
| 8 | Generar claves de API para Seerr y Jellystat (ver 13-operacion-visual § 7) | Claves listas en *Users → API Keys* |

## 9. Pendientes

- Completar `content_url` en las fichas cuando existan archivos en `./media`.
- Automatizar la detección de nuevas piezas de Jellyfin (webhook o script periódico).
- Documentar la restauración de la configuración de Jellyfin (`jellyfin_config`).
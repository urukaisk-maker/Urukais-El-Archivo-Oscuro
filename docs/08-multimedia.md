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

## 8. Pendientes

- Completar `content_url` en las fichas cuando existan archivos en `./media`.
- Automatizar la detección de nuevas piezas de Jellyfin (webhook o script periódico).
- Documentar la restauración de la configuración de Jellyfin (`jellyfin_config`).
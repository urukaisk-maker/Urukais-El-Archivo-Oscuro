# Mediateca del archivo

Este directorio contiene el material audiovisual y documental pesado. **No se versiona en Git**
(solo se conserva la estructura con los archivos `.gitkeep`), porque puede ocupar cientos de gigabytes.

## Estructura

```
media/
├── peliculas/      → largometrajes de la Cinemateca (dominio público)
├── documentales/   → expedientes documentales
├── videos/         → cortometrajes y cintas recuperadas
├── musica/         → pistas de la Cámara sonora
├── imagenes/       → material gráfico y carteles
└── subtitulos/     → subtítulos (.srt / .vtt)
```

## Uso con Jellyfin

El contenedor `dark-media` (perfil `media`) monta este directorio en `/media` **en solo lectura**.
Al entrar por primera vez en `http://localhost:8096` (o `media.urukais.com`), crea bibliotecas
que apunten a:

| Biblioteca Jellyfin | Ruta en el contenedor |
|---|---|
| Películas | `/media/peliculas` |
| Documentales | `/media/documentales` |
| Vídeos | `/media/videos` |
| Música | `/media/musica` |
| Imágenes | `/media/imagenes` |

Los subtítulos se detectan automáticamente si tienen el mismo nombre que el vídeo y están en
`/media/subtitulos` o junto al propio archivo.

## Recomendaciones de formato

- Contenedor: `mp4` o `mkv`; vídeo `H.264` o `HEVC`; audio `AAC` o `Opus`.
- Nombre de archivo limpio, sin caracteres extraños: `Nosferatu_1922.mp4`.
- Subtítulos en `es`, `en` o el idioma original, con sufijo de idioma: `Nosferatu_1922.es.srt`.

## Copias de seguridad

`./scripts/backup.sh --con-media` empaqueta este directorio en `backups/`.
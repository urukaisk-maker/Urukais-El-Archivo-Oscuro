# URUKAIS — El Archivo Oscuro

**Archivo audiovisual de terror, misterio y horror documental**
`terror.urukais.com` · Documentación técnica · Versión 1.0 · Diciembre de 2026

---

## Qué es este proyecto

**URUKAIS — El Archivo Oscuro** es una plataforma web personal e inmersiva dedicada al terror documental,
el cine de horror clásico, los vídeos inquietantes, la biblioteca oscura, la mitología y la cámara sonora.
No pretende ser un «Netflix con plantilla oscura», sino un **archivo secreto**: una experiencia de navegación
con identidad propia, atmósfera siniestra, sonido sintetizado en vivo y contenido cuidadosamente catalogado.

Todo el sistema funciona dentro de **Docker** (Docker Compose), se publica en el subdominio
`terror.urukais.com` y su código vive en el repositorio
[urukaisk-maker/Urukais-El-Archivo-Oscuro](https://github.com/urukaisk-maker/Urukais-El-Archivo-Oscuro).

## El expediente técnico

| Documento | Contenido | Estado |
|---|---|---|
| [01 · Memoria del proyecto](01-memoria-del-proyecto.md) | Visión, objetivos, alcance y riesgos | v1.0 |
| [02 · Requisitos](02-requisitos.md) | Requisitos funcionales y no funcionales | v1.0 |
| [03 · Arquitectura](03-arquitectura.md) | Componentes, flujos y decisiones técnicas (ADR) | v1.0 |
| [04 · Diseño visual](04-diseno-visual.md) | Identidad, color, tipografía, patrones y wireframes | v1.0 |
| [05 · Docker](05-docker.md) | Contenedores, redes, volúmenes y perfiles | v1.0 |
| [06 · Base de datos](06-base-de-datos.md) | Modelo de datos, índices y migraciones | v1.0 |
| [07 · API](07-api.md) | Endpoints REST, ejemplos y convenciones | v1.0 |
| [08 · Multimedia](08-multimedia.md) | Jellyfin, FFmpeg, subtítulos, derechos y cámara sonora | v1.0 |
| [09 · Seguridad](09-seguridad.md) | Autenticación, secretos, red, privacidad y hardening | v1.0 |
| [10 · Despliegue](10-despliegue.md) | Instalación en Linux Garuda, DNS, HTTPS y publicación | v1.0 |
| [11 · Mantenimiento](11-mantenimiento.md) | Rutinas, copias, actualizaciones e incidencias | v1.0 |
| [12 · Manual de usuario](12-manual-de-usuario.md) | Guía de uso del portal para visitantes | v1.0 |
| [13 · Operación visual](13-operacion-visual.md) | Portainer, Dockge y VCompose para gestionar los contenedores | v1.0 |

## Mapa del proyecto

| Servicio | Dirección | Responsable |
|---|---|---|
| Portal (archivo) | <https://terror.urukais.com> | Contenedor `dark-web` (nginx) + `dark-proxy` (Caddy) |
| API | `/api/*` en el mismo dominio | Contenedor `dark-api` (Node.js) |
| Documentación | <https://urukais.com/Urukais-El-Archivo-Oscuro/> (GitHub Pages) · <https://docs.urukais.com> si se publica el subdominio | Contenedor `dark-docs` (MkDocs Material) |
| Reproductor multimedia | <https://media.urukais.com> | Contenedor `dark-media` (Jellyfin) |
| Código y versionado | <https://github.com/urukaisk-maker/Urukais-El-Archivo-Oscuro> | Git + GitHub |

## Cómo leer esta documentación

- Cada documento indica su **versión** y fecha en su cabecera.
- Las decisiones relevantes quedan registradas como **ADR** (Architecture Decision Records) en
  [03 · Arquitectura](03-arquitectura.md).
- Los comandos de ejemplo presuponen el directorio raíz del repositorio y Docker Compose en Linux (Garuda).
- La documentación se sirve con MkDocs Material: `docker compose --profile docs up -d` y
  <http://localhost:8000> (o `make up-docs`). Si el 8000 está ocupado en el host, cambia `DOCS_PORT`
  en `.env` y usa <http://localhost:8010>. También está publicada en
  <https://urukais.com/Urukais-El-Archivo-Oscuro/>.

> **Aviso de contenido.** El archivo contiene material de terror con fines de entretenimiento y archivo.
> Los expedientes de creación propia están etiquetados como *testimonio*, *leyenda* o *ficción* según su
> nivel de evidencia; no representan hechos reales ni sustituyen a fuentes documentales contrastadas.

---

*Documento generado el 30 de diciembre de 2026 · Urukais — El Archivo Oscuro · terror.urukais.com*
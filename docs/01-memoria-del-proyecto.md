# 01 · Memoria del proyecto

**URUKAIS — El Archivo Oscuro** · terror.urukais.com
Versión 1.0 · 30 de diciembre de 2026

## 1. Resumen ejecutivo

El proyecto consiste en el diseño, construcción y publicación de **URUKAIS — El Archivo Oscuro**, una
plataforma web personal dedicada al terror documental, el cine de horror clásico, los vídeos inquietantes,
la biblioteca oscura, la mitología y la cámara sonora. La plataforma se publica en el subdominio
**terror.urukais.com**, se despliega íntegramente con **Docker Compose** sobre un equipo Linux Garuda y su
código se versiona en GitHub.

La experiencia se apoya en tres pilares:

1. **Identidad siniestra propia**: negro carbón, rojo sangre, tipografía gótica, grano de película, niebla,
   viñeta y un modo nocturno (Modo Noche) que transforma la iluminación y el ambiente sonoro.
2. **Contenido curado y honesto**: cada pieza lleva una etiqueta de nivel de evidencia (documentado,
   testimonio, leyenda, ficción, original) y el material audiovisual alojado es de dominio público o de
   creación propia.
3. **Arquitectura modular en contenedores**: portal estático, API REST, PostgreSQL, proxy inverso con
   HTTPS automático y servicios opcionales (Jellyfin y documentación), todo orquestado con Docker Compose.

## 2. Contexto y motivación

El autor mantiene [Urukais.com](https://urukais.com) y el *Libro del Desarrollador Web*, con experiencia
en HTML, CSS, JavaScript, Node.js, arquitectura, APIs, seguridad y Docker. El proyecto nace de la voluntad
de construir una obra personal con entidad propia, que combine el archivo documental con el terror
cinematográfico y sonoro, y que sirva a la vez como demostración técnica de un despliegue serio y
reproducible.

No se trata de un portal de streaming comercial: es un **archivo de autor**, donde la curaduría, la
documentación y la experiencia inmersiva son el producto.

## 3. Visión, misión y valores

- **Visión**: convertir terror.urukais.com en un archivo de referencia personal sobre terror documental,
  misterio y cine de horror, reconocible por su atmósfera y por el rigor de sus fichas.
- **Misión**: preservar, catalogar y presentar material de terror (propio y de dominio público) mediante
  una experiencia web accesible, sonora y técnicamente bien construida.
- **Valores**: honestidad sobre el nivel de evidencia de cada pieza; respeto a los derechos de autor;
  accesibilidad y control del usuario (el sonido nunca suena sin permiso); privacidad por defecto;
  mantenibilidad y reproducibilidad (todo en Docker).

## 4. Objetivos

### Objetivo general

Publicar y mantener una plataforma web inmersiva de terror documental y audiovisual, desplegada en
`terror.urukais.com`, completa, segura y reproducible mediante Docker.

### Objetivos específicos

| Código | Objetivo | Indicador de logro |
|---|---|---|
| O-1 | Portal con seis secciones (Expedientes, Cinemateca, Vídeos, Biblioteca, Mitología, Cámara sonora) | 6 secciones navegables con catálogo real |
| O-2 | Catálogo de al menos 20 piezas con ficha completa y etiquetas de estado | 20 piezas cargadas con metadatos, sinopsis y etiquetas |
| O-3 | Identidad visual siniestra con grano, niebla, viñeta y tipografía gótica | Hoja de estilos aplicada y verificada en escritorio y móvil |
| O-4 | Experiencia sonora opcional con control de volumen y persistencia | Motor Web Audio funcional, 4 ambientes, sin autoplay |
| O-5 | Cuentas de usuario con favoritos e historial | Registro, inicio de sesión y favoritos operativos |
| O-6 | Despliegue íntegro en Docker Compose | Pila completa operativa con `docker compose up -d` |
| O-7 | Publicación con HTTPS automático en `terror.urukais.com` | Certificado Let's Encrypt válido |
| O-8 | Documentación técnica completa y navegable | 12 documentos + índice servidos con MkDocs |

## 5. Alcance

### Incluido en la versión 1.0

- Portal estático (HTML, CSS y JavaScript sin framework) con diseño oscuro, animaciones suaves y accesibilidad.
- API REST en Node.js + Express con PostgreSQL 16.
- Autenticación con JWT y contraseñas con scrypt; roles `lector`, `archivista`, `admin`.
- Catálogo con búsqueda por texto completo (español) y filtros por categoría, tipo, estado, año, país y etiqueta.
- Favoritos e historial de consulta por usuario.
- Proxy inverso Caddy con HTTPS automático y cabeceras de seguridad.
- Servicio opcional de Jellyfin para reproducción multimedia y servicio opcional de documentación MkDocs.
- Sonido ambiental sintetizado en vivo (Web Audio) con 4 ambientes y Modo Noche.
- Scripts de generación de datos y de copia de seguridad.
- Documentación técnica completa (este expediente) y publicación en GitHub Pages opcional.

### Fuera de alcance (v1)

- Panel de administración web para gestionar contenidos (la gestión se hace por SQL o API).
- Streaming adaptativo propio (HLS/DASH) y transcodificación bajo demanda.
- Aplicaciones móviles nativas o de TV.
- Pagos, publicidad, analítica de terceros.
- Subida de archivos desde el navegador (la mediateca se gestiona por el sistema de archivos).

## 6. Público objetivo

- **Visitantes**: aficionados al terror, al misterio y al cine clásico que llegan desde `terror.urukais.com`.
- **Lector técnico**: personas interesadas en arquitectura web, Docker y seguridad que consultan la
  documentación (`docs.urukais.com`) o el repositorio.
- **Autor**: administrador único del archivo (`admin`), con rol `archivista`.

## 7. Propuesta de valor

- **Atmósfera antes que plantilla**: la interfaz se siente como un archivo prohibido, no como un catálogo
  comercial.
- **Transparencia epistémica**: cada ficha declara qué tipo de evidencia la sostiene.
- **Sonido sin fricciones legales ni técnicas**: el ambiente se sintetiza en el navegador; no hay archivos
  de terceros ni problemas de derechos, y el usuario decide siempre.
- **Infraestructura seria pero proporcionada**: Docker Compose, PostgreSQL y Caddy; sin complejidad
  innecesaria.
- **Reproducibilidad total**: con `git clone`, un `.env` y `make up`, cualquiera levanta el archivo completo.

## 8. Riesgos y mitigación

| Riesgo | Probabilidad | Impacto | Mitigación |
|---|---|---|---|
| Derechos de autor sobre material alojado | Media | Alto | Solo dominio público verificado y creación propia; registro en fichas; revisión periódica |
| Sonido molesto o autoplay bloqueado | Alta | Bajo | Nunca arranca solo; controles de volumen, silencio y persistencia; Web Audio sintetizado |
| Servidor insuficiente para vídeo | Media | Medio | Mediateca en almacenamiento propio; Jellyfin opcional; transcodificación futura con FFmpeg |
| Pérdida de datos de la base de datos | Baja | Alto | Volúmenes persistentes, `scripts/backup.sh`, copias fuera del servidor |
| Exposición accidental de la API | Media | Medio | API solo en red interna y `127.0.0.1`; público solo por Caddy; cabeceras de seguridad |
| Fatiga de mantenimiento | Media | Medio | Documentación completa, scripts y estructura simple; perfiles opcionales para Jellyfin/docs |
| DNS/HTTPS no configurados | Media | Medio | Guía de despliegue (10) con DNS, firewall y verificación de certificados |

## 9. Indicadores de éxito

- **Técnicos**: tiempo de carga del portal < 2 s en red doméstica; API con latencia media < 150 ms;
  salud de los cuatro servicios principales en verde; copias de seguridad diarias verificadas.
- **De contenido**: catálogo ≥ 20 piezas en la v1; crecimiento planificado a 50 piezas en un año.
- **De experiencia**: porcentaje de visitantes que activan el sonido (objetivo exploratorio);
  tasa de rebote; uso del buscador; cuentas creadas.
- **De documentación**: expediente completo, versionado y publicado; contribuciones documentadas.

## 10. Conclusiones

El proyecto es viable, ambicioso y coherente con el perfil técnico del autor. La arquitectura modular en
Docker permite empezar por una primera versión ligera (portal + API + base de datos) y crecer por perfiles
(Jellyfin, documentación) sin rehacer lo construido. La identidad visual y sonora diferenciada, junto con
la honestidad sobre el nivel de evidencia de cada ficha, convierten el archivo en una pieza con personalidad
propia y no en un catálogo más.

La recomendación es ejecutar la **Fase 1–3** (documentación, infraestructura y plataforma) con la versión
1.0 descrita aquí, validar el despliegue real en Garuda y planificar la Fase 4 (experiencia audiovisual con
Jellyfin) y la Fase 5 (pruebas, seguridad y publicación) como iteraciones siguientes.
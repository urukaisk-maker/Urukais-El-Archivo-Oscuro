# 02 · Requisitos

**URUKAIS — El Archivo Oscuro** · Versión 1.0 · 30 de diciembre de 2026

## 1. Requisitos funcionales

Prioridad según MoSCoW: **O** = obligatorio, **D** = deseable, **P** = posible.

| Código | Prioridad | Requisito | Estado |
|---|---|---|---|
| RF-01 | O | Mostrar un portal con seis secciones: Expedientes, Cinemateca, Vídeos, Biblioteca, Mitología y Cámara sonora | Implementado |
| RF-02 | O | Listar las piezas de cada sección con título, tipo, estado, año, origen y duración | Implementado |
| RF-03 | O | Mostrar una ficha por pieza con sinopsis, metadatos, clasificación, etiquetas y nota de estado | Implementado |
| RF-04 | O | Permitir buscar en todo el catálogo por título, subtítulo, sinopsis, país, categoría y etiquetas | Implementado |
| RF-05 | O | Filtrar el catálogo por categoría, tipo (`kind`), estado, año, país y etiqueta | Implementado |
| RF-06 | O | Registrar e iniciar sesión de usuarios; emitir token JWT de sesión | Implementado |
| RF-07 | O | Guardar y quitar piezas de favoritos por usuario | Implementado |
| RF-08 | O | Registrar el historial de consulta con porcentaje de progreso por usuario | Implementado |
| RF-09 | O | Reproducir música ambiental sintetizada con control de volumen, silencio y persistencia de preferencias | Implementado |
| RF-10 | O | Ofrecer Modo Noche que cambia iluminación y ambiente sonoro, con persistencia | Implementado |
| RF-11 | O | Publicar la documentación técnica como sitio MkDocs | Implementado |
| RF-12 | O | Servir la aplicación tras un proxy inverso con HTTPS automático | Implementado |
| RF-13 | O | Diferenciar el nivel de evidencia de cada ficha: documentado, testimonio, leyenda, ficción, original | Implementado |
| RF-14 | D | Reproducir películas y vídeos desde Jellyfin integrado en el portal | Parcial (contenedor y rutas; faltan archivos) |
| RF-15 | D | Descargar documentos de la Biblioteca (PDF) | Parcial (campo `content_url` previsto) |
| RF-16 | D | Estadísticas públicas del archivo (piezas, secciones, etiquetas, estados) | Implementado (`/api/estadisticas`) |
| RF-17 | P | Panel de administración web (subida y edición de piezas) | No iniciado |
| RF-18 | P | Recomendaciones de piezas relacionadas | No iniciado |
| RF-19 | P | Listas personales y exportación de favoritos | No iniciado |
| RF-20 | P | Subtítulos y selección de calidad en el reproductor | No iniciado (vía Jellyfin) |

## 2. Requisitos no funcionales

| Código | Categoría | Requisito | Criterio de verificación |
|---|---|---|---|
| RNF-01 | Rendimiento | Portada interactiva en menos de 2 s en red doméstica | Medición con Lighthouse / DevTools |
| RNF-02 | Rendimiento | Consultas de catálogo con latencia media < 150 ms | Registro de peticiones de la API |
| RNF-03 | Disponibilidad | La pila arranca completa con un único comando | `make up` en Garuda con Docker activo |
| RNF-04 | Seguridad | HTTPS obligatorio en producción (HSTS) | Cabecera `Strict-Transport-Security` presente |
| RNF-05 | Seguridad | Contraseñas nunca en texto plano; mínimo 8 caracteres | Almacenamiento scrypt; validación en API |
| RNF-06 | Seguridad | La API no es accesible desde fuera del servidor salvo por el proxy | `ss -ltn` solo muestra 80/443 públicos |
| RNF-07 | Accesibilidad | Nivel WCAG 2.1 AA: foco visible, navegación por teclado, textos alternativos | Revisión con teclado y lector de pantalla |
| RNF-08 | Accesibilidad | Respetar `prefers-reduced-motion` | Animaciones desactivadas con la preferencia activa |
| RNF-09 | Compatibilidad | Navegadores modernos: Chrome/Edge, Firefox, Safari; móvil y escritorio | Pruebas manuales en dispositivos reales |
| RNF-10 | Privacidad | Sin cookies de terceros ni analítica externa; datos mínimos | Revisión de red y de `localStorage` |
| RNF-11 | Privacidad | El sonido nunca se reproduce sin gesto del usuario | Política de autoplay de navegadores |
| RNF-12 | Mantenibilidad | Código comentado en español; documentación completa; estructura predecible | Revisión del repositorio |
| RNF-13 | Portabilidad | Todo el despliegue definido en Docker Compose | `docker compose config` válido |
| RNF-14 | Recuperación | Copias de seguridad verificables de base de datos y configuración | `scripts/backup.sh` + restauración probada |
| RNF-15 | Localización | Interfaz y documentación íntegramente en español | Revisión de textos |

## 3. Restricciones

| Código | Restricción |
|---|---|
| RS-01 | Infraestructura obligatoria: Docker Engine + Docker Compose sobre Linux Garuda |
| RS-02 | Dominio público: subdominio `terror.urukais.com` (y `docs.`, `media.` opcionales) |
| RS-03 | Contenido audiovisual alojado: solo dominio público verificado o creación propia |
| RS-04 | Sin dependencias de servicios de terceros con coste (sin CDNs de pago, sin analítica comercial) |
| RS-05 | El portal debe funcionar aunque la API esté caída (instantánea local de reserva) |
| RS-06 | Licencia del código: MIT (ver `LICENSE` en el repositorio) |

## 4. Supuestos

- El servidor dispondrá de una IP pública fija o DDNS para `terror.urukais.com`.
- El equipo tiene capacidad suficiente para PostgreSQL y el portal; el vídeo pesado se delega en Jellyfin.
- El autor actúa como administrador único (`admin`) en la versión 1.0.

## 5. Fuera de alcance (v1)

- Transcodificación propia y streaming adaptativo (se delega en Jellyfin/FFmpeg cuando se active).
- Sistema de comentarios, valoraciones o interacción social.
- Gestión multi-idioma.
- Aplicaciones nativas.

## 6. Trazabilidad resumida

| Requisito | Componente que lo satisface |
|---|---|
| RF-01…RF-05, RF-13 | Portal (`frontend/public`) + API de catálogo (`backend/src/routes/catalogo.js`) |
| RF-06…RF-08 | API de autenticación y área personal (`backend/src/routes/auth.js`, `usuario.js`) |
| RF-09, RF-10 | Motor Web Audio (`ambiente.js`) + lógica de Modo Noche (`app.js`, CSS) |
| RF-11 | MkDocs Material (`mkdocs.yml`, `docs/`) + servicio `dark-docs` |
| RF-12 | Caddy (`proxy/Caddyfile`) + servicio `dark-proxy` |
| RF-14, RF-15 | Servicio `dark-media` (Jellyfin), carpeta `media/`, campo `content_url` |
| RF-16 | `backend/src/routes/estadisticas.js` |
| RNF-01…RNF-15 | Ver secciones correspondientes de arquitectura, Docker, seguridad y diseño |
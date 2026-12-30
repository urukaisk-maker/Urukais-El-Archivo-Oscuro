# 12 · Manual de usuario

**URUKAIS — El Archivo Oscuro** · terror.urukais.com · Versión 1.0

## 1. Bienvenido al archivo

Has entrado en **URUKAIS — El Archivo Oscuro**, un archivo reservado de terror documental, cine de horror
clásico, vídeos inquietantes, documentos, leyendas y música ambiental. Este manual explica cómo recorrerlo.

> **Aviso**: el archivo contiene material perturbador pensado para audiencia madura (+16). Nada de lo que
> aparece aquí pretende ser un hecho real: cada ficha indica qué tipo de evidencia la sostiene.

## 2. Estructura del portal

| Sección | Qué encontrarás |
|---|---|
| **I · Expedientes** | Casos y misterios reconstruidos: documentales sobre desapariciones, hospitales, cintas recuperadas |
| **II · Cinemateca del terror** | Cine de horror clásico en dominio público: *Nosferatu*, *Caligari*, *La noche de los muertos vivientes*… |
| **III · Vídeos inquietantes** | Cortometrajes y cintas de creación propia, como *Nocturno nº 01* o *Cinta recuperada · 14 de octubre* |
| **IV · Biblioteca oscura** | Dossiers, transcripciones y catálogos descargables |
| **V · Mitología y leyendas** | Leyendas de tradición oral reelaboradas: *La luz de los muertos*, *El lector de sombras* |
| **VI · Cámara sonora** | Ambientes sintetizados para acompañar la consulta |

## 3. Cómo moverse

- **Menú superior**: seis accesos directos a las secciones; la sección activa se resalta en dorado.
- **Portada**: «Abrir el archivo» baja a los Expedientes; la línea roja inferior invita a desplazarse.
- **Buscador**: pulsa la lupa o la tecla `/` en cualquier momento; escribe y elige un resultado.
- **Teclado**: `Tab` recorre tarjetas y botones; `Enter`/`Espacio` abren la ficha; `Esc` cierra ventanas.
- **Móvil**: el menú se pliega tras el botón de tres líneas.

## 4. Las fichas y sus estados de evidencia

Cada pieza lleva un chip de estado que indica cómo debe leerse:

| Estado | Significado |
|---|---|
| **Documentado** | Hechos respaldados por fuentes, registros o documentación consultable |
| **Testimonio** | Basado en declaraciones de testigos; sin verificación independiente |
| **Leyenda** | Tradición oral o relato sin base documental acreditada |
| **Ficción** | Obra de ficción; el archivo la cataloga como género, no como caso real |
| **Original** | Pieza creada para el archivo (música, texto o imagen propia) |

La ficha completa muestra título, subtítulo, año, origen, duración (o páginas), clasificación, sinopsis,
etiquetas y, si existe, un enlace al reproductor.

## 5. Cuenta, favoritos e historial

- Pulsa el icono de usuario (arriba a la derecha) para **crear una cuenta** o **iniciar sesión**.
- La contraseña debe tener al menos 8 caracteres; el usuario, entre 3 y 24 (letras, números y guion bajo).
- Con sesión iniciada, cada tarjeta muestra una estrella: púlsala para guardar o quitar la pieza de
  **favoritos**.
- El historial de piezas vistas (con progreso) se guarda en tu cuenta; puedes consultarlo desde la API
  (`/api/historial`) o futuras pantallas del portal.
- «Cerrar sesión» borra el token de este dispositivo; tus favoritos siguen en el archivo.

## 6. La cámara sonora

La música del archivo **se sintetiza en vivo en tu navegador**: no hay archivos ni descargas.

1. Pulsa el **altavoz** de la cabecera o «Activar ambiente» en la sección **Cámara sonora**.
2. Elige el ambiente: **Archivo** (dron grave), **Niebla** (viento), **Órgano** (acorde menor) o
   **Latido** (pulso lento).
3. Ajusta el **volumen** con el deslizador (0–100). El panel de la cabecera aparece mientras suena.
4. Pulsa de nuevo el altavoz para detenerlo; el contexto de audio se suspende para ahorrar batería.

Tu preferencia (ambiente, volumen y estado) se recuerda en este dispositivo. Si vuelves otro día, el
sonido quedará «en pausa» y se reanudará con tu primer clic o tecla, porque los navegadores prohíben el
sonido automático.

### Modular: «Sombra» y XY pad

Debajo de los controles de la cámara sonora está el bloque **Modular el ambiente**, con dos mandos que
deforman el sonido en tiempo real (en móvil se despliega con el botón **Modular**):

- **Sombra (0–100)**: a 0 el ambiente suena limpio («Archivo»); a 100 suena apagado y distorsionado
  («Abismo»). Un filtro paso bajo maestro baja de 8000 Hz a 400 Hz con curva exponencial y una capa de
  distorsión suave sube de 0 a 0,35 de ganancia, con transiciones de 50 ms para evitar clics.
- **XY pad**: el eje horizontal es **Tensión** y controla la frecuencia de un LFO que modula el volumen
  de una capa (de 0,05 Hz a 2 Hz, exponencial); el eje vertical es **Inestabilidad** y desafina el
  oscilador principal del ambiente (de 0 a 40 cents, lineal). Se maneja con el dedo o el ratón, con las
  flechas del teclado, y **Centrar** devuelve ambos ejes a 50 con una transición de 300 ms.

Cada ambiente aplica su propia tabla de mapeo (qué capa modula cada eje), así que cambiar de ambiente
conserva la posición de los mandos y aplica los valores al nuevo sonido. Con el sonido apagado, los
mandos se ven deshabilitados y avisando de que hay que activar la cámara sonora. La posición de **Sombra**
se guarda en `urukais.camara.sombra` y la del pad en `urukais.camara.xy`, y al recargar se restauran y
se aplican en cuanto activas el sonido.

## 7. Modo Noche

El botón de la luna (arriba a la derecha) activa el **Modo Noche**:

- La portada se oscurece y se enfría; la viñeta y la niebla se intensifican.
- Los colores del portal pasan a tonos más fríos.
- Si la cámara sonora está activa, cambia automáticamente al ambiente **Noche**.

La elección se recuerda en tu dispositivo. Pulsa de nuevo la luna para volver a la iluminación normal.

## 8. Reproductor multimedia (Jellyfin)

Las películas y vídeos de la Cinemateca y de los Expedientes pueden reproducirse desde
**media.urukais.com** (Jellyfin) cuando el servidor multimedia está publicado. Las fichas con
`content_url` muestran un botón «Abrir en el reproductor». Si el servicio no está publicado, el enlace
aparecerá disponible igualmente cuando actives el perfil `media` en el servidor.

## 9. Documentación

- <https://urukais.com/Urukais-El-Archivo-Oscuro/> reúne el expediente técnico (arquitectura, Docker, base de datos, API,
  seguridad, despliegue, mantenimiento y este manual).
- El repositorio público está en <https://github.com/urukaisk-maker/Urukais-El-Archivo-Oscuro>.

## 10. Privacidad y derechos

- El portal no usa cookies de terceros ni analítica externa; solo guarda en tu navegador tus preferencias
  de sonido y Modo Noche.
- Si creas una cuenta, se almacenan tu usuario, correo, un hash de la contraseña y tus favoritos.
- Las obras alojadas son de dominio público o de creación propia; la música es sintetizada.

## 11. Preguntas frecuentes

**¿Por qué no suena nada al entrar?**
Porque el sonido nunca arranca solo. Pulsa el altavoz o entra en la Cámara sonora.

**¿Puedo usar el archivo sin cuenta?**
Sí. Solo necesitas cuenta para guardar favoritos.

**¿Los expedientes son casos reales?**
No. Son piezas de archivo y ficción documental etiquetadas según su nivel de evidencia (testimonio,
leyenda, documentado, ficción). Se presentan con fines de entretenimiento y archivo.

**¿Puedo ver las películas?**
Cuando el servidor multimedia (Jellyfin) esté activo y el material esté en la mediateca. Las fichas
indicarán el enlace correspondiente.

**¿Cómo reporto un error o una errata?**
A través del repositorio de GitHub (pestaña *Issues*).

---

*Urukais — El Archivo Oscuro · terror.urukais.com · Un proyecto de Urukais.*
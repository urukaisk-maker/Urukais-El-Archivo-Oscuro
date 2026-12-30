# 04 · Diseño visual

**URUKAIS — El Archivo Oscuro** · Versión 1.0 · 30 de diciembre de 2026

## 1. Principios de diseño

1. **Atmósfera antes que decoración**: cada elemento refuerza la sensación de archivo secreto y olvidado.
2. **Legibilidad sobre espectáculo**: el grano, la niebla y la viñeta nunca impiden leer una ficha.
3. **El usuario manda**: sonido opcional, Modo Noche opcional, sin autoplay ni trampas de interfaz.
4. **Transparencia**: los chips de estado explican el nivel de evidencia de cada pieza.

## 2. Paleta de color

| Token CSS | Color | Uso |
|---|---|---|
| `--fondo` | `#06060a` | Fondo general (negro carbón) |
| `--fondo-2` | `#0b0b12` | Fondos de panel y tarjetas |
| `--panel` / `--panel-2` | `#101019` / `#15151f` | Superficies elevadas |
| `--borde` | `rgba(255,255,255,.08)` | Bordes y separadores |
| `--texto` | `#ddd8cf` | Texto principal (hueso) |
| `--texto-tenue` | `#8d8a99` | Texto secundario (gris ceniza) |
| `--sangre` | `#8f1620` | Rojo sangre oscuro (botones, acentos) |
| `--sangre-claro` | `#c8242f` | Rojo de énfasis (hover, estado «leyenda») |
| `--oro` / `--oro-claro` | `#c79a4b` / `#e8c06a` | Oro de archivo (sellos, «testimonio», favoritos) |
| `--violeta` | `#8a76d4` | Estado «ficción» |
| `--verde` | `#7fa36b` | Estado «original» |

**Estados de evidencia**: documentado (gris), testimonio (oro), leyenda (rojo), ficción (violeta),
original (verde). El color se acompaña siempre de texto (no solo color).

## 3. Tipografía

| Uso | Familia | Carga |
|---|---|---|
| Logotipo y numeración de secciones | **Pirata One** (gotica display) | Google Fonts |
| Titulares y etiquetas | **Cinzel** (versalitas elegantes) | Google Fonts |
| Texto y sinopsis | **EB Garamond** (serif de lectura) | Google Fonts |

Se incluyen enlaces a Google Fonts con `display=swap` y pilas de reserva locales (Georgia, serif) por si no
hay red: la interfaz sigue siendo legible.

## 4. Capas de efecto

| Efecto | Implementación | Detalle |
|---|---|---|
| Grano de película | SVG `feTurbulence` en `background-image`, opacidad 6 %, animación `steps` | Capa fija sobre todo el portal |
| Viñeta | Degradado radial fijo | Oscurece los bordes y centra la mirada |
| Niebla | Dos manchas radiales desenfocadas (`blur(60px)`) que derivan lentamente | `derivar-1` 46 s, `derivar-2` 58 s |
| Respiración del fondo | `scale(1.03) → scale(1.10)` en la imagen de portada | 26 s alternos |
| Parpadeo del título | Keyframes `parpadeo` con microcortes de opacidad | 7 s en bucle |
| Indicador de desplazamiento | Línea vertical con gota roja descendente | 2,4 s |
| Revelado al hacer scroll | `IntersectionObserver` + clase `.visible` | Umbral 0,12; escalonado 55 ms |

Todo ello se desactiva con `prefers-reduced-motion: reduce` (y el revelado se fuerza visible).

## 5. Componentes

### Cabecera fija

- Sigilo gótico «U» (SVG propio) + logotipo «URUKAIS · El Archivo Oscuro».
- Navegación de seis secciones con subrayado animado en rojo y sección activa en oro.
- Acciones: buscar (`/`), ambiente sonoro (altavoz), Modo Noche (luna), cuenta y menú móvil.
- Al hacer scroll se vuelve compacta y más opaca.

### Tarjeta de pieza

```
┌──────────────────────────────┐
│ I  [● TESTIMONIO]        ☆   │  ← portada con sigla romana y chip de estado
│                              │
│ EXPEDIENTES                  │  ← tipo (categoría)
│ Expediente 001 · El Hotel…   │  ← título (Cinzel)
│ Cuarenta y siete…            │  ← subtítulo en cursiva, 2 líneas máx.
│ 2021 · España                │  ← año · origen
└──────────────────────────────┘
```

- Portada 16:9 con fondo por categoría y sigla romana gigante translúcida.
- Chip de estado con punto luminoso y color semántico.
- Botón de favorito (estrella) visible solo con sesión iniciada.
- Hover: elevación de 4 px, borde rojo y halo; foco de teclado equivalente.

### Ficha (modal)

Portada 16:7, título, subtítulo, rejilla de metadatos (año, origen, duración/extensión, clasificación),
chip de estado con explicación, sinopsis, etiquetas y acciones (favorito, reproductor si existe
`content_url`). Se cierra con el fondo, con ✕ o con `Escape`; el foco vuelve a la tarjeta de origen.

### Cámara sonora (panel)

- Estado textual («Ambiente en pausa» / «Ambiente activo · archivo» / «pendiente de gesto»).
- Cuatro ambientes: **Archivo**, **Niebla**, **Órgano**, **Latido** (el Modo Noche añade **Noche**).
- Botón de activación y volumen sincronizados con el panel flotante de la cabecera.
- Nota que explica la síntesis en vivo y las reglas de sonido.

## 6. Wireframes

### Portada

```
┌───────────────────────────────────────────────┐
│  URUKAIS · El Archivo Oscuro        🔍 🔊 🌙 👤 │
├───────────────────────────────────────────────┤
│            [ fondo: pasillo gótico ]           │
│        ARCHIVO RESERVADO · TERROR.URUKAIS.COM  │
│                 U R U K A I S                  │
│              E L  A R C H I V O  O S C U R O   │
│    Expedientes, películas, cintas recuperadas… │
│     [ ABRIR EL ARCHIVO ]  [ CÁMARA SONORA ]    │
│           CONTIENE MATERIAL PERTURBADOR        │
│   20 piezas · 6 secciones · 46 etiquetas · 2026│
└───────────────────────────────────────────────┘
```

### Sección

```
┌───────────────────────────────────────────────┐
│  I   EXPEDIENTES ────────────────────────────  │
│      Casos, desapariciones y misterios…        │
│  ┌───────┐ ┌───────┐ ┌───────┐ ┌───────┐      │
│  │tarjeta│ │tarjeta│ │tarjeta│ │tarjeta│ …    │
│  └───────┘ └───────┘ └───────┘ └───────┘      │
└───────────────────────────────────────────────┘
```

### Adaptación móvil (≤ 640 px)

- Menú plegable bajo la cabecera.
- Rejilla a una o dos columnas (`minmax(210px, 1fr)`).
- Estadísticas de portada en rejilla 2×2.
- Panel de volumen de cabecera más estrecho (210 px).

## 7. Modo Noche

Al activarlo (`#btn-noche` o `localStorage: archivo.noche = 1`):

- La imagen de portada se oscurece y enfría (`brightness(.34) saturate(.55) hue-rotate(-10deg)`).
- La viñeta se intensifica y la niebla se vuelve azulada.
- Los tokens de color pasan a tonos más fríos (`--fondo: #020205`, borde azulado).
- El sigilo de la cabecera cambia a azul frío.
- Si el sonido está activo, la cámara sonora cambia al ambiente «Noche» y, al desactivarlo, vuelve a «Archivo».

## 8. Experiencia sonora

| Principio | Aplicación |
|---|---|
| Sin autoplay | El motor solo arranca tras un gesto del usuario (clic o tecla) |
| Control total | Botón de silencio/activación en cabecera y panel; volumen 0–100 |
| Persistencia | Volumen, ambiente y estado activo se guardan en `localStorage` |
| Reanudación segura | Si el usuario dejó el sonido activo, se reanuda con su primer gesto |
| Sin archivos ni derechos | Todo se sintetiza con Web Audio API |
| Ahorro | El contexto se suspende tras 1,6 s de silencio |

**Capas y mezclas** (ganancias relativas y corte del filtro maestro):

| Ambiente | Dron | Viento | Órgano | Latido | Corte |
|---|---|---|---|---|---|
| archivo | 0,50 | 0,22 | — | — | 320 Hz |
| niebla | 0,26 | 0,55 | 0,14 | — | 520 Hz |
| organo | 0,30 | 0,10 | 0,55 | — | 620 Hz |
| latido | 0,34 | 0,14 | — | 0,60 | 240 Hz |
| noche | 0,42 | 0,18 | 0,20 | 0,28 | 280 Hz |

## 9. Accesibilidad

- Enlace «Saltar al contenido» y landmarks semánticos (`header`, `nav`, `main`, `footer`).
- Tarjetas con `role="button"`, `tabindex="0"`, etiqueta `aria-label` y activación con `Enter`/`Espacio`.
- Modales con `role="dialog"`, `aria-modal`, cierre con `Escape` y devolución del foco.
- Contraste alto (texto hueso sobre negro carbón); los estados no dependen solo del color.
- `aria-pressed` en los botones de sonido y Modo Noche; `role="status"` en los avisos.
- Foco visible con contorno dorado (`:focus-visible`).
- `prefers-reduced-motion` respetado.

### Rendimiento de carga

- Las **carátulas se cargan de forma diferida**: la tarjeta lleva `data-foto` y la imagen
  (`--imagen`) se aplica cuando está a menos de 320 px de la pantalla (`IntersectionObserver` en
  `app.js`). Sin soporte de `IntersectionObserver` se aplican todas; hasta entonces se ve el fondo
  de la categoría.
- La imagen de portada para redes (`og-cover.jpg`) no se muestra en la página.
- `nginx` sirve `/img/` con `expires 7d` y el HTML/CSS/JS con revalidación (`expires -1`), de modo que
  reconstruir la imagen del portal basta para publicar cambios sin invalidar toda la caché.

### Lista de comprobación para cambios futuros

- [ ] Nuevo texto sobre fondo: contraste suficiente (texto hueso sobre negro carbón; evitar rojo
      sangre oscuro para texto pequeño).
- [ ] Nuevo control interactivo: alcanzable con `Tab`, activable con `Enter`/`Espacio`, con
      `:focus-visible` visible y `aria-label` o texto asociado.
- [ ] Nueva imagen: texto alternativo descriptivo si aporta información, `aria-hidden` o `alt=""`
      si es decorativa.
- [ ] Nuevo recurso pesado: carga diferida o `loading="lazy"`.
- [ ] `mkdocs build --strict` sin avisos y `make verificar` en verde.

## 10. Textos clave

- Portada: «Archivo reservado · terror.urukais.com».
- Lema: «Expedientes, películas, cintas recuperadas y documentos que nadie firmó».
- Aviso: «Contiene material perturbador. Audiencia madura · +16».
- Cierre: «Un proyecto de Urukais».
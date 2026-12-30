/**
 * URUKAIS — EL ARCHIVO OSCURO · Aplicación del portal
 *
 * - Carga el catálogo desde la API (con instantánea de reserva si no hay red).
 * - Pinta las seis secciones del archivo y las fichas de cada pieza.
 * - Gestiona sesión, favoritos, buscador, Modo Noche y cámara sonora.
 */
import { observarRevelados, iniciarNavegacion, animarContador } from './efectos.js';
import { motor } from './ambiente.js';

/* ------------------------------------------------------------------ */
/* Configuración y estado                                              */
/* ------------------------------------------------------------------ */

const SECCIONES = [
  { id: 'expedientes', sigla: 'I' },
  { id: 'cinemateca', sigla: 'II' },
  { id: 'videos', sigla: 'III' },
  { id: 'biblioteca', sigla: 'IV' },
  { id: 'mitologia', sigla: 'V' },
  { id: 'camara-sonora', sigla: 'VI' },
];

const SIGLAS = Object.fromEntries(SECCIONES.map((s) => [s.id, s.sigla]));

/* Carátulas del banco de imágenes: img/piezas/<slug>.jpg según el manifiesto */
const CARATULAS = new Set();
async function cargarCaratulas() {
  try {
    const respuesta = await fetch('./img/piezas/manifiesto.json');
    if (!respuesta.ok) return;
    const datos = await respuesta.json();
    if (Array.isArray(datos?.piezas)) datos.piezas.forEach((slug) => CARATULAS.add(slug));
  } catch {
    /* sin carátulas disponibles: se usan los fondos por categoría */
  }
}

const ETIQUETAS_ESTADO = {
  documentado: 'Documentado',
  testimonio: 'Testimonio',
  leyenda: 'Leyenda',
  ficcion: 'Ficción',
  original: 'Original',
};

const NOTAS_ESTADO = {
  documentado: 'Hechos respaldados por fuentes, registros o documentación consultable.',
  testimonio: 'Basado en declaraciones de testigos; sin verificación independiente.',
  leyenda: 'Tradición oral o relato sin base documental acreditada.',
  ficcion: 'Obra de ficción. El archivo la cataloga como género, no como caso real.',
  original: 'Pieza creada para el archivo: música, texto o imagen propia.',
};

const estado = {
  piezas: [],
  categorias: [],
  fuente: 'api',
  token: localStorage.getItem('archivo.token') || null,
  usuario: null,
  favoritos: new Set(),
  noche: localStorage.getItem('archivo.noche') === '1',
};

let fichaSlug = null;
let reanudadoRecientemente = false;
let temporizadorAviso = null;

/* ------------------------------------------------------------------ */
/* Utilidades                                                          */
/* ------------------------------------------------------------------ */

const $ = (selector, raiz = document) => raiz.querySelector(selector);
const $$ = (selector, raiz = document) => [...raiz.querySelectorAll(selector)];

/** Escapa texto para insertarlo con seguridad en HTML. */
const esc = (texto) =>
  String(texto ?? '').replace(/[&<>"']/g, (c) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  })[c]);

function etiquetaDuracion(pieza) {
  if (!pieza.duration_minutes) return '';
  return pieza.kind === 'documento'
    ? `${pieza.duration_minutes} pág.`
    : `${pieza.duration_minutes} min`;
}

function avisar(texto) {
  const el = $('#aviso');
  el.textContent = texto;
  el.hidden = false;
  requestAnimationFrame(() => el.classList.add('visible'));
  clearTimeout(temporizadorAviso);
  temporizadorAviso = setTimeout(() => {
    el.classList.remove('visible');
    setTimeout(() => { el.hidden = true; }, 320);
  }, 3600);
}

/** Petición a la API con token y JSON; nunca lanza (devuelve {ok, status, datos}). */
async function peticion(ruta, opciones = {}) {
  try {
    const cabeceras = {
      Accept: 'application/json',
      ...(opciones.body ? { 'Content-Type': 'application/json' } : {}),
      ...(estado.token ? { Authorization: `Bearer ${estado.token}` } : {}),
      ...(opciones.headers || {}),
    };
    const respuesta = await fetch(ruta, { ...opciones, headers: cabeceras });
    let datos = null;
    try { datos = await respuesta.json(); } catch { /* respuesta sin JSON */ }
    return { ok: respuesta.ok, status: respuesta.status, datos };
  } catch {
    return { ok: false, status: 0, datos: null };
  }
}

/* ------------------------------------------------------------------ */
/* Carga del catálogo                                                  */
/* ------------------------------------------------------------------ */

async function cargarCatalogo() {
  // 1) API del archivo
  const api = await peticion('/api/items?limite=200');
  if (api.ok && Array.isArray(api.datos?.items)) {
    estado.piezas = api.datos.items;
    estado.fuente = 'api';
    const cats = await peticion('/api/categorias');
    if (cats.ok && Array.isArray(cats.datos?.categorias)) estado.categorias = cats.datos.categorias;
    return;
  }

  // 2) Instantánea de reserva servida por el propio portal
  try {
    const respuesta = await fetch('./data/catalogo.json');
    const datos = await respuesta.json();
    if (Array.isArray(datos.items)) {
      estado.piezas = datos.items;
      estado.fuente = 'respaldo';
      estado.categorias = SECCIONES.map((s) => ({
        slug: s.id,
        name: s.id,
        piezas: estado.piezas.filter((p) => p.category?.slug === s.id).length,
      }));
      return;
    }
  } catch {
    /* sin datos disponibles */
  }

  estado.piezas = [];
  avisar('No se pudo cargar el catálogo del archivo.');
}

/* ------------------------------------------------------------------ */
/* Renderizado                                                         */
/* ------------------------------------------------------------------ */

function plantillaTarjeta(pieza) {
  const categoria = pieza.category?.slug || '';
  const sigla = SIGLAS[categoria] || '·';
  const fav = estado.favoritos.has(pieza.slug);
  const duracion = etiquetaDuracion(pieza);
  const estadoClase = `estado-${pieza.status}`;
  const tieneCaratula = CARATULAS.has(pieza.slug);

  return `
    <article class="tarjeta revelar" tabindex="0" role="button" data-slug="${esc(pieza.slug)}"
             aria-label="${esc(pieza.title)}${pieza.year ? `, ${pieza.year}` : ''}. Abrir ficha.">
      <div class="tarjeta-portada" data-cat="${esc(categoria)}"${tieneCaratula ? ` data-foto="img/piezas/${esc(pieza.slug)}.jpg"` : ''}>
        <span class="tarjeta-siglo" aria-hidden="true">${sigla}</span>
        <span class="chip ${estadoClase}"><i></i>${esc(ETIQUETAS_ESTADO[pieza.status] || pieza.status)}</span>
        ${duracion ? `<span class="tarjeta-duracion">${esc(duracion)}</span>` : ''}
        ${estado.token ? `<button type="button" class="tarjeta-fav ${fav ? 'activo' : ''}" data-fav="${esc(pieza.slug)}" aria-label="${fav ? 'Quitar de favoritos' : 'Guardar en favoritos'}">${fav ? '★' : '☆'}</button>` : ''}
      </div>
      <div class="tarjeta-cuerpo">
        <p class="tarjeta-tipo">${esc(pieza.category?.name || '')}</p>
        <h3 class="tarjeta-titulo">${esc(pieza.title)}</h3>
        ${pieza.subtitle ? `<p class="tarjeta-sub">${esc(pieza.subtitle)}</p>` : ''}
        <p class="tarjeta-meta">${pieza.year ?? 's. f.'} · ${esc(pieza.country || '—')}</p>
      </div>
    </article>`;
}

/* Carga diferida de carátulas: la imagen se aplica cuando la tarjeta está cerca de
   pantalla (IntersectionObserver) para no descargar 20 JPEG de golpe. Si no hay soporte,
   se aplican todas. El fondo de la categoría queda como respaldo hasta entonces. */
function aplicarFoto(el) {
  const ruta = el?.dataset?.foto;
  if (!ruta) return;
  el.style.setProperty('--imagen', `url('${ruta}')`);
  el.classList.add('con-imagen');
  el.removeAttribute('data-foto');
}

function observarFotos() {
  const pendientes = $$('.tarjeta-portada[data-foto], .ficha-portada[data-foto]');
  if (!pendientes.length) return;
  if (!('IntersectionObserver' in window)) {
    pendientes.forEach(aplicarFoto);
    return;
  }
  const observador = new IntersectionObserver(
    (entradas) => {
      for (const entrada of entradas) {
        if (!entrada.isIntersecting) continue;
        aplicarFoto(entrada.target);
        observador.unobserve(entrada.target);
      }
    },
    { rootMargin: '320px 0px' },
  );
  pendientes.forEach((el) => observador.observe(el));
}

function renderizarSecciones() {
  for (const seccion of SECCIONES) {
    const rejilla = document.getElementById(`rejilla-${seccion.id}`);
    if (!rejilla) continue;
    const piezas = estado.piezas.filter((p) => p.category?.slug === seccion.id);
    rejilla.innerHTML = piezas.map(plantillaTarjeta).join('');
  }
  observarRevelados();
  observarFotos();
}

/** Añade a las tarjetas ya pintadas el botón de favorito (tras iniciar sesión). */
function anadirBotonesFavorito() {
  if (!estado.token) return;
  $$('.tarjeta').forEach((tarjeta) => {
    if (tarjeta.querySelector('[data-fav]')) return;
    const slug = tarjeta.dataset.slug;
    const portada = tarjeta.querySelector('.tarjeta-portada');
    if (!portada || !slug) return;
    const boton = document.createElement('button');
    boton.type = 'button';
    boton.className = 'tarjeta-fav';
    boton.dataset.fav = slug;
    portada.appendChild(boton);
  });
  actualizarBotonesFavorito();
}

/** Sincroniza los botones de favorito con el estado actual. */
function actualizarBotonesFavorito() {
  $$('[data-fav]').forEach((boton) => {
    const activo = estado.favoritos.has(boton.dataset.fav);
    boton.classList.toggle('activo', activo);
    boton.textContent = activo ? '★' : '☆';
    boton.setAttribute('aria-label', activo ? 'Quitar de favoritos' : 'Guardar en favoritos');
  });
  const botonFicha = $('[data-fav-slug]');
  if (botonFicha) {
    const activo = estado.favoritos.has(botonFicha.dataset.favSlug);
    botonFicha.textContent = activo ? '★ En favoritos' : '☆ Guardar en favoritos';
  }
}

function actualizarEstadisticasPortada() {
  const etiquetas = new Set();
  for (const pieza of estado.piezas) {
    for (const etiqueta of pieza.tags || []) etiquetas.add(etiqueta.slug);
  }

  const piezasEl = $('[data-contador="piezas"]');
  const seccionesEl = $('[data-contador="secciones"]');
  const etiquetasEl = $('[data-contador="etiquetas"]');
  const anioEl = $('[data-contador="anio"]');

  if (piezasEl) animarContador(piezasEl, estado.piezas.length);
  if (seccionesEl) animarContador(seccionesEl, SECCIONES.length);
  if (etiquetasEl) animarContador(etiquetasEl, etiquetas.size);
  if (anioEl) anioEl.textContent = '2026';
}

/* ------------------------------------------------------------------ */
/* Modales                                                             */
/* ------------------------------------------------------------------ */

let ultimoFoco = null;

function abrirModal(id) {
  const modal = document.getElementById(id);
  if (!modal) return;
  ultimoFoco = document.activeElement;
  modal.hidden = false;
  document.body.style.overflow = 'hidden';
  const foco = modal.querySelector('input, .boton, button:not(.modal-cerrar)');
  setTimeout(() => { try { foco?.focus(); } catch { /* sin foco */ } }, 60);
}

function cerrarModal(modal) {
  if (!modal || modal.hidden) return;
  modal.hidden = true;
  document.body.style.overflow = '';
  if (ultimoFoco && typeof ultimoFoco.focus === 'function') {
    try { ultimoFoco.focus(); } catch { /* sin foco */ }
  }
}

function cerrarTodosLosModales() {
  $$('.modal').forEach((modal) => cerrarModal(modal));
}

/* ------------------------------------------------------------------ */
/* Ficha de pieza                                                      */
/* ------------------------------------------------------------------ */

function plantillaFicha(pieza) {
  const categoria = pieza.category?.slug || '';
  const sigla = SIGLAS[categoria] || '·';
  const esFav = estado.favoritos.has(pieza.slug);
  const estadoClase = `estado-${pieza.status}`;
  const tieneCaratula = CARATULAS.has(pieza.slug);

  const acciones = [];
  if (estado.token) {
    acciones.push(
      `<button type="button" class="boton" data-fav-slug="${esc(pieza.slug)}">${esFav ? '★ En favoritos' : '☆ Guardar en favoritos'}</button>`,
    );
  } else {
    acciones.push(`<button type="button" class="boton boton-fantasma" data-abrir-cuenta="1">Inicia sesión para guardar</button>`);
  }
  if (pieza.content_url) {
    acciones.push(`<a class="boton" href="${esc(pieza.content_url)}" target="_blank" rel="noopener">Abrir en el reproductor</a>`);
  }

  return `
    <div class="ficha-portada" data-cat="${esc(categoria)}"${tieneCaratula ? ` data-foto="img/piezas/${esc(pieza.slug)}.jpg"` : ''}>
      <span class="ficha-siglo" aria-hidden="true">${sigla}</span>
    </div>
    <div class="ficha-cuerpo">
      <p class="ficha-tipo">${esc(pieza.category?.name || '')} · ${esc(pieza.kind || '')}</p>
      <h2 class="ficha-titulo" id="ficha-titulo">${esc(pieza.title)}</h2>
      ${pieza.subtitle ? `<p class="ficha-sub">${esc(pieza.subtitle)}</p>` : ''}

      <ul class="ficha-meta">
        ${pieza.year ? `<li><span>Año</span><strong>${esc(pieza.year)}</strong></li>` : ''}
        ${pieza.country ? `<li><span>Origen</span><strong>${esc(pieza.country)}</strong></li>` : ''}
        ${pieza.duration_minutes ? `<li><span>${pieza.kind === 'documento' ? 'Extensión' : 'Duración'}</span><strong>${esc(etiquetaDuracion(pieza))}</strong></li>` : ''}
        ${pieza.classification ? `<li><span>Clasificación</span><strong>${esc(pieza.classification)}</strong></li>` : ''}
      </ul>

      <p class="ficha-estado">
        <span class="chip ${estadoClase}"><i></i>${esc(ETIQUETAS_ESTADO[pieza.status] || pieza.status)}</span>
        <span>${esc(NOTAS_ESTADO[pieza.status] || '')}</span>
      </p>

      <p class="ficha-sinopsis">${esc(pieza.synopsis)}</p>

      ${pieza.tags?.length ? `
        <ul class="ficha-etiquetas" aria-label="Etiquetas">
          ${pieza.tags.map((t) => `<li class="ficha-etiqueta">${esc(t.name)}</li>`).join('')}
        </ul>` : ''}

      <div class="ficha-acciones">${acciones.join('')}</div>
      <p class="ficha-nota">Ficha nº ${esc(pieza.id)} · consultada en terror.urukais.com · ${estado.fuente === 'respaldo' ? 'instantánea local' : 'catálogo en línea'}.</p>
    </div>`;
}

function abrirFicha(slug) {
  const pieza = estado.piezas.find((p) => p.slug === slug);
  if (!pieza) return;
  fichaSlug = slug;
  $('#ficha-contenido').innerHTML = plantillaFicha(pieza);
  observarFotos();
  abrirModal('modal-ficha');
}

/* ------------------------------------------------------------------ */
/* Buscador                                                            */
/* ------------------------------------------------------------------ */

function buscarPiezas(termino) {
  const palabras = termino.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (!palabras.length) return [];
  return estado.piezas
    .filter((pieza) => {
      const texto = [
        pieza.title,
        pieza.subtitle,
        pieza.synopsis,
        pieza.country,
        pieza.category?.name,
        ...(pieza.tags || []).map((t) => t.name),
      ].join(' ').toLowerCase();
      return palabras.every((palabra) => texto.includes(palabra));
    })
    .slice(0, 8);
}

function renderizarResultadosBusqueda(termino) {
  const lista = $('#buscar-resultados');
  const vacio = $('#buscar-vacio');
  const resultados = buscarPiezas(termino);

  lista.innerHTML = resultados
    .map(
      (p) => `
      <li>
        <button type="button" data-resultado="${esc(p.slug)}">
          <span class="resultado-titulo">${esc(p.title)}</span>
          <span class="resultado-cat">${esc(p.category?.name || '')}${p.year ? ` · ${esc(p.year)}` : ''}</span>
        </button>
      </li>`,
    )
    .join('');
  vacio.hidden = Boolean(resultados.length) || !termino.trim();
}

/* ------------------------------------------------------------------ */
/* Cuenta, sesión y favoritos                                          */
/* ------------------------------------------------------------------ */

function plantillaCuenta() {
  const { usuario } = estado;
  if (usuario) {
    return `
      <h2 class="modal-titulo" id="cuenta-titulo">Mi cuenta</h2>
      <div class="cuenta-sesion">
        <p class="cuenta-sesion-datos">Sesión iniciada como <strong>${esc(usuario.username)}</strong> · rol <strong>${esc(usuario.role)}</strong></p>
        <p class="cuenta-ayuda">${estado.favoritos.size} pieza(s) guardada(s) en favoritos. El historial y los favoritos se conservan en el servidor del archivo.</p>
        <button type="button" class="boton boton-fantasma" id="btn-cerrar-sesion">Cerrar sesión</button>
      </div>`;
  }

  return `
    <h2 class="modal-titulo" id="cuenta-titulo">Acceso al archivo</h2>
    <div class="cuenta-pestanas" role="tablist" aria-label="Acceder o crear cuenta">
      <button type="button" class="cuenta-pestana activa" id="pestana-login" data-pestana="login" role="tab" aria-selected="true">Iniciar sesión</button>
      <button type="button" class="cuenta-pestana" id="pestana-registro" data-pestana="registro" role="tab" aria-selected="false">Crear cuenta</button>
    </div>

    <form class="cuenta-formulario" id="form-login" novalidate>
      <div class="campo">
        <label class="campo-etiqueta" for="login-usuario">Usuario o correo</label>
        <input class="campo-entrada" id="login-usuario" name="usuario" type="text" autocomplete="username" required>
      </div>
      <div class="campo">
        <label class="campo-etiqueta" for="login-password">Contraseña</label>
        <input class="campo-entrada" id="login-password" name="password" type="password" autocomplete="current-password" required>
      </div>
      <p class="cuenta-error" id="error-login" role="alert"></p>
      <button type="submit" class="boton">Entrar</button>
      <p class="cuenta-ayuda">La cuenta permite guardar favoritos y consultar el historial de piezas vistas.</p>
    </form>

    <form class="cuenta-formulario" id="form-registro" hidden novalidate>
      <div class="campo">
        <label class="campo-etiqueta" for="registro-usuario">Usuario (3–24 caracteres)</label>
        <input class="campo-entrada" id="registro-usuario" name="username" type="text" autocomplete="username" required>
      </div>
      <div class="campo">
        <label class="campo-etiqueta" for="registro-email">Correo electrónico</label>
        <input class="campo-entrada" id="registro-email" name="email" type="email" autocomplete="email" required>
      </div>
      <div class="campo">
        <label class="campo-etiqueta" for="registro-password">Contraseña (mínimo 8 caracteres)</label>
        <input class="campo-entrada" id="registro-password" name="password" type="password" autocomplete="new-password" required>
      </div>
      <p class="cuenta-error" id="error-registro" role="alert"></p>
      <button type="submit" class="boton">Crear cuenta</button>
      <p class="cuenta-ayuda">Solo almacenamos tu usuario, correo y un hash de la contraseña. Nada más.</p>
    </form>`;
}

function abrirCuenta() {
  const cont = $('#cuenta-contenido');
  cont.innerHTML = plantillaCuenta();
  abrirModal('modal-cuenta');

  if (estado.usuario) {
    $('#btn-cerrar-sesion')?.addEventListener('click', () => cerrarSesion());
    return;
  }

  // Pestañas
  const pestanas = $$('[data-pestana]', cont);
  const formularios = { login: $('#form-login'), registro: $('#form-registro') };
  pestanas.forEach((pestana) => {
    pestana.addEventListener('click', () => {
      const activa = pestana.dataset.pestana;
      pestanas.forEach((p) => {
        const esActiva = p === pestana;
        p.classList.toggle('activa', esActiva);
        p.setAttribute('aria-selected', String(esActiva));
      });
      Object.entries(formularios).forEach(([nombre, formulario]) => {
        formulario.hidden = nombre !== activa;
      });
    });
  });

  // Inicio de sesión
  formularios.login.addEventListener('submit', async (evento) => {
    evento.preventDefault();
    const errorEl = $('#error-login');
    errorEl.textContent = '';
    const datos = new FormData(evento.target);
    const { ok, datos: respuesta } = await peticion('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username: datos.get('usuario'), password: datos.get('password') }),
    });
    if (!ok) {
      errorEl.textContent = respuesta?.mensaje || 'No se pudo iniciar sesión. ¿Está disponible el servidor del archivo?';
      return;
    }
    guardarSesion(respuesta);
    avisar('Sesión iniciada. Bienvenido al archivo.');
    cerrarTodosLosModales();
  });

  // Registro
  formularios.registro.addEventListener('submit', async (evento) => {
    evento.preventDefault();
    const errorEl = $('#error-registro');
    errorEl.textContent = '';
    const datos = new FormData(evento.target);
    const { ok, datos: respuesta } = await peticion('/api/auth/registro', {
      method: 'POST',
      body: JSON.stringify({
        username: datos.get('username'),
        email: datos.get('email'),
        password: datos.get('password'),
      }),
    });
    if (!ok) {
      errorEl.textContent = respuesta?.mensaje || 'No se pudo crear la cuenta. ¿Está disponible el servidor del archivo?';
      return;
    }
    guardarSesion(respuesta);
    avisar('Cuenta creada. Ya puedes guardar piezas en favoritos.');
    cerrarTodosLosModales();
  });
}

function guardarSesion(respuesta) {
  estado.token = respuesta.token;
  estado.usuario = respuesta.usuario;
  localStorage.setItem('archivo.token', estado.token);
  cargarFavoritos().then(() => {
    anadirBotonesFavorito();
    actualizarBotonesFavorito();
  });
}

async function restaurarSesion() {
  if (!estado.token) return;
  const { ok, datos } = await peticion('/api/auth/me');
  if (!ok || !datos?.usuario) {
    cerrarSesion({ silencioso: true });
    return;
  }
  estado.usuario = datos.usuario;
  await cargarFavoritos();
  anadirBotonesFavorito();
  actualizarBotonesFavorito();
}

async function cargarFavoritos() {
  if (!estado.token) {
    estado.favoritos = new Set();
    return;
  }
  const { ok, datos } = await peticion('/api/favoritos');
  estado.favoritos = new Set(ok && Array.isArray(datos?.items) ? datos.items.map((i) => i.slug) : []);
}

function cerrarSesion({ silencioso = false } = {}) {
  estado.token = null;
  estado.usuario = null;
  estado.favoritos = new Set();
  localStorage.removeItem('archivo.token');
  $$('[data-fav]').forEach((boton) => boton.remove());
  if (!silencioso) {
    avisar('Sesión cerrada. El archivo sigue abierto.');
    if (!$('#modal-cuenta').hidden) cerrarTodosLosModales();
  }
}

async function alternarFavorito(slug) {
  const pieza = estado.piezas.find((p) => p.slug === slug);
  if (!pieza) return;

  if (!estado.token) {
    avisar('Inicia sesión para guardar piezas en favoritos.');
    abrirCuenta();
    return;
  }

  const eraFavorita = estado.favoritos.has(slug);
  if (eraFavorita) estado.favoritos.delete(slug);
  else estado.favoritos.add(slug);
  actualizarBotonesFavorito();

  const { ok } = await peticion(`/api/favoritos/${pieza.id}`, {
    method: eraFavorita ? 'DELETE' : 'POST',
  });

  if (!ok) {
    if (eraFavorita) estado.favoritos.add(slug);
    else estado.favoritos.delete(slug);
    actualizarBotonesFavorito();
    avisar('No se pudo actualizar favoritos. ¿Está disponible el servidor?');
    return;
  }
  avisar(eraFavorita ? 'Pieza eliminada de favoritos.' : 'Pieza guardada en favoritos.');
}

/* ------------------------------------------------------------------ */
/* Modo Noche                                                          */
/* ------------------------------------------------------------------ */

function aplicarNoche(activa, { silencioso = false } = {}) {
  estado.noche = activa;
  document.body.classList.toggle('noche', activa);
  document.documentElement.dataset.noche = activa ? 'on' : 'off';
  localStorage.setItem('archivo.noche', activa ? '1' : '0');

  const boton = $('#btn-noche');
  boton.setAttribute('aria-pressed', String(activa));
  boton.setAttribute('aria-label', activa ? 'Desactivar modo noche' : 'Activar modo noche');

  if (!silencioso) {
    // La cámara sonora cambia de ambiente automáticamente
    if (motor.estaActivo) {
      if (activa) motor.fijarPredefinido('noche');
      else if (motor.predefinidoActual === 'noche') motor.fijarPredefinido('archivo');
    }
    avisar(activa ? 'Modo Noche activado: la luz baja y el ambiente se enfría.' : 'Modo Noche desactivado.');
  }
}

/* ------------------------------------------------------------------ */
/* Controles                                                           */
/* ------------------------------------------------------------------ */

function conectarControles() {
  /* Menú móvil */
  const botonMenu = $('#btn-menu');
  const menu = $('#menu');
  botonMenu.addEventListener('click', () => {
    const abierto = menu.classList.toggle('abierto');
    botonMenu.setAttribute('aria-expanded', String(abierto));
    botonMenu.setAttribute('aria-label', abierto ? 'Cerrar menú' : 'Abrir menú');
  });
  $$('#menu a').forEach((enlace) => {
    enlace.addEventListener('click', () => {
      menu.classList.remove('abierto');
      botonMenu.setAttribute('aria-expanded', 'false');
    });
  });

  /* Buscador */
  $('#btn-buscar').addEventListener('click', () => {
    $('#buscar-entrada').value = '';
    $('#buscar-resultados').innerHTML = '';
    $('#buscar-vacio').hidden = true;
    abrirModal('modal-buscar');
    setTimeout(() => $('#buscar-entrada').focus(), 80);
  });

  $('#buscar-entrada').addEventListener('input', (evento) => {
    renderizarResultadosBusqueda(evento.target.value);
  });

  $('#buscar-resultados').addEventListener('click', (evento) => {
    const boton = evento.target.closest('[data-resultado]');
    if (!boton) return;
    cerrarModal($('#modal-buscar'));
    abrirFicha(boton.dataset.resultado);
  });

  /* Atajo «/» para buscar */
  document.addEventListener('keydown', (evento) => {
    if (evento.key !== '/' || evento.ctrlKey || evento.metaKey || evento.altKey) return;
    const objetivo = evento.target;
    const escribiendo = objetivo instanceof HTMLElement &&
      (['INPUT', 'TEXTAREA', 'SELECT'].includes(objetivo.tagName) || objetivo.isContentEditable);
    if (escribiendo) return;
    evento.preventDefault();
    $('#btn-buscar').click();
  });

  /* Modo Noche */
  $('#btn-noche').addEventListener('click', () => aplicarNoche(!estado.noche));

  /* Cuenta */
  $('#btn-cuenta').addEventListener('click', () => abrirCuenta());

  /* Rejillas: clic y teclado sobre tarjetas */
  for (const seccion of SECCIONES) {
    const rejilla = document.getElementById(`rejilla-${seccion.id}`);
    if (!rejilla) continue;

    rejilla.addEventListener('click', (evento) => {
      const fav = evento.target.closest('[data-fav]');
      if (fav) {
        evento.stopPropagation();
        alternarFavorito(fav.dataset.fav);
        return;
      }
      const tarjeta = evento.target.closest('.tarjeta');
      if (tarjeta) abrirFicha(tarjeta.dataset.slug);
    });

    rejilla.addEventListener('keydown', (evento) => {
      if (evento.key !== 'Enter' && evento.key !== ' ') return;
      if (evento.target.closest('[data-fav]')) return;
      const tarjeta = evento.target.closest('.tarjeta');
      if (tarjeta) {
        evento.preventDefault();
        abrirFicha(tarjeta.dataset.slug);
      }
    });
  }

  /* Ficha: acciones delegadas */
  $('#ficha-contenido').addEventListener('click', (evento) => {
    const fav = evento.target.closest('[data-fav-slug]');
    if (fav) {
      alternarFavorito(fav.dataset.favSlug);
      return;
    }
    const cuenta = evento.target.closest('[data-abrir-cuenta]');
    if (cuenta) {
      cerrarModal($('#modal-ficha'));
      abrirCuenta();
    }
  });

  /* Modales: cerrar con fondo, botón ✕ o Escape */
  $$('.modal').forEach((modal) => {
    modal.addEventListener('click', (evento) => {
      if (evento.target.closest('[data-cerrar]')) cerrarModal(modal);
    });
  });

  document.addEventListener('keydown', (evento) => {
    if (evento.key === 'Escape') cerrarTodosLosModales();
  });
}

function conectarAudio() {
  const botonCabecera = $('#btn-sonido');
  const panel = $('#panel-sonido');
  const rangoCabecera = $('#volumen-cabecera');
  const valorCabecera = $('#volumen-cabecera-valor');
  const botonCamara = $('#cam-sonido-toggle');
  const rangoCamara = $('#cam-volumen');
  const valorCamara = $('#cam-volumen-valor');
  const estadoCamara = $('#cam-estado');
  const botonesPreset = $$('.preset[data-preset]');
  // Modular: slider «Sombra» + XY pad
  const rangoSombra = $('#cam-sombra');
  const valorSombra = $('#cam-sombra-valor');
  const pad = $('#cam-pad');
  const puntoPad = $('#cam-pad-punto');
  const valorXY = $('#cam-xy-valor');
  const botonCentrar = $('#cam-pad-centrar');
  const botonModular = $('#cam-modular-toggle');
  const panelModular = $('#cam-modular-panel');
  const botonCerrarModular = $('#cam-modular-cerrar');

  const reflejar = () => {
    const activo = motor.estaActivo;
    const pendiente = motor.pendiente;
    const porcentaje = String(Math.round(motor.volumenActual * 100));

    // Cabecera
    botonCabecera.setAttribute('aria-pressed', String(activo));
    botonCabecera.setAttribute('aria-label', activo ? 'Desactivar ambiente sonoro' : 'Activar ambiente sonoro');
    panel.hidden = !activo;
    rangoCabecera.value = porcentaje;
    valorCabecera.textContent = porcentaje;

    // Cámara sonora
    botonCamara.setAttribute('aria-pressed', String(activo));
    botonCamara.textContent = activo ? 'Detener ambiente' : 'Activar ambiente';
    rangoCamara.value = porcentaje;
    valorCamara.textContent = porcentaje;

    if (activo) {
      estadoCamara.dataset.estado = 'activo';
      estadoCamara.textContent = `Ambiente activo · ${motor.predefinidoActual}`;
    } else if (pendiente) {
      estadoCamara.dataset.estado = 'pendiente';
      estadoCamara.textContent = 'Ambiente en pausa · toca en cualquier parte para reanudar';
    } else {
      estadoCamara.dataset.estado = 'pausa';
      estadoCamara.textContent = 'Ambiente en pausa';
    }

    for (const boton of botonesPreset) {
      boton.classList.toggle('activo', boton.dataset.preset === motor.predefinidoActual);
    }

    // Modular: Sombra y XY pad (visibles siempre; deshabilitados si el sonido está apagado)
    const sombra = Math.round(motor.sombraActual);
    const { x, y } = motor.xyActual;
    rangoSombra.value = String(sombra);
    valorSombra.textContent = String(sombra);
    puntoPad.style.left = `${x}%`;
    puntoPad.style.bottom = `${y}%`;
    valorXY.textContent = `${Math.round(x)} / ${Math.round(y)}`;
    pad.setAttribute('aria-valuenow', String(Math.round(x)));
    pad.setAttribute('aria-valuetext', `Tensión ${Math.round(x)}, inestabilidad ${Math.round(y)}`);

    rangoSombra.disabled = !activo;
    pad.classList.toggle('inactivo', !activo);
    pad.setAttribute('aria-disabled', String(!activo));
    const aviso = 'Activa la cámara sonora para modular';
    if (activo) {
      rangoSombra.removeAttribute('title');
      pad.removeAttribute('title');
    } else {
      rangoSombra.title = aviso;
      pad.title = aviso;
    }
  };

  const alternar = () => {
    if (reanudadoRecientemente) {
      reanudadoRecientemente = false; // el gesto que reanudó ya cuenta como clic
      return;
    }
    motor.alternar();
  };

  botonCabecera.addEventListener('click', alternar);
  botonCamara.addEventListener('click', alternar);

  const alMoverVolumen = (evento) => {
    motor.fijarVolumen(Number(evento.target.value) / 100);
  };
  rangoCabecera.addEventListener('input', alMoverVolumen);
  rangoCamara.addEventListener('input', alMoverVolumen);

  for (const boton of botonesPreset) {
    boton.addEventListener('click', () => motor.fijarPredefinido(boton.dataset.preset));
  }

  // Slider «Sombra»
  rangoSombra.addEventListener('input', (evento) => {
    motor.fijarSombra(Number(evento.target.value));
  });

  // XY pad: ratón y táctil (Pointer Events) + teclado
  let arrastrandoPad = false;
  const aplicarPadDesdeEvento = (evento) => {
    const rect = pad.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const x = ((evento.clientX - rect.left) / rect.width) * 100;
    const y = ((rect.bottom - evento.clientY) / rect.height) * 100;
    motor.fijarXY(x, y);
  };
  pad.addEventListener('pointerdown', (evento) => {
    if (!motor.estaActivo) return;
    arrastrandoPad = true;
    try { pad.setPointerCapture(evento.pointerId); } catch { /* sin captura: seguimos con pointermove */ }
    aplicarPadDesdeEvento(evento);
  });
  pad.addEventListener('pointermove', (evento) => {
    if (arrastrandoPad) aplicarPadDesdeEvento(evento);
  });
  const soltarPad = () => { arrastrandoPad = false; };
  pad.addEventListener('pointerup', soltarPad);
  pad.addEventListener('pointercancel', soltarPad);
  pad.addEventListener('keydown', (evento) => {
    if (!motor.estaActivo) return;
    const paso = evento.shiftKey ? 10 : 5;
    const { x, y } = motor.xyActual;
    let nx = x;
    let ny = y;
    switch (evento.key) {
      case 'ArrowLeft': nx -= paso; break;
      case 'ArrowRight': nx += paso; break;
      case 'ArrowUp': ny += paso; break;
      case 'ArrowDown': ny -= paso; break;
      case 'Home': nx = 50; ny = 50; break;
      default: return;
    }
    evento.preventDefault();
    motor.fijarXY(nx, ny);
  });

  botonCentrar.addEventListener('click', () => motor.centrarXY());

  // Panel modular en móvil: botón «Modular» y «Ocultar»
  const alternarPanelModular = (visible) => {
    panelModular.classList.toggle('abierto', visible);
    botonModular.setAttribute('aria-expanded', String(visible));
  };
  botonModular.addEventListener('click', () => alternarPanelModular(!panelModular.classList.contains('abierto')));
  botonCerrarModular.addEventListener('click', () => alternarPanelModular(false));

  motor.suscribir(reflejar);
  reflejar();

  // Si el usuario dejó el sonido activo, se reanuda con su primer gesto
  if (motor.pendiente) {
    const reanudar = () => {
      document.removeEventListener('pointerdown', reanudar);
      document.removeEventListener('keydown', reanudar);
      reanudadoRecientemente = true;
      setTimeout(() => { reanudadoRecientemente = false; }, 600);
      motor.activar();
    };
    document.addEventListener('pointerdown', reanudar);
    document.addEventListener('keydown', reanudar);
  }
}

/* ------------------------------------------------------------------ */
/* Estado del archivo en el pie                                        */
/* ------------------------------------------------------------------ */

/** Consulta /api/salud y pinta la insignia del pie: en línea o sin conexión. */
async function actualizarEstadoArchivo() {
  const el = $('#estado-archivo');
  if (!el) return;

  const control = new AbortController();
  const temporizador = setTimeout(() => control.abort(), 4000);
  try {
    const respuesta = await fetch('/api/salud', { signal: control.signal });
    const datos = await respuesta.json().catch(() => null);
    const enLinea = respuesta.ok && datos?.estado === 'ok';
    el.dataset.estado = enLinea ? 'en-linea' : 'sin-conexion';
    el.textContent = enLinea
      ? 'Archivo en línea · API y base de datos conectadas'
      : 'Archivo degradado · sin conexión con la base de datos';
  } catch {
    el.dataset.estado = 'sin-conexion';
    el.textContent = 'Sin conexión con el archivo';
  } finally {
    clearTimeout(temporizador);
  }
}

/* ------------------------------------------------------------------ */
/* Arranque                                                            */
/* ------------------------------------------------------------------ */

async function iniciar() {
  aplicarNoche(estado.noche, { silencioso: true });

  // La insignia del pie se actualiza ya, en paralelo al resto del arranque.
  actualizarEstadoArchivo();

  await Promise.all([cargarCatalogo(), cargarCaratulas()]);
  renderizarSecciones();
  actualizarEstadisticasPortada();

  iniciarNavegacion();
  conectarControles();
  conectarAudio();

  if (estado.token) restaurarSesion();

  // Si la URL trae un ancla, el navegador se encarga del desplazamiento
  if (estado.fuente === 'respaldo') {
    console.info('[archivo] Catálogo servido desde la instantánea local (API no disponible).');
  }
}

iniciar();
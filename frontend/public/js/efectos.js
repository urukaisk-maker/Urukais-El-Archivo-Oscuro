/**
 * URUKAIS — EL ARCHIVO OSCURO · Efectos de interfaz
 * Revelado al hacer scroll, contadores animados, scrollspy y cabecera compacta.
 */

let observadorRevelado = null;

/** Registra los elementos .revelar para que aparezcan al entrar en pantalla. */
export function observarRevelados() {
  const elementos = document.querySelectorAll('.revelar:not(.visible)');

  if (!('IntersectionObserver' in window)) {
    elementos.forEach((el) => el.classList.add('visible'));
    return;
  }

  if (!observadorRevelado) {
    observadorRevelado = new IntersectionObserver(
      (entradas) => {
        for (const entrada of entradas) {
          if (!entrada.isIntersecting) continue;
          const el = entrada.target;
          el.classList.add('visible');
          observadorRevelado.unobserve(el);
          // Liberar el retardo escalonado para no afectar a otros transitions
          setTimeout(() => { el.style.transitionDelay = ''; }, 900);
        }
      },
      { threshold: 0.12, rootMargin: '0px 0px -40px 0px' },
    );
  }

  elementos.forEach((el, indice) => {
    el.style.transitionDelay = `${Math.min(indice % 6, 5) * 55}ms`;
    observadorRevelado.observe(el);
  });
}

/** Anima un contador numérico (respeta prefers-reduced-motion). */
export function animarContador(elemento, valor, duracion = 1400) {
  const objetivo = Number(valor) || 0;
  const reducir = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  if (reducir || objetivo === 0) {
    elemento.textContent = String(objetivo);
    return;
  }

  const inicio = performance.now();
  const paso = (ahora) => {
    const t = Math.min((ahora - inicio) / duracion, 1);
    const suavizado = 1 - Math.pow(1 - t, 3);
    elemento.textContent = String(Math.round(objetivo * suavizado));
    if (t < 1) requestAnimationFrame(paso);
  };
  requestAnimationFrame(paso);
}

/** Cabecera compacta al hacer scroll y resaltado de la sección activa. */
export function iniciarNavegacion() {
  const cabecera = document.getElementById('cabecera');
  const enlaces = [...document.querySelectorAll('.menu a[data-seccion]')];
  const secciones = enlaces
    .map((a) => document.getElementById(a.dataset.seccion))
    .filter(Boolean);

  const alDesplazar = () => {
    if (cabecera) cabecera.classList.toggle('compacta', window.scrollY > 40);
  };
  window.addEventListener('scroll', alDesplazar, { passive: true });
  alDesplazar();

  if (!('IntersectionObserver' in window)) return;

  const espia = new IntersectionObserver(
    (entradas) => {
      for (const entrada of entradas) {
        if (!entrada.isIntersecting) continue;
        enlaces.forEach((a) => {
          const activo = a.dataset.seccion === entrada.target.id;
          a.classList.toggle('activo', activo);
          if (activo) a.setAttribute('aria-current', 'true');
          else a.removeAttribute('aria-current');
        });
      }
    },
    { rootMargin: '-45% 0px -50% 0px' },
  );

  secciones.forEach((seccion) => espia.observe(seccion));
}
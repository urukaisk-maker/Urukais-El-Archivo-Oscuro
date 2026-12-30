/**
 * URUKAIS — EL ARCHIVO OSCURO · Cámara sonora
 * Motor de ambiente sintetizado en vivo con Web Audio API: dron, viento,
 * órgano y latido. Sin archivos externos ni derechos de terceros.
 *
 * Reglas de la casa:
 *   - Nunca arranca sin un gesto del usuario (política de autoplay).
 *   - Recuerda volumen y ambiente preferido en este dispositivo.
 *   - Se puede silenciar o detener en cualquier momento.
 */

const CLAVE = 'archivo.audio';
const CLAVE_SOMBRA = 'urukais.camara.sombra';
const CLAVE_XY = 'urukais.camara.xy';

/** Mezclas disponibles (ganancias relativas de cada capa y corte del filtro). */
export const PREDEFINIDOS = {
  archivo: { drone: 0.5, viento: 0.22, organo: 0.0, latido: 0.0, corte: 320 },
  niebla: { drone: 0.26, viento: 0.55, organo: 0.14, latido: 0.0, corte: 520 },
  organo: { drone: 0.3, viento: 0.1, organo: 0.55, latido: 0.0, corte: 620 },
  latido: { drone: 0.34, viento: 0.14, organo: 0.0, latido: 0.6, corte: 240 },
  noche: { drone: 0.42, viento: 0.18, organo: 0.2, latido: 0.28, corte: 280 },
};

/** Tabla de modulación por ambiente (no global): a qué capa y oscilador aplican los ejes del XY pad. */
export const MAPEO_AMBIENTE = {
  archivo: { lfoCapa: 'drone', detuneCapa: 'drone' },
  niebla: { lfoCapa: 'viento', detuneCapa: 'drone' }, // sin oscilador propio: X modula la ganancia de la capa de ruido
  organo: { lfoCapa: 'organo', detuneCapa: 'organo' },
  latido: { lfoCapa: 'latido', detuneCapa: 'latido' },
  noche: { lfoCapa: 'drone', detuneCapa: 'drone' },
};

const CAPAS = ['drone', 'viento', 'organo', 'latido'];

class MotorAmbiental {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.filtro = null;
    this.capas = {};
    this.activo = false;
    this.volumen = 0.35;
    this.predefinido = 'archivo';
    this.sombra = 0;            // 0..100 · 0 = Archivo limpio, 100 = Abismo
    this.xy = { x: 50, y: 50 }; // X = Tensión, Y = Inestabilidad (0..100)
    this.activoPendiente = false;
    this.oyentes = new Set();
    this._temporizadorSuspension = null;
    this._cargarPreferencias();
  }

  /* --------------------------- Preferencias --------------------------- */

  _cargarPreferencias() {
    try {
      const guardado = JSON.parse(localStorage.getItem(CLAVE) || '{}');
      if (typeof guardado.volumen === 'number') {
        this.volumen = Math.min(Math.max(guardado.volumen, 0), 1);
      }
      if (typeof guardado.predefinido === 'string' && PREDEFINIDOS[guardado.predefinido]) {
        this.predefinido = guardado.predefinido;
      }
      // Modular: sombra y coordenadas del XY pad, con sus propias claves
      const sombraGuardada = localStorage.getItem(CLAVE_SOMBRA);
      if (sombraGuardada !== null && Number.isFinite(Number(sombraGuardada))) {
        this.sombra = Math.min(Math.max(Number(sombraGuardada), 0), 100);
      }
      try {
        const xyGuardado = JSON.parse(localStorage.getItem(CLAVE_XY) || 'null');
        if (xyGuardado && Number.isFinite(Number(xyGuardado.x)) && Number.isFinite(Number(xyGuardado.y))) {
          this.xy = {
            x: Math.min(Math.max(Number(xyGuardado.x), 0), 100),
            y: Math.min(Math.max(Number(xyGuardado.y), 0), 100),
          };
        }
      } catch {
        /* coordenadas inválidas: se queda el centro (50/50) */
      }
      // El sonido nunca arranca solo: queda «pendiente» hasta un gesto del usuario
      this.activoPendiente = Boolean(guardado.activo);
    } catch {
      this.activoPendiente = false;
    }
  }

  _guardar() {
    try {
      localStorage.setItem(
        CLAVE,
        JSON.stringify({
          activo: this.activo,
          volumen: this.volumen,
          predefinido: this.predefinido,
        }),
      );
    } catch {
      /* almacenamiento no disponible: seguimos sin persistir */
    }
  }

  /* ----------------------------- Observers ---------------------------- */

  suscribir(fn) {
    this.oyentes.add(fn);
    return () => this.oyentes.delete(fn);
  }

  _notificar() {
    for (const fn of this.oyentes) {
      try { fn(this); } catch { /* un oyente roto no detiene el motor */ }
    }
  }

  /* --------------------------- Construcción --------------------------- */

  _asegurar() {
    if (this.ctx) return;

    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) throw new Error('Web Audio API no disponible en este navegador');

    this.ctx = new AudioCtx();

    // Maestro → salida
    this.master = this.ctx.createGain();
    this.master.gain.value = 0;
    this.master.connect(this.ctx.destination);

    // Filtro común que da el color general de cada ambiente
    this.filtro = this.ctx.createBiquadFilter();
    this.filtro.type = 'lowpass';
    this.filtro.frequency.value = PREDEFINIDOS[this.predefinido].corte;
    this.filtro.Q.value = 0.6;

    // Filtro maestro de «sombra»: 8000 Hz en 0 (limpio) → 400 Hz en 100 (abismo)
    this.sombraFiltro = this.ctx.createBiquadFilter();
    this.sombraFiltro.type = 'lowpass';
    this.sombraFiltro.frequency.value = 8000;
    this.sombraFiltro.Q.value = 0.9;

    // Capa de corrupción en paralelo: distorsión suave con ganancia 0 → 0.35
    this.curvaCorrupcion = this.ctx.createWaveShaper();
    const curva = new Float32Array(1024);
    for (let i = 0; i < curva.length; i++) {
      const x = (i / (curva.length - 1)) * 2 - 1;
      curva[i] = Math.tanh(x * 3) / Math.tanh(3);
    }
    this.curvaCorrupcion.curve = curva;
    this.curvaCorrupcion.oversample = '2x';
    this.sombraDistorsion = this.ctx.createGain();
    this.sombraDistorsion.gain.value = 0;

    this.filtro.connect(this.sombraFiltro);
    this.sombraFiltro.connect(this.master);
    this.sombraFiltro.connect(this.curvaCorrupcion).connect(this.sombraDistorsion).connect(this.master);

    this.capas = {
      drone: this._crearDron(),
      viento: this._crearViento(),
      organo: this._crearOrgano(),
      latido: this._crearLatido(),
    };

    // Cada ambiente tiene su propio grafo de modulación: un LFO (eje X, Tensión) que
    // modula la ganancia de una capa y un oscilador principal (eje Y, Inestabilidad).
    // La tabla MAPEO_AMBIENTE decide a qué capa se conecta; los no activos quedan a 0.
    this.modulaciones = {};
    for (const nombre of Object.keys(PREDEFINIDOS)) {
      const mapa = MAPEO_AMBIENTE[nombre] || MAPEO_AMBIENTE.archivo;
      const capaDestino = this.capas[mapa.lfoCapa] || this.capas.viento; // sin LFO propio → ganancia del ruido
      const lfo = this.ctx.createOscillator();
      lfo.type = 'sine';
      lfo.frequency.value = 0.05;
      const profundidad = this.ctx.createGain();
      profundidad.gain.value = 0;
      lfo.connect(profundidad);
      profundidad.connect(capaDestino.salida.gain);
      lfo.start();

      const capaDetune = mapa.detuneCapa ? this.capas[mapa.detuneCapa] : null;
      const oscPrincipal = capaDetune && capaDetune.principal ? capaDetune.principal : null;
      this.modulaciones[nombre] = {
        lfo,
        profundidad,
        oscPrincipal,
        detuneBase: oscPrincipal ? oscPrincipal.detune.value : 0,
      };
    }
  }

  /** Dron: dos osciladores graves y un sub con filtro que respira lentamente. */
  _crearDron() {
    const { ctx } = this;
    const salida = ctx.createGain();
    salida.gain.value = 0;
    salida.connect(this.filtro);

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 380;
    lp.Q.value = 1.1;
    lp.connect(salida);

    const voces = [
      { frecuencia: 55, tipo: 'sine', ganancia: 0.5 },       // La1
      { frecuencia: 82.41, tipo: 'triangle', ganancia: 0.32 }, // Mi2
      { frecuencia: 27.5, tipo: 'sine', ganancia: 0.42 },    // La0
    ];

    let principal = null;
    for (const voz of voces) {
      const osc = ctx.createOscillator();
      osc.type = voz.tipo;
      osc.frequency.value = voz.frecuencia;
      osc.detune.value = (Math.random() - 0.5) * 8;
      const g = ctx.createGain();
      g.gain.value = voz.ganancia;
      osc.connect(g).connect(lp);
      osc.start();
      if (!principal) principal = osc; // La1 (55 Hz): el que desafina el XY pad
    }

    // LFO muy lento sobre el corte del filtro (efecto de respiración)
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.07;
    const lfoGanancia = ctx.createGain();
    lfoGanancia.gain.value = 140;
    lfo.connect(lfoGanancia).connect(lp.frequency);
    lfo.start();

    return { salida, principal };
  }

  /** Viento: ruido marrón filtrado en banda, con barrido lento. */
  _crearViento() {
    const { ctx } = this;
    const salida = ctx.createGain();
    salida.gain.value = 0;
    salida.connect(this.filtro);

    const largo = Math.floor(ctx.sampleRate * 3);
    const buffer = ctx.createBuffer(1, largo, ctx.sampleRate);
    const datos = buffer.getChannelData(0);
    let ultimo = 0;
    for (let i = 0; i < largo; i++) {
      const blanco = Math.random() * 2 - 1;
      ultimo = (ultimo + 0.02 * blanco) / 1.02;
      datos[i] = ultimo * 3.4;
    }

    const fuente = ctx.createBufferSource();
    fuente.buffer = buffer;
    fuente.loop = true;

    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 480;
    bp.Q.value = 0.7;

    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.13;
    const lfoGanancia = ctx.createGain();
    lfoGanancia.gain.value = 260;
    lfo.connect(lfoGanancia).connect(bp.frequency);
    lfo.start();

    fuente.connect(bp).connect(salida);
    fuente.start();

    return { salida };
  }

  /** Órgano: acorde menor grave con temblor de fuelle. */
  _crearOrgano() {
    const { ctx } = this;
    const salida = ctx.createGain();
    salida.gain.value = 0;
    salida.connect(this.filtro);

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 700;
    lp.connect(salida);

    const acorde = [110, 164.81, 220, 261.63]; // La menor: La2, Mi3, La3, Do4
    let principal = null;
    acorde.forEach((frecuencia, indice) => {
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.value = frecuencia;
      osc.detune.value = indice % 2 ? 6 : -5;
      const g = ctx.createGain();
      g.gain.value = 0.22 / (indice * 0.5 + 1);
      osc.connect(g).connect(lp);
      osc.start();
      if (!principal) principal = osc; // La2 (110 Hz)
    });

    // Temblor lento
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.5;
    const lfoGanancia = ctx.createGain();
    lfoGanancia.gain.value = 0.12;
    lfo.connect(lfoGanancia).connect(salida.gain);
    lfo.start();

    return { salida, principal };
  }

  /** Latido: pulso grave a unos 51 por minuto. */
  _crearLatido() {
    const { ctx } = this;
    const salida = ctx.createGain();
    salida.gain.value = 0;
    salida.connect(this.filtro);

    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.value = 46;

    const pulso = ctx.createGain();
    pulso.gain.value = 0.35;

    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.85;
    const lfoGanancia = ctx.createGain();
    lfoGanancia.gain.value = 0.3;
    lfo.connect(lfoGanancia).connect(pulso.gain);
    lfo.start();

    osc.connect(pulso).connect(salida);
    osc.start();

    return { salida, principal: osc };
  }

  /* ------------------------------ Mezcla ------------------------------ */

  _aplicarCapas(inmediato = false) {
    if (!this.ctx) return;
    const mezcla = PREDEFINIDOS[this.predefinido] || PREDEFINIDOS.archivo;
    const ahora = this.ctx.currentTime;

    for (const nombre of CAPAS) {
      const capa = this.capas[nombre];
      if (!capa) continue;
      const objetivo = this.activo ? mezcla[nombre] : 0;
      capa.salida.gain.setTargetAtTime(objetivo, ahora, inmediato ? 0.05 : 0.9);
    }
    this.filtro.frequency.setTargetAtTime(mezcla.corte, ahora, 1.2);
    this._aplicarModulacion();
  }

  /** Sombra (filtro maestro + corrupción) y XY pad (Tensión/Inestabilidad) sobre el grafo actual. */
  _aplicarModulacion(tiempoXY = 0.08) {
    if (!this.ctx) return;
    const ahora = this.ctx.currentTime;

    // Sombra: corte 8000 Hz → 400 Hz exponencial; ganancia de corrupción 0 → 0.35 lineal (50 ms)
    const sombra = this.sombra;
    const corteSombra = 8000 * Math.pow(400 / 8000, sombra / 100);
    this.sombraFiltro.frequency.setTargetAtTime(corteSombra, ahora, 0.05);
    this.sombraDistorsion.gain.setTargetAtTime(0.35 * (sombra / 100), ahora, 0.05);

    // XY: X = Tensión → LFO 0.05–2 Hz exponencial; Y = Inestabilidad → detune 0–40 cents lineal
    const { x, y } = this.xy;
    const frecuenciaLfo = 0.05 * Math.pow(2 / 0.05, x / 100);
    const detune = 40 * (y / 100);

    for (const nombre of Object.keys(PREDEFINIDOS)) {
      const mod = this.modulaciones[nombre];
      if (!mod) continue;
      mod.lfo.frequency.setTargetAtTime(frecuenciaLfo, ahora, tiempoXY);
      mod.profundidad.gain.setTargetAtTime(nombre === this.predefinido && this.activo ? 0.12 : 0, ahora, tiempoXY);
      if (mod.oscPrincipal) {
        mod.oscPrincipal.detune.setTargetAtTime(mod.detuneBase + detune, ahora, tiempoXY);
      }
    }
  }

  _aplicarVolumen(inmediato = false) {
    if (!this.master) return;
    const objetivo = this.activo ? this.volumen * 0.9 : 0;
    this.master.gain.setTargetAtTime(objetivo, this.ctx.currentTime, inmediato ? 0.05 : 0.4);
  }

  /* ------------------------------- API -------------------------------- */

  async activar() {
    this._asegurar();
    try {
      await this.ctx.resume();
    } catch {
      /* algunos navegadores exigen el gesto justo en este punto */
    }
    this.activo = true;
    this.activoPendiente = false;
    clearTimeout(this._temporizadorSuspension);
    this._aplicarCapas();
    this._aplicarVolumen();
    this._guardar();
    this._notificar();
  }

  desactivar() {
    this.activo = false;
    if (this.ctx) {
      this._aplicarCapas();
      this._aplicarVolumen();
    }
    this._guardar();
    this._notificar();

    // Suspender el contexto tras el fundido para no gastar CPU en silencio
    clearTimeout(this._temporizadorSuspension);
    this._temporizadorSuspension = setTimeout(() => {
      if (!this.activo && this.ctx) this.ctx.suspend().catch(() => {});
    }, 1600);
  }

  alternar() {
    return this.activo ? this.desactivar() : this.activar();
  }

  fijarVolumen(valor) {
    this.volumen = Math.min(Math.max(Number(valor) || 0, 0), 1);
    this._aplicarVolumen();
    this._guardar();
    this._notificar();
  }

  fijarPredefinido(nombre) {
    if (!PREDEFINIDOS[nombre]) return;
    this.predefinido = nombre;
    this._aplicarCapas();
    this._guardar();
    this._notificar();
  }

  fijarSombra(valor) {
    this.sombra = Math.min(Math.max(Number(valor) || 0, 0), 100);
    this._aplicarModulacion();
    try {
      localStorage.setItem(CLAVE_SOMBRA, String(this.sombra));
    } catch {
      /* almacenamiento no disponible: seguimos sin persistir */
    }
    this._notificar();
  }

  fijarXY(x, y, tiempo = 0.08) {
    this.xy = {
      x: Math.min(Math.max(Number(x) || 0, 0), 100),
      y: Math.min(Math.max(Number(y) || 0, 0), 100),
    };
    this._aplicarModulacion(tiempo);
    try {
      localStorage.setItem(CLAVE_XY, JSON.stringify(this.xy));
    } catch {
      /* almacenamiento no disponible: seguimos sin persistir */
    }
    this._notificar();
  }

  /** Devuelve Tensión e Inestabilidad a 50 con una transición más lenta (300 ms). */
  centrarXY() {
    this.fijarXY(50, 50, 0.3);
  }

  get estaActivo() { return this.activo; }
  get sombraActual() { return this.sombra; }
  get xyActual() { return { ...this.xy }; }
  get pendiente() { return this.activoPendiente; }
  get volumenActual() { return this.volumen; }
  get predefinidoActual() { return this.predefinido; }
}

/** Instancia única compartida por toda la aplicación. */
export const motor = new MotorAmbiental();
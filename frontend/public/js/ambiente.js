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

/** Mezclas disponibles (ganancias relativas de cada capa y corte del filtro). */
export const PREDEFINIDOS = {
  archivo: { drone: 0.5, viento: 0.22, organo: 0.0, latido: 0.0, corte: 320 },
  niebla: { drone: 0.26, viento: 0.55, organo: 0.14, latido: 0.0, corte: 520 },
  organo: { drone: 0.3, viento: 0.1, organo: 0.55, latido: 0.0, corte: 620 },
  latido: { drone: 0.34, viento: 0.14, organo: 0.0, latido: 0.6, corte: 240 },
  noche: { drone: 0.42, viento: 0.18, organo: 0.2, latido: 0.28, corte: 280 },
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
    this.filtro.connect(this.master);

    this.capas = {
      drone: this._crearDron(),
      viento: this._crearViento(),
      organo: this._crearOrgano(),
      latido: this._crearLatido(),
    };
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

    for (const voz of voces) {
      const osc = ctx.createOscillator();
      osc.type = voz.tipo;
      osc.frequency.value = voz.frecuencia;
      osc.detune.value = (Math.random() - 0.5) * 8;
      const g = ctx.createGain();
      g.gain.value = voz.ganancia;
      osc.connect(g).connect(lp);
      osc.start();
    }

    // LFO muy lento sobre el corte del filtro (efecto de respiración)
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.07;
    const lfoGanancia = ctx.createGain();
    lfoGanancia.gain.value = 140;
    lfo.connect(lfoGanancia).connect(lp.frequency);
    lfo.start();

    return { salida };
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
    acorde.forEach((frecuencia, indice) => {
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.value = frecuencia;
      osc.detune.value = indice % 2 ? 6 : -5;
      const g = ctx.createGain();
      g.gain.value = 0.22 / (indice * 0.5 + 1);
      osc.connect(g).connect(lp);
      osc.start();
    });

    // Temblor lento
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.5;
    const lfoGanancia = ctx.createGain();
    lfoGanancia.gain.value = 0.12;
    lfo.connect(lfoGanancia).connect(salida.gain);
    lfo.start();

    return { salida };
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

    return { salida };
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

  get estaActivo() { return this.activo; }
  get pendiente() { return this.activoPendiente; }
  get volumenActual() { return this.volumen; }
  get predefinidoActual() { return this.predefinido; }
}

/** Instancia única compartida por toda la aplicación. */
export const motor = new MotorAmbiental();
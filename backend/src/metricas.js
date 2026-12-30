/**
 * URUKAIS — EL ARCHIVO OSCURO · Métricas para Prometheus
 *
 * Expone contadores en memoria en formato de texto de Prometheus (0.0.4) en
 * GET /metrics (fuera de /api, para que Caddy no lo publique).
 *
 *   archivo_peticiones_total{metodo, ruta}      peticiones atendidas por ruta
 *   archivo_peticiones_por_estado{estado}       agrupadas por clase de estado (2xx, 4xx…)
 *   archivo_rechazos_429_total                  respuestas 429 (límite de tasa o bloqueo)
 *   archivo_api_arranque_segundos               tiempo desde el arranque del proceso
 *   archivo_api_info{version}                   metadatos de la API
 *
 * No guarda nada en disco: si la API se reinicia, los contadores vuelven a cero
 * (Prometheus los acumula con `rate()`/`increase()`).
 */

const INICIO = Date.now();
const VERSION = '1.0.0';

/** ruta → { total, estados: Map<"2xx", n> } */
const porRuta = new Map();
const porEstado = new Map();
let rechazos = 0;

/** Registra una petición atendida. Se llama desde el middleware de registro. */
export function registrarPeticion(metodo, ruta, estado) {
  const claveRuta = ruta || '/';
  let entrada = porRuta.get(claveRuta);
  if (!entrada) {
    entrada = { metodos: new Map(), total: 0, estados: new Map() };
    porRuta.set(claveRuta, entrada);
  }
  entrada.total += 1;
  entrada.metodos.set(metodo, (entrada.metodos.get(metodo) || 0) + 1);

  const grupo = `${Math.floor(estado / 100)}xx`;
  entrada.estados.set(grupo, (entrada.estados.get(grupo) || 0) + 1);
  porEstado.set(grupo, (porEstado.get(grupo) || 0) + 1);

  if (estado === 429) rechazos += 1;
}

/** Escapa comillas, barras y saltos de línea para los valores de etiqueta. */
function escapar(texto) {
  return String(texto).replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\n/g, ' ');
}

/** Construye la exposición completa en texto plano. */
export function textoMetricas() {
  const lineas = [];

  lineas.push('# HELP archivo_peticiones_total Peticiones HTTP atendidas por la API.');
  lineas.push('# TYPE archivo_peticiones_total counter');
  for (const [ruta, entrada] of [...porRuta.entries()].sort(([a], [b]) => a.localeCompare(b))) {
    for (const [metodo, total] of [...entrada.metodos.entries()].sort(([a], [b]) => a.localeCompare(b))) {
      lineas.push(`archivo_peticiones_total{metodo="${escapar(metodo)}",ruta="${escapar(ruta)}"} ${total}`);
    }
  }

  lineas.push('# HELP archivo_peticiones_por_estado Peticiones agrupadas por clase de estado.');
  lineas.push('# TYPE archivo_peticiones_por_estado counter');
  for (const [estado, total] of [...porEstado.entries()].sort()) {
    lineas.push(`archivo_peticiones_por_estado{estado="${estado}"} ${total}`);
  }

  lineas.push('# HELP archivo_rechazos_429_total Respuestas 429 (límite de tasa o bloqueo de cuenta).');
  lineas.push('# TYPE archivo_rechazos_429_total counter');
  lineas.push(`archivo_rechazos_429_total ${rechazos}`);

  lineas.push('# HELP archivo_api_arranque_segundos Segundos desde el arranque del proceso.');
  lineas.push('# TYPE archivo_api_arranque_segundos gauge');
  lineas.push(`archivo_api_arranque_segundos ${((Date.now() - INICIO) / 1000).toFixed(0)}`);

  lineas.push('# HELP archivo_api_info Versión de la API.');
  lineas.push('# TYPE archivo_api_info gauge');
  lineas.push(`archivo_api_info{version="${VERSION}"} 1`);

  return `${lineas.join('\n')}\n`;
}

/** Reinicia los contadores (solo para pruebas). */
export function reiniciarMetricas() {
  porRuta.clear();
  porEstado.clear();
  rechazos = 0;
}
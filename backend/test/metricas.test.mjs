/**
 * URUKAIS — EL ARCHIVO OSCURO · Pruebas de las métricas (node:test, sin dependencias)
 *
 *   cd backend && node --test test/
 *
 * Cubre el contrato mínimo que espera Prometheus en GET /metrics:
 * contadores acumulados por ruta/método, reparto por clase de estado,
 * contador de 429, uptime y metadatos de versión.
 */
import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';

import { registrarPeticion, textoMetricas, reiniciarMetricas } from '../src/metricas.js';

const valor = (texto, metrica) => {
  const linea = texto.split('\n').find((l) => l.startsWith(`${metrica} `) || l.startsWith(`${metrica}{`));
  assert.ok(linea, `falta la métrica ${metrica} en la exposición`);
  return Number(linea.trim().split(' ').pop());
};

beforeEach(() => reiniciarMetricas());

test('la exposición empieza con los HELP/TYPE de cada métrica', () => {
  const t = textoMetricas();
  for (const m of [
    'archivo_peticiones_total',
    'archivo_peticiones_por_estado',
    'archivo_rechazos_429_total',
    'archivo_api_arranque_segundos',
    'archivo_api_info',
  ]) {
    assert.match(t, new RegExp(`# HELP ${m} `));
    assert.match(t, new RegExp(`# TYPE ${m} `));
  }
  assert.equal(valor(t, 'archivo_api_info'), 1, 'archivo_api_info debe valer 1');
});

test('registra cada petición por método y ruta', () => {
  registrarPeticion('GET', '/api/items', 200);
  registrarPeticion('GET', '/api/items', 200);
  registrarPeticion('POST', '/api/favoritos/3', 201);

  const t = textoMetricas();
  assert.equal(valor(t, 'archivo_peticiones_total{metodo="GET",ruta="/api/items"}'), 2);
  assert.equal(valor(t, 'archivo_peticiones_total{metodo="POST",ruta="/api/favoritos/3"}'), 1);
});

test('agrupa las respuestas por clase de estado y cuenta los 429 aparte', () => {
  registrarPeticion('GET', '/api', 200);
  registrarPeticion('GET', '/api/salud', 503);
  registrarPeticion('POST', '/api/auth/login', 429);
  registrarPeticion('POST', '/api/auth/login', 429);
  registrarPeticion('GET', '/api/items', 404);

  const t = textoMetricas();
  assert.equal(valor(t, 'archivo_peticiones_por_estado{estado="2xx"}'), 1);
  // Los 429 también son 4xx: 404 + 429 + 429
  assert.equal(valor(t, 'archivo_peticiones_por_estado{estado="4xx"}'), 3);
  assert.equal(valor(t, 'archivo_peticiones_por_estado{estado="5xx"}'), 1);
  // El contador de rechazos cuenta solo los 429, no los demás 4xx
  assert.equal(valor(t, 'archivo_rechazos_429_total'), 2);
});

test('un 503 no incrementa el contador de rechazos 429', () => {
  registrarPeticion('GET', '/api/salud', 503);
  assert.equal(valor(textoMetricas(), 'archivo_rechazos_429_total'), 0);
});

test('escapa comillas y barras en las etiquetas', () => {
  registrarPeticion('GET', '/api/busqueda?q="raro"', 200);
  const linea = textoMetricas().split('\n').find((l) => l.startsWith('archivo_peticiones_total{'));
  assert.ok(linea.includes('ruta="/api/busqueda?q=\\"raro\\""'), linea);
});

test('reiniciarMetricas deja los contadores a cero', () => {
  registrarPeticion('GET', '/api/items', 200);
  registrarPeticion('POST', '/api/auth/login', 429);
  reiniciarMetricas();
  const t = textoMetricas();
  assert.equal(t.includes('archivo_peticiones_total{'), false);
  assert.equal(valor(t, 'archivo_rechazos_429_total'), 0);
  assert.ok(Number.isFinite(valor(t, 'archivo_api_arranque_segundos')));
});
#!/usr/bin/env node
/**
 * URUKAIS — EL ARCHIVO OSCURO
 * Generador de datos maestros del archivo.
 *
 * Produce, a partir de una única fuente de verdad:
 *   1. backend/migrations/002_datos.sql       → seed de PostgreSQL (categorías, piezas, etiquetas, usuario archivero)
 *   2. frontend/public/data/catalogo.json     → instantánea de reserva que usa el portal si la API no está disponible
 *
 * Uso:
 *   node scripts/generar-datos.mjs
 *
 * Importante: tras regenerar los datos, si la base de datos ya está inicializada,
 * hay que reiniciarla (docker compose down -v && docker compose up -d) o ejecutar
 * el SQL manualmente con psql.
 */

import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomBytes, scryptSync } from 'node:crypto';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..');

/* ------------------------------------------------------------------ */
/* 1. Datos maestros                                                   */
/* ------------------------------------------------------------------ */

const CATEGORIAS = [
  {
    id: 1,
    slug: 'expedientes',
    name: 'Expedientes',
    icon: 'expediente',
    description: 'Casos, desapariciones y misterios reconstruidos a partir de testimonios, cintas y documentos.',
  },
  {
    id: 2,
    slug: 'cinemateca',
    name: 'Cinemateca del terror',
    icon: 'cine',
    description: 'Cine de horror clásico en dominio público, restaurado y comentado por el archivo.',
  },
  {
    id: 3,
    slug: 'videos',
    name: 'Vídeos inquietantes',
    icon: 'video',
    description: 'Cortometrajes, cintas recuperadas y material audiovisual creado para el archivo.',
  },
  {
    id: 4,
    slug: 'biblioteca',
    name: 'Biblioteca oscura',
    icon: 'libro',
    description: 'Dossiers, transcripciones y documentos descargables para consulta.',
  },
  {
    id: 5,
    slug: 'mitologia',
    name: 'Mitología y leyendas',
    icon: 'mascara',
    description: 'Tradición oral, seres del folclore y leyendas documentadas de la península.',
  },
  {
    id: 6,
    slug: 'camara-sonora',
    name: 'Cámara sonora',
    icon: 'onda',
    description: 'Paisajes sonoros, drones y ambientes para acompañar la consulta del archivo.',
  },
];

/** Registro de etiquetas: slug → nombre visible. */
const ETIQUETAS = {
  'desapariciones': 'Desapariciones',
  'hotel': 'Hotel',
  'anos-80': 'Años 80',
  'hospital': 'Hospital',
  'leyendas-urbanas': 'Leyendas urbanas',
  'enfermeria': 'Enfermería',
  'espeleologia': 'Espeleología',
  'grabaciones': 'Grabaciones',
  'burgos': 'Burgos',
  'costa': 'Costa',
  'testimonios': 'Testimonios',
  'invierno': 'Invierno',
  'clasico': 'Clásico',
  'vampiros': 'Vampiros',
  'expresionismo': 'Expresionismo',
  'cine-mudo': 'Cine mudo',
  'zombies': 'Zombies',
  'romero': 'Romero',
  'niebla': 'Niebla',
  'organo': 'Órgano',
  'mansion': 'Mansión',
  'price': 'Price',
  'postapocalipsis': 'Post-apocalipsis',
  'soledad': 'Soledad',
  'silencio': 'Silencio',
  'cortometraje': 'Cortometraje',
  'ascensor': 'Ascensor',
  'found-footage': 'Found footage',
  'bosque': 'Bosque',
  'cinta': 'Cinta',
  'micro-relato': 'Micro-relato',
  'habitacion': 'Habitación',
  'etnografia': 'Etnografía',
  'rituales': 'Rituales',
  'pdf': 'PDF',
  'transcripcion': 'Transcripción',
  'catalogo': 'Catálogo',
  'tradicion': 'Tradición',
  'animas': 'Ánimas',
  'norte': 'Norte',
  'sombras': 'Sombras',
  'oficios-perdidos': 'Oficios perdidos',
  'drone': 'Drone',
  'ambiental': 'Ambiental',
  'original': 'Original',
  'viento': 'Viento',
};

/** Slugs de etiquetas en orden estable (para ids del seed). */
const SLUGS_ETIQUETAS = Object.keys(ETIQUETAS);

/**
 * Piezas del archivo.
 * kind:    documental | pelicula | video | documento | leyenda | musica
 * status:  documentado | testimonio | leyenda | ficcion | original
 */
const PIEZAS = [
  /* ------------------------- EXPEDIENTES ------------------------- */
  {
    id: 1,
    slug: 'expediente-001-el-hotel-del-cerro',
    title: 'Expediente 001 · El Hotel del Cerro',
    subtitle: 'Cuarenta y siete habitaciones y ninguna ventana al exterior',
    categoria: 'expedientes',
    kind: 'documental',
    year: 2021,
    country: 'España',
    duration_minutes: 48,
    synopsis:
      'Entre 1987 y 1994, un hotel de montaña recibió visitas que nunca figuraron en el libro de registro. Este expediente reconstruye las declaraciones del personal y las cintas halladas en el sótano del edificio.',
    status: 'testimonio',
    classification: '16+',
    content_url: null,
    featured: true,
    tags: ['desapariciones', 'hotel', 'anos-80', 'testimonios'],
  },
  {
    id: 2,
    slug: 'expediente-002-hospital-san-lazaro',
    title: 'Expediente 002 · Hospital San Lázaro',
    subtitle: 'Lo que los informes llamaban «ruido de fondo»',
    categoria: 'expedientes',
    kind: 'documental',
    year: 2019,
    country: 'España',
    duration_minutes: 52,
    synopsis:
      'Un hospital comarcal que cierra sus puertas cada noche a las once en punto. Las enfermeras de guardia describen un quinto piso que no aparece en los planos y unas luces que se encienden solas en el ala vieja.',
    status: 'leyenda',
    classification: '16+',
    content_url: null,
    featured: false,
    tags: ['hospital', 'leyendas-urbanas', 'enfermeria', 'testimonios'],
  },
  {
    id: 3,
    slug: 'expediente-003-el-silencio-de-atapuerca',
    title: 'Expediente 003 · El silencio de Atapuerca',
    subtitle: 'Cuarenta minutos de grabación que nadie firma',
    categoria: 'expedientes',
    kind: 'documental',
    year: 2020,
    country: 'España',
    duration_minutes: 61,
    synopsis:
      'Una expedición espeleológica en la sierra burgalesa graba cuarenta minutos de silencio absoluto. Cuando la cinta se rebobina en el archivo, hay voces donde solo debería haber aire.',
    status: 'documentado',
    classification: '16+',
    content_url: null,
    featured: false,
    tags: ['espeleologia', 'grabaciones', 'burgos', 'silencio'],
  },
  {
    id: 4,
    slug: 'expediente-004-las-voces-de-la-niebla',
    title: 'Expediente 004 · Las voces de la niebla',
    subtitle: 'Testimonios de la costa norte, invierno de 1983',
    categoria: 'expedientes',
    kind: 'documental',
    year: 2022,
    country: 'España',
    duration_minutes: 44,
    synopsis:
      'Durante un temporal, once vecinos de un pueblo costero aseguran haber oído llamar desde el mar con sus propios nombres. Las actas municipales de aquellos días solo registran la niebla.',
    status: 'testimonio',
    classification: '16+',
    content_url: null,
    featured: false,
    tags: ['costa', 'testimonios', 'invierno', 'norte'],
  },

  /* -------------------------- CINEMECTA -------------------------- */
  {
    id: 5,
    slug: 'nosferatu-1922',
    title: 'Nosferatu, eine Symphonie des Grauens',
    subtitle: 'F. W. Murnau · 1922 · dominio público',
    categoria: 'cinemateca',
    kind: 'pelicula',
    year: 1922,
    country: 'Alemania',
    duration_minutes: 94,
    synopsis:
      'La sombra que entra por la ventana. El primer vampiro del cine mudo, en una restauración que respeta el grano y la inquietud originales.',
    status: 'ficcion',
    classification: '13+',
    content_url: null,
    featured: true,
    tags: ['clasico', 'vampiros', 'expresionismo', 'cine-mudo'],
  },
  {
    id: 6,
    slug: 'gabinete-del-doctor-caligari-1920',
    title: 'El gabinete del Dr. Caligari',
    subtitle: 'Robert Wiene · 1920 · dominio público',
    categoria: 'cinemateca',
    kind: 'pelicula',
    year: 1920,
    country: 'Alemania',
    duration_minutes: 77,
    synopsis:
      'Un sonámbulo, un hipnotizador y un pueblo que se deforma como una pesadilla pintada. El manifiesto del expresionismo alemán.',
    status: 'ficcion',
    classification: '13+',
    content_url: null,
    featured: false,
    tags: ['clasico', 'expresionismo', 'cine-mudo', 'sombras'],
  },
  {
    id: 7,
    slug: 'noche-de-los-muertos-vivientes-1968',
    title: 'La noche de los muertos vivientes',
    subtitle: 'George A. Romero · 1968 · dominio público',
    categoria: 'cinemateca',
    kind: 'pelicula',
    year: 1968,
    country: 'EE. UU.',
    duration_minutes: 96,
    synopsis:
      'La granja, la televisión y el cerco que se cierra. El clásico de George A. Romero que reinventó el cine de zombies y pertenece al dominio público.',
    status: 'ficcion',
    classification: '18+',
    content_url: null,
    featured: false,
    tags: ['clasico', 'zombies', 'romero'],
  },
  {
    id: 8,
    slug: 'carnaval-de-almas-1962',
    title: 'Carnaval de almas',
    subtitle: 'Herk Harvey · 1962 · dominio público',
    categoria: 'cinemateca',
    kind: 'pelicula',
    year: 1962,
    country: 'EE. UU.',
    duration_minutes: 78,
    synopsis:
      'Una organista sobrevive a un accidente y empieza a ver figuras pálidas entre la niebla del lago. Un relato de fantasmas tan silencioso como hipnótico.',
    status: 'ficcion',
    classification: '16+',
    content_url: null,
    featured: true,
    tags: ['clasico', 'niebla', 'organo', 'soledad'],
  },
  {
    id: 9,
    slug: 'mansion-de-los-horrores-1959',
    title: 'La mansión de los horrores',
    subtitle: 'William Castle · 1959 · dominio público',
    categoria: 'cinemateca',
    kind: 'pelicula',
    year: 1959,
    country: 'EE. UU.',
    duration_minutes: 75,
    synopsis:
      'Siete desconocidos, una casa con los candados por fuera y una noche que se alarga. Vincent Price preside la mesa.',
    status: 'ficcion',
    classification: '16+',
    content_url: null,
    featured: false,
    tags: ['clasico', 'mansion', 'price'],
  },
  {
    id: 10,
    slug: 'ultimo-hombre-sobre-la-tierra-1964',
    title: 'El último hombre sobre la tierra',
    subtitle: 'Ubaldo Ragona · 1964 · dominio público',
    categoria: 'cinemateca',
    kind: 'pelicula',
    year: 1964,
    country: 'Italia / EE. UU.',
    duration_minutes: 86,
    synopsis:
      'Vincent Price camina por una ciudad vacía mientras las noches traen visitantes pálidos. La primera gran adaptación de Soy leyenda.',
    status: 'ficcion',
    classification: '16+',
    content_url: null,
    featured: false,
    tags: ['clasico', 'postapocalipsis', 'soledad', 'price'],
  },

  /* ---------------------------- VÍDEOS --------------------------- */
  {
    id: 11,
    slug: 'video-nocturno-01-el-ascensor',
    title: 'Nocturno nº 01 · El ascensor',
    subtitle: 'Cortometraje del archivo · 6 minutos',
    categoria: 'videos',
    kind: 'video',
    year: 2023,
    country: 'España',
    duration_minutes: 6,
    synopsis:
      'Trece pisos, una puerta que se abre sola y una cámara que nunca debería haber encendido. Primera pieza de la serie Nocturnos.',
    status: 'ficcion',
    classification: '16+',
    content_url: null,
    featured: false,
    tags: ['cortometraje', 'ascensor', 'sombras'],
  },
  {
    id: 12,
    slug: 'video-cinta-14-octubre',
    title: 'Cinta recuperada · 14 de octubre',
    subtitle: 'Found footage · 11 minutos',
    categoria: 'videos',
    kind: 'video',
    year: 2024,
    country: 'España',
    duration_minutes: 11,
    synopsis:
      'Una excursión, un camino que no existe y una cámara que sigue grabando cuando ya nadie la sujeta. Material etiquetado como «no procesar».',
    status: 'ficcion',
    classification: '18+',
    content_url: null,
    featured: true,
    tags: ['found-footage', 'bosque', 'cinta', 'grabaciones'],
  },
  {
    id: 13,
    slug: 'video-micro-relato-la-habitacion-3',
    title: 'Micro-relato · La habitación 3',
    subtitle: 'Pieza mínima · 4 minutos',
    categoria: 'videos',
    kind: 'video',
    year: 2024,
    country: 'España',
    duration_minutes: 4,
    synopsis: 'Cuatro minutos de silencio y una puerta entreabierta. Nada más hace falta.',
    status: 'ficcion',
    classification: '16+',
    content_url: null,
    featured: false,
    tags: ['micro-relato', 'habitacion', 'cortometraje'],
  },

  /* -------------------------- BIBLIOTECA ------------------------- */
  {
    id: 14,
    slug: 'dossier-rituales-de-proteccion-popular',
    title: 'Dossier · Rituales de protección popular',
    subtitle: 'PDF · 34 páginas',
    categoria: 'biblioteca',
    kind: 'documento',
    year: 2024,
    country: 'España',
    duration_minutes: 34,
    synopsis:
      'Recopilación de costumbres de protección documentadas en la península ibérica entre los siglos XVII y XX: sal, hierro, ceniza y umbrales. Con aparato de notas y bibliografía.',
    status: 'documentado',
    classification: 'Todo público',
    content_url: null,
    featured: false,
    tags: ['etnografia', 'rituales', 'tradicion', 'pdf'],
  },
  {
    id: 15,
    slug: 'transcripcion-cinta-14-octubre',
    title: 'Transcripción de la cinta del 14 de octubre',
    subtitle: 'PDF · 18 páginas',
    categoria: 'biblioteca',
    kind: 'documento',
    year: 2024,
    country: 'España',
    duration_minutes: 18,
    synopsis:
      'Transcripción literal, con marcas de tiempo y notas del archivero, de la grabación recuperada en el camino del Robledal. Incluye un anexo de ruidos no identificados.',
    status: 'testimonio',
    classification: '16+',
    content_url: null,
    featured: false,
    tags: ['transcripcion', 'cinta', 'grabaciones', 'pdf'],
  },
  {
    id: 16,
    slug: 'catalogo-expedientes-2019-2024',
    title: 'Catálogo cronológico de expedientes 2019–2024',
    subtitle: 'PDF · 96 páginas',
    categoria: 'biblioteca',
    kind: 'documento',
    year: 2024,
    country: 'España',
    duration_minutes: 96,
    synopsis:
      'Índice comentado de los expedientes del archivo: casos, fechas, lugares, estado de la investigación y fuentes consultadas. La puerta de entrada a la documentación.',
    status: 'documentado',
    classification: 'Todo público',
    content_url: null,
    featured: false,
    tags: ['catalogo', 'pdf'],
  },

  /* -------------------------- MITOLOGÍA -------------------------- */
  {
    id: 17,
    slug: 'mitologia-la-luz-de-los-muertos',
    title: 'La luz de los muertos',
    subtitle: 'Leyenda de la montaña · lectura 12 minutos',
    categoria: 'mitologia',
    kind: 'leyenda',
    year: 2023,
    country: 'España',
    duration_minutes: 12,
    synopsis:
      'En los pueblos de montaña se encendía un farol en el alféizar para que las ánimas hallaran el camino de vuelta. Quien apagaba la llama recibía una visita.',
    status: 'leyenda',
    classification: '16+',
    content_url: null,
    featured: false,
    tags: ['tradicion', 'animas', 'norte'],
  },
  {
    id: 18,
    slug: 'mitologia-el-lector-de-sombras',
    title: 'El lector de sombras',
    subtitle: 'Leyenda de oficios perdidos · lectura 9 minutos',
    categoria: 'mitologia',
    kind: 'leyenda',
    year: 2022,
    country: 'España',
    duration_minutes: 9,
    synopsis:
      'Cuentan que un hombre aprendió a leer las sombras antes que las letras, y que nunca volvió a necesitar la luz. Del oficio solo queda el nombre.',
    status: 'leyenda',
    classification: '16+',
    content_url: null,
    featured: false,
    tags: ['sombras', 'oficios-perdidos'],
  },

  /* ------------------------ CÁMARA SONORA ------------------------ */
  {
    id: 19,
    slug: 'camara-archivo-ambient',
    title: 'Ambiente de archivo',
    subtitle: 'Dron original · 12 minutos en bucle',
    categoria: 'camara-sonora',
    kind: 'musica',
    year: 2024,
    country: 'España',
    duration_minutes: 12,
    synopsis:
      'Dron de baja frecuencia pensado para acompañar la lectura de expedientes. Disponible también como síntesis en vivo en la cámara sonora del portal.',
    status: 'original',
    classification: 'Todo público',
    content_url: null,
    featured: false,
    tags: ['drone', 'ambiental', 'original'],
  },
  {
    id: 20,
    slug: 'camara-ventisca',
    title: 'Ventisca',
    subtitle: 'Ruido filtrado · 8 minutos',
    categoria: 'camara-sonora',
    kind: 'musica',
    year: 2024,
    country: 'España',
    duration_minutes: 8,
    synopsis: 'Viento del norte visto desde una ventana: ruido filtrado, campanas lejanas y una respiración muy lenta.',
    status: 'original',
    classification: 'Todo público',
    content_url: null,
    featured: false,
    tags: ['viento', 'ambiental', 'original'],
  },
];

/** Usuario archivero inicial (la contraseña se documenta en 09-seguridad.md). */
const USUARIO_ADMIN = {
  username: 'admin',
  email: 'admin@terror.urukais.com',
  password: 'Urukais#2026',
  role: 'archivista',
};

/* ------------------------------------------------------------------ */
/* 2. Utilidades                                                       */
/* ------------------------------------------------------------------ */

const sql = (valor) => {
  if (valor === null || valor === undefined) return 'NULL';
  if (typeof valor === 'number' || typeof valor === 'boolean') return String(valor);
  return `'${String(valor).replace(/'/g, "''")}'`;
};

/** Mismo formato que utiliza backend/src/auth.js: scrypt$sal$hash */
export function generarHashContrasena(contrasena) {
  const sal = randomBytes(16).toString('hex');
  const hash = scryptSync(contrasena, sal, 64).toString('hex');
  return `scrypt$${sal}$${hash}`;
}

/* ------------------------------------------------------------------ */
/* 3. Generación de 002_datos.sql                                      */
/* ------------------------------------------------------------------ */

function generarSQL() {
  const lineas = [];
  const L = (s = '') => lineas.push(s);

  L('-- ============================================================================');
  L('-- URUKAIS — EL ARCHIVO OSCURO · 002_datos.sql');
  L('-- Datos iniciales: categorías, piezas, etiquetas y usuario archivero.');
  L('-- Generado por scripts/generar-datos.mjs — no editar a mano.');
  L('-- ============================================================================');
  L();
  L("SET client_encoding = 'UTF8';");
  L();
  L('BEGIN;');
  L();
  L('-- ------------------------------ Categorías ------------------------------');
  L('INSERT INTO categorias (id, slug, name, description, icon) VALUES');
  L(
    CATEGORIAS.map(
      (c) => `  (${c.id}, ${sql(c.slug)}, ${sql(c.name)}, ${sql(c.description)}, ${sql(c.icon)})`,
    ).join(',\n'),
  );
  L('ON CONFLICT (id) DO NOTHING;');
  L();
  L("SELECT setval(pg_get_serial_sequence('categorias', 'id'), (SELECT COALESCE(MAX(id), 1) FROM categorias));");
  L();
  L('-- ------------------------------ Piezas ----------------------------------');
  L(
    'INSERT INTO items (id, slug, title, subtitle, category_id, kind, year, country, duration_minutes, synopsis, status, classification, content_url, featured) VALUES',
  );
  L(
    PIEZAS.map((p) => {
      const cat = CATEGORIAS.find((c) => c.slug === p.categoria);
      return (
        `  (${p.id}, ${sql(p.slug)}, ${sql(p.title)}, ${sql(p.subtitle)}, ${cat.id}, ${sql(p.kind)}, ` +
        `${p.year}, ${sql(p.country)}, ${p.duration_minutes}, ${sql(p.synopsis)}, ${sql(p.status)}, ` +
        `${sql(p.classification)}, ${sql(p.content_url)}, ${p.featured ? 'TRUE' : 'FALSE'})`
      );
    }).join(',\n'),
  );
  L('ON CONFLICT (id) DO NOTHING;');
  L();
  L("SELECT setval(pg_get_serial_sequence('items', 'id'), (SELECT COALESCE(MAX(id), 1) FROM items));");
  L();
  L('-- ------------------------------ Etiquetas -------------------------------');
  L('INSERT INTO tags (id, slug, name) VALUES');
  L(SLUGS_ETIQUETAS.map((s, i) => `  (${i + 1}, ${sql(s)}, ${sql(ETIQUETAS[s])})`).join(',\n'));
  L('ON CONFLICT (id) DO NOTHING;');
  L();
  L("SELECT setval(pg_get_serial_sequence('tags', 'id'), (SELECT COALESCE(MAX(id), 1) FROM tags));");
  L();
  L('-- --------------------------- Piezas ↔ etiquetas -------------------------');
  const relaciones = [];
  for (const p of PIEZAS) {
    for (const t of p.tags) {
      const tagId = SLUGS_ETIQUETAS.indexOf(t) + 1;
      if (tagId > 0) relaciones.push(`  (${p.id}, ${tagId})`);
    }
  }
  L('INSERT INTO item_tags (item_id, tag_id) VALUES');
  L(relaciones.join(',\n'));
  L('ON CONFLICT DO NOTHING;');
  L();
  L('-- ----------------------- Usuario archivero inicial ----------------------');
  L('-- ⚠️ Cambiar la contraseña en el primer arranque (ver docs/09-seguridad.md).');
  const hash = generarHashContrasena(USUARIO_ADMIN.password);
  L('INSERT INTO users (id, username, email, password_hash, role) VALUES');
  L(
    `  (1, ${sql(USUARIO_ADMIN.username)}, ${sql(USUARIO_ADMIN.email)}, ${sql(hash)}, ${sql(USUARIO_ADMIN.role)})`,
  );
  L('ON CONFLICT (id) DO NOTHING;');
  L();
  L("SELECT setval(pg_get_serial_sequence('users', 'id'), (SELECT COALESCE(MAX(id), 1) FROM users));");
  L();
  L('COMMIT;');
  L();

  return lineas.join('\n');
}

/* ------------------------------------------------------------------ */
/* 4. Generación de catalogo.json (respaldo del portal)                */
/* ------------------------------------------------------------------ */

function generarJSON() {
  const items = PIEZAS.map((p) => {
    const cat = CATEGORIAS.find((c) => c.slug === p.categoria);
    return {
      id: p.id,
      slug: p.slug,
      title: p.title,
      subtitle: p.subtitle,
      kind: p.kind,
      year: p.year,
      country: p.country,
      duration_minutes: p.duration_minutes,
      synopsis: p.synopsis,
      status: p.status,
      classification: p.classification,
      content_url: p.content_url,
      featured: p.featured,
      category: { slug: cat.slug, name: cat.name },
      tags: p.tags.map((t) => ({ slug: t, name: ETIQUETAS[t] })),
    };
  });
  return { total: items.length, items };
}

/* ------------------------------------------------------------------ */
/* 5. Escritura                                                        */
/* ------------------------------------------------------------------ */

const dirSql = join(RAIZ, 'backend', 'migrations');
const dirJson = join(RAIZ, 'frontend', 'public', 'data');
mkdirSync(dirSql, { recursive: true });
mkdirSync(dirJson, { recursive: true });

writeFileSync(join(dirSql, '002_datos.sql'), generarSQL(), 'utf8');
writeFileSync(join(dirJson, 'catalogo.json'), JSON.stringify(generarJSON(), null, 2) + '\n', 'utf8');

console.log('✔ backend/migrations/002_datos.sql  →', PIEZAS.length, 'piezas,', CATEGORIAS.length, 'categorías,', SLUGS_ETIQUETAS.length, 'etiquetas');
console.log('✔ frontend/public/data/catalogo.json → instantánea de reserva generada');
console.log('ℹ  Usuario archivero:', USUARIO_ADMIN.username, '/', USUARIO_ADMIN.password, '(cambiar tras el primer arranque)');
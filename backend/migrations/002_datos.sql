-- ============================================================================
-- URUKAIS — EL ARCHIVO OSCURO · 002_datos.sql
-- Datos iniciales: categorías, piezas, etiquetas y usuario archivero.
-- Generado por scripts/generar-datos.mjs — no editar a mano.
-- ============================================================================

SET client_encoding = 'UTF8';

BEGIN;

-- ------------------------------ Categorías ------------------------------
INSERT INTO categorias (id, slug, name, description, icon) VALUES
  (1, 'expedientes', 'Expedientes', 'Casos, desapariciones y misterios reconstruidos a partir de testimonios, cintas y documentos.', 'expediente'),
  (2, 'cinemateca', 'Cinemateca del terror', 'Cine de horror clásico en dominio público, restaurado y comentado por el archivo.', 'cine'),
  (3, 'videos', 'Vídeos inquietantes', 'Cortometrajes, cintas recuperadas y material audiovisual creado para el archivo.', 'video'),
  (4, 'biblioteca', 'Biblioteca oscura', 'Dossiers, transcripciones y documentos descargables para consulta.', 'libro'),
  (5, 'mitologia', 'Mitología y leyendas', 'Tradición oral, seres del folclore y leyendas documentadas de la península.', 'mascara'),
  (6, 'camara-sonora', 'Cámara sonora', 'Paisajes sonoros, drones y ambientes para acompañar la consulta del archivo.', 'onda')
ON CONFLICT (id) DO NOTHING;

SELECT setval(pg_get_serial_sequence('categorias', 'id'), (SELECT COALESCE(MAX(id), 1) FROM categorias));

-- ------------------------------ Piezas ----------------------------------
INSERT INTO items (id, slug, title, subtitle, category_id, kind, year, country, duration_minutes, synopsis, status, classification, content_url, featured) VALUES
  (1, 'expediente-001-el-hotel-del-cerro', 'Expediente 001 · El Hotel del Cerro', 'Cuarenta y siete habitaciones y ninguna ventana al exterior', 1, 'documental', 2021, 'España', 48, 'Entre 1987 y 1994, un hotel de montaña recibió visitas que nunca figuraron en el libro de registro. Este expediente reconstruye las declaraciones del personal y las cintas halladas en el sótano del edificio.', 'testimonio', '16+', NULL, TRUE),
  (2, 'expediente-002-hospital-san-lazaro', 'Expediente 002 · Hospital San Lázaro', 'Lo que los informes llamaban «ruido de fondo»', 1, 'documental', 2019, 'España', 52, 'Un hospital comarcal que cierra sus puertas cada noche a las once en punto. Las enfermeras de guardia describen un quinto piso que no aparece en los planos y unas luces que se encienden solas en el ala vieja.', 'leyenda', '16+', NULL, FALSE),
  (3, 'expediente-003-el-silencio-de-atapuerca', 'Expediente 003 · El silencio de Atapuerca', 'Cuarenta minutos de grabación que nadie firma', 1, 'documental', 2020, 'España', 61, 'Una expedición espeleológica en la sierra burgalesa graba cuarenta minutos de silencio absoluto. Cuando la cinta se rebobina en el archivo, hay voces donde solo debería haber aire.', 'documentado', '16+', NULL, FALSE),
  (4, 'expediente-004-las-voces-de-la-niebla', 'Expediente 004 · Las voces de la niebla', 'Testimonios de la costa norte, invierno de 1983', 1, 'documental', 2022, 'España', 44, 'Durante un temporal, once vecinos de un pueblo costero aseguran haber oído llamar desde el mar con sus propios nombres. Las actas municipales de aquellos días solo registran la niebla.', 'testimonio', '16+', NULL, FALSE),
  (5, 'nosferatu-1922', 'Nosferatu, eine Symphonie des Grauens', 'F. W. Murnau · 1922 · dominio público', 2, 'pelicula', 1922, 'Alemania', 94, 'La sombra que entra por la ventana. El primer vampiro del cine mudo, en una restauración que respeta el grano y la inquietud originales.', 'ficcion', '13+', NULL, TRUE),
  (6, 'gabinete-del-doctor-caligari-1920', 'El gabinete del Dr. Caligari', 'Robert Wiene · 1920 · dominio público', 2, 'pelicula', 1920, 'Alemania', 77, 'Un sonámbulo, un hipnotizador y un pueblo que se deforma como una pesadilla pintada. El manifiesto del expresionismo alemán.', 'ficcion', '13+', NULL, FALSE),
  (7, 'noche-de-los-muertos-vivientes-1968', 'La noche de los muertos vivientes', 'George A. Romero · 1968 · dominio público', 2, 'pelicula', 1968, 'EE. UU.', 96, 'La granja, la televisión y el cerco que se cierra. El clásico de George A. Romero que reinventó el cine de zombies y pertenece al dominio público.', 'ficcion', '18+', NULL, FALSE),
  (8, 'carnaval-de-almas-1962', 'Carnaval de almas', 'Herk Harvey · 1962 · dominio público', 2, 'pelicula', 1962, 'EE. UU.', 78, 'Una organista sobrevive a un accidente y empieza a ver figuras pálidas entre la niebla del lago. Un relato de fantasmas tan silencioso como hipnótico.', 'ficcion', '16+', NULL, TRUE),
  (9, 'mansion-de-los-horrores-1959', 'La mansión de los horrores', 'William Castle · 1959 · dominio público', 2, 'pelicula', 1959, 'EE. UU.', 75, 'Siete desconocidos, una casa con los candados por fuera y una noche que se alarga. Vincent Price preside la mesa.', 'ficcion', '16+', NULL, FALSE),
  (10, 'ultimo-hombre-sobre-la-tierra-1964', 'El último hombre sobre la tierra', 'Ubaldo Ragona · 1964 · dominio público', 2, 'pelicula', 1964, 'Italia / EE. UU.', 86, 'Vincent Price camina por una ciudad vacía mientras las noches traen visitantes pálidos. La primera gran adaptación de Soy leyenda.', 'ficcion', '16+', NULL, FALSE),
  (11, 'video-nocturno-01-el-ascensor', 'Nocturno nº 01 · El ascensor', 'Cortometraje del archivo · 6 minutos', 3, 'video', 2023, 'España', 6, 'Trece pisos, una puerta que se abre sola y una cámara que nunca debería haber encendido. Primera pieza de la serie Nocturnos.', 'ficcion', '16+', NULL, FALSE),
  (12, 'video-cinta-14-octubre', 'Cinta recuperada · 14 de octubre', 'Found footage · 11 minutos', 3, 'video', 2024, 'España', 11, 'Una excursión, un camino que no existe y una cámara que sigue grabando cuando ya nadie la sujeta. Material etiquetado como «no procesar».', 'ficcion', '18+', NULL, TRUE),
  (13, 'video-micro-relato-la-habitacion-3', 'Micro-relato · La habitación 3', 'Pieza mínima · 4 minutos', 3, 'video', 2024, 'España', 4, 'Cuatro minutos de silencio y una puerta entreabierta. Nada más hace falta.', 'ficcion', '16+', NULL, FALSE),
  (14, 'dossier-rituales-de-proteccion-popular', 'Dossier · Rituales de protección popular', 'PDF · 34 páginas', 4, 'documento', 2024, 'España', 34, 'Recopilación de costumbres de protección documentadas en la península ibérica entre los siglos XVII y XX: sal, hierro, ceniza y umbrales. Con aparato de notas y bibliografía.', 'documentado', 'Todo público', NULL, FALSE),
  (15, 'transcripcion-cinta-14-octubre', 'Transcripción de la cinta del 14 de octubre', 'PDF · 18 páginas', 4, 'documento', 2024, 'España', 18, 'Transcripción literal, con marcas de tiempo y notas del archivero, de la grabación recuperada en el camino del Robledal. Incluye un anexo de ruidos no identificados.', 'testimonio', '16+', NULL, FALSE),
  (16, 'catalogo-expedientes-2019-2024', 'Catálogo cronológico de expedientes 2019–2024', 'PDF · 96 páginas', 4, 'documento', 2024, 'España', 96, 'Índice comentado de los expedientes del archivo: casos, fechas, lugares, estado de la investigación y fuentes consultadas. La puerta de entrada a la documentación.', 'documentado', 'Todo público', NULL, FALSE),
  (17, 'mitologia-la-luz-de-los-muertos', 'La luz de los muertos', 'Leyenda de la montaña · lectura 12 minutos', 5, 'leyenda', 2023, 'España', 12, 'En los pueblos de montaña se encendía un farol en el alféizar para que las ánimas hallaran el camino de vuelta. Quien apagaba la llama recibía una visita.', 'leyenda', '16+', NULL, FALSE),
  (18, 'mitologia-el-lector-de-sombras', 'El lector de sombras', 'Leyenda de oficios perdidos · lectura 9 minutos', 5, 'leyenda', 2022, 'España', 9, 'Cuentan que un hombre aprendió a leer las sombras antes que las letras, y que nunca volvió a necesitar la luz. Del oficio solo queda el nombre.', 'leyenda', '16+', NULL, FALSE),
  (19, 'camara-archivo-ambient', 'Ambiente de archivo', 'Dron original · 12 minutos en bucle', 6, 'musica', 2024, 'España', 12, 'Dron de baja frecuencia pensado para acompañar la lectura de expedientes. Disponible también como síntesis en vivo en la cámara sonora del portal.', 'original', 'Todo público', NULL, FALSE),
  (20, 'camara-ventisca', 'Ventisca', 'Ruido filtrado · 8 minutos', 6, 'musica', 2024, 'España', 8, 'Viento del norte visto desde una ventana: ruido filtrado, campanas lejanas y una respiración muy lenta.', 'original', 'Todo público', NULL, FALSE)
ON CONFLICT (id) DO NOTHING;

SELECT setval(pg_get_serial_sequence('items', 'id'), (SELECT COALESCE(MAX(id), 1) FROM items));

-- ------------------------------ Etiquetas -------------------------------
INSERT INTO tags (id, slug, name) VALUES
  (1, 'desapariciones', 'Desapariciones'),
  (2, 'hotel', 'Hotel'),
  (3, 'anos-80', 'Años 80'),
  (4, 'hospital', 'Hospital'),
  (5, 'leyendas-urbanas', 'Leyendas urbanas'),
  (6, 'enfermeria', 'Enfermería'),
  (7, 'espeleologia', 'Espeleología'),
  (8, 'grabaciones', 'Grabaciones'),
  (9, 'burgos', 'Burgos'),
  (10, 'costa', 'Costa'),
  (11, 'testimonios', 'Testimonios'),
  (12, 'invierno', 'Invierno'),
  (13, 'clasico', 'Clásico'),
  (14, 'vampiros', 'Vampiros'),
  (15, 'expresionismo', 'Expresionismo'),
  (16, 'cine-mudo', 'Cine mudo'),
  (17, 'zombies', 'Zombies'),
  (18, 'romero', 'Romero'),
  (19, 'niebla', 'Niebla'),
  (20, 'organo', 'Órgano'),
  (21, 'mansion', 'Mansión'),
  (22, 'price', 'Price'),
  (23, 'postapocalipsis', 'Post-apocalipsis'),
  (24, 'soledad', 'Soledad'),
  (25, 'silencio', 'Silencio'),
  (26, 'cortometraje', 'Cortometraje'),
  (27, 'ascensor', 'Ascensor'),
  (28, 'found-footage', 'Found footage'),
  (29, 'bosque', 'Bosque'),
  (30, 'cinta', 'Cinta'),
  (31, 'micro-relato', 'Micro-relato'),
  (32, 'habitacion', 'Habitación'),
  (33, 'etnografia', 'Etnografía'),
  (34, 'rituales', 'Rituales'),
  (35, 'pdf', 'PDF'),
  (36, 'transcripcion', 'Transcripción'),
  (37, 'catalogo', 'Catálogo'),
  (38, 'tradicion', 'Tradición'),
  (39, 'animas', 'Ánimas'),
  (40, 'norte', 'Norte'),
  (41, 'sombras', 'Sombras'),
  (42, 'oficios-perdidos', 'Oficios perdidos'),
  (43, 'drone', 'Drone'),
  (44, 'ambiental', 'Ambiental'),
  (45, 'original', 'Original'),
  (46, 'viento', 'Viento')
ON CONFLICT (id) DO NOTHING;

SELECT setval(pg_get_serial_sequence('tags', 'id'), (SELECT COALESCE(MAX(id), 1) FROM tags));

-- --------------------------- Piezas ↔ etiquetas -------------------------
INSERT INTO item_tags (item_id, tag_id) VALUES
  (1, 1),
  (1, 2),
  (1, 3),
  (1, 11),
  (2, 4),
  (2, 5),
  (2, 6),
  (2, 11),
  (3, 7),
  (3, 8),
  (3, 9),
  (3, 25),
  (4, 10),
  (4, 11),
  (4, 12),
  (4, 40),
  (5, 13),
  (5, 14),
  (5, 15),
  (5, 16),
  (6, 13),
  (6, 15),
  (6, 16),
  (6, 41),
  (7, 13),
  (7, 17),
  (7, 18),
  (8, 13),
  (8, 19),
  (8, 20),
  (8, 24),
  (9, 13),
  (9, 21),
  (9, 22),
  (10, 13),
  (10, 23),
  (10, 24),
  (10, 22),
  (11, 26),
  (11, 27),
  (11, 41),
  (12, 28),
  (12, 29),
  (12, 30),
  (12, 8),
  (13, 31),
  (13, 32),
  (13, 26),
  (14, 33),
  (14, 34),
  (14, 38),
  (14, 35),
  (15, 36),
  (15, 30),
  (15, 8),
  (15, 35),
  (16, 37),
  (16, 35),
  (17, 38),
  (17, 39),
  (17, 40),
  (18, 41),
  (18, 42),
  (19, 43),
  (19, 44),
  (19, 45),
  (20, 46),
  (20, 44),
  (20, 45)
ON CONFLICT DO NOTHING;

-- ----------------------- Usuario archivero inicial ----------------------
-- ⚠️ Cambiar la contraseña en el primer arranque (ver docs/09-seguridad.md).
INSERT INTO users (id, username, email, password_hash, role) VALUES
  (1, 'admin', 'admin@terror.urukais.com', 'scrypt$a69009a4ffaaaf596f0f62fb077d0202$10b9c68649a00eda40beee1bb1064ed2914750fc123ba0ec75d89ccbcb964ee931bdcff488bde3260576e68a8f20c7073d3e7e50921f51b744f1f7d878538a15', 'archivista')
ON CONFLICT (id) DO NOTHING;

SELECT setval(pg_get_serial_sequence('users', 'id'), (SELECT COALESCE(MAX(id), 1) FROM users));

COMMIT;

// Configuración del playground SQL — curso "SQL y Bases de Datos desde Cero"
// (sql-bases-datos-desde-cero-01, curso en vivo: 6 módulos, 15 lecciones).
//
// Rediseñado para coincidir con el curso en vivo (no la versión v9 anterior).
// Cada práctica practica SOLO lo enseñado en su módulo. Verificado ejecutando
// cada seed y cada expectedSql/estado final en SQLite.
//
// DIALÉCTO: SQLite (sql.js en navegador). MySQL usa AUTO_INCREMENT; en este
// entorno se usa AUTOINCREMENT. UPPER() en SQLite solo convierte ASCII:
// UPPER('Azúcar') da 'AZúCAR' (no es error del estudiante).
//
// MÓDULOS 1-2: sin ejercicios SQL (el curso no enseña SQL en esos módulos).
// MÓDULO 3: mi_primera_bd (estudiantes, profesores, cursos, inscripciones).
//   Datos de estudiantes tomados exactamente de las lecciones 3.1 y 3.2.
//   Profesores/cursos/inscripciones: filas de apoyo mínimas, coherentes con la
//   estructura creada en 3.2 (la lección crea las tablas pero no da filas).
// MÓDULO 4: colmado (clientes, ventas, productos, detalle_ventas). Datos
//   coherentes con las lecciones 4.1/4.2: 5 filas de ventas-clientes, Carlos
//   Ruiz sin compras (NULL en LEFT JOIN).
// MÓDULO 5: mi_primera_bd, solo COUNT (lección 5.1).
// MÓDULO 6: proyecto almacén (bd_almacen) según lección 6.1.

export interface SqlExercise {
  id: string; title: string; prompt: string;
  difficulty?: 'Fácil' | 'Medio' | 'Difícil';
  expectedSql?: string; hints?: string[]; solutionSql?: string; starterSql?: string;
  writable?: boolean; requireOrder?: boolean;
  expectError?: boolean; expectedErrorIncludes?: string;
}

export interface SqlTableSchema {
  name: string;
  columns: Array<{ name: string; type: string; pk?: boolean; fk?: string }>;
  sampleRowsSql?: string;
}

export interface SqlPlaygroundConfig {
  moduleId: string; caseTitle: string; seedSql: string;
  tables: SqlTableSchema[]; exercises: SqlExercise[];
  note?: string;
}

export const SQL_PLAYGROUND_CONFIGS: Record<string, SqlPlaygroundConfig> = {
  'smod-3': {
    moduleId: `smod-3`,
    caseTitle: `mi_primera_bd: tu primera base de datos en SQL`,
    note: `Entorno: SQLite (sql.js en navegador). En MySQL se usa AUTO_INCREMENT; aquí equivale a AUTOINCREMENT. UPPER() en SQLite solo convierte ASCII (UPPER('Azúcar') da 'AZúCAR').`,
    seedSql: `CREATE TABLE estudiantes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nombre TEXT NOT NULL,
  correo TEXT,
  telefono TEXT,
  fecha_inscripcion TEXT
);
CREATE TABLE profesores (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nombre TEXT NOT NULL,
  telefono TEXT UNIQUE,
  especialidad TEXT
);
CREATE TABLE cursos (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nombre TEXT NOT NULL,
  descripcion TEXT,
  duracion_horas INTEGER,
  profesor_id INTEGER REFERENCES profesores(id)
);
CREATE TABLE inscripciones (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  estudiante_id INTEGER REFERENCES estudiantes(id),
  curso_id INTEGER REFERENCES cursos(id),
  fecha_inscripcion TEXT
);
INSERT INTO estudiantes (nombre, correo, telefono, fecha_inscripcion) VALUES
  ('Ana López', 'ana@correo.com', '809-555-0101', '2026-01-15'),
  ('Carlos Ruiz', 'carlos@correo.com', '809-555-0102', '2026-01-16'),
  ('María Pérez', 'maria@correo.com', '809-555-0103', '2026-01-20'),
  ('Luis Gómez', 'luis@correo.com', '809-555-0104', '2026-01-22'),
  ('Sofía Reyes', 'sofia@correo.com', '809-555-0105', '2026-02-01'),
  ('Pedro Núñez', 'pedro@correo.com', '809-555-0106', '2026-02-03'),
  ('Laura Medina', 'laura@correo.com', '809-555-0107', '2026-02-10'),
  ('Diego Torres', 'diego@correo.com', '809-555-0108', '2026-02-12');
-- Datos de apoyo para practicar JOIN/COUNT (tablas creadas en la lección 3.2; filas de apoyo mínimas y coherentes)
INSERT INTO profesores (id, nombre, telefono, especialidad) VALUES
  (1, 'Roberto Díaz', '809-555-0201', 'Bases de datos'),
  (2, 'Carmen Vega', '809-555-0202', 'Programación');
INSERT INTO cursos (id, nombre, descripcion, duracion_horas, profesor_id) VALUES
  (1, 'SQL Básico', 'Consultas y bases de datos desde cero', 20, 1),
  (2, 'Excel Intermedio', 'Hojas de cálculo y análisis', 16, 2),
  (3, 'Programación Web', 'HTML, CSS y JavaScript', 24, 2);
INSERT INTO inscripciones (estudiante_id, curso_id, fecha_inscripcion) VALUES
  (1, 1, '2026-01-20'),
  (2, 1, '2026-01-21'),
  (3, 2, '2026-01-25'),
  (4, 1, '2026-01-26'),
  (5, 2, '2026-02-05'),
  (6, 1, '2026-02-06'),
  (7, 3, '2026-02-11'),
  (8, 2, '2026-02-13');
`,
    tables: [
      { name: `estudiantes`, columns: [{ name: `id`, type: `INTEGER`, pk: true }, { name: `nombre`, type: `TEXT` }, { name: `correo`, type: `TEXT` }, { name: `telefono`, type: `TEXT` }, { name: `fecha_inscripcion`, type: `TEXT` }], sampleRowsSql: `SELECT * FROM estudiantes;` },
      { name: `profesores`, columns: [{ name: `id`, type: `INTEGER`, pk: true }, { name: `nombre`, type: `TEXT` }, { name: `telefono`, type: `TEXT` }, { name: `especialidad`, type: `TEXT` }], sampleRowsSql: `SELECT * FROM profesores;` },
      { name: `cursos`, columns: [{ name: `id`, type: `INTEGER`, pk: true }, { name: `nombre`, type: `TEXT` }, { name: `descripcion`, type: `TEXT` }, { name: `duracion_horas`, type: `INTEGER` }, { name: `profesor_id`, type: `INTEGER`, fk: `profesores.id` }], sampleRowsSql: `SELECT * FROM cursos;` },
      { name: `inscripciones`, columns: [{ name: `id`, type: `INTEGER`, pk: true }, { name: `estudiante_id`, type: `INTEGER`, fk: `estudiantes.id` }, { name: `curso_id`, type: `INTEGER`, fk: `cursos.id` }, { name: `fecha_inscripcion`, type: `TEXT` }], sampleRowsSql: `SELECT * FROM inscripciones;` },
    ],
    exercises: [
      { id: `m3-1`, title: `Ver todos los estudiantes`, prompt: `La academia acaba de cargar sus primeros estudiantes en mi_primera_bd. Muestra todas las columnas y todas las filas de la tabla estudiantes.`, difficulty: `Fácil`, starterSql: `SELECT * FROM estudiantes;`, expectedSql: `SELECT * FROM estudiantes;`, solutionSql: `SELECT * FROM estudiantes;`, hints: [`Usa SELECT * para traer todas las columnas.`, `La tabla se llama estudiantes.`, `Termina la sentencia con punto y coma.`] },
      { id: `m3-2`, title: `Solo nombre y correo`, prompt: `La secretaria solo necesita el nombre y el correo de cada estudiante para enviar un aviso. Muestra únicamente las columnas nombre y correo de la tabla estudiantes.`, difficulty: `Fácil`, starterSql: `SELECT nombre, correo FROM estudiantes;`, expectedSql: `SELECT nombre, correo FROM estudiantes;`, solutionSql: `SELECT nombre, correo FROM estudiantes;`, hints: [`En lugar de *, escribe los nombres de las columnas separados por coma.`, `El orden pedido es: nombre, correo.`, `La tabla es estudiantes.`] },
      { id: `m3-3`, title: `Estudiantes inscritos desde febrero`, prompt: `La academia quiere ver quiénes se inscribieron desde febrero. Muestra el nombre y el correo de los estudiantes cuya fecha_inscripcion sea mayor o igual a '2026-02-01'.`, difficulty: `Fácil`, starterSql: `SELECT nombre, correo
FROM estudiantes
WHERE fecha_inscripcion >= '2026-02-01';`, expectedSql: `SELECT nombre, correo FROM estudiantes WHERE fecha_inscripcion >= '2026-02-01';`, solutionSql: `SELECT nombre, correo FROM estudiantes WHERE fecha_inscripcion >= '2026-02-01';`, hints: [`Usa WHERE después de FROM.`, `Compara fecha_inscripcion con '2026-02-01' usando >=.`, `Los textos/fechas van entre comillas simples.`] },
      { id: `m3-4`, title: `Saludo con CONCAT`, prompt: `Crea un saludo para Ana López usando CONCAT. Devuelve una sola columna llamada saludo con el texto 'Hola, Ana López' (concatenando 'Hola, ' con el nombre del estudiante cuyo id es 1).`, difficulty: `Medio`, starterSql: `SELECT CONCAT('Hola, ', nombre) AS saludo
FROM estudiantes
WHERE id = 1;`, expectedSql: `SELECT CONCAT('Hola, ', nombre) AS saludo FROM estudiantes WHERE id = 1;`, solutionSql: `SELECT CONCAT('Hola, ', nombre) AS saludo FROM estudiantes WHERE id = 1;`, hints: [`CONCAT une textos: CONCAT('Hola, ', nombre).`, `Usa AS saludo para nombrar la columna.`, `Filtra con WHERE id = 1.`] },
      { id: `m3-5`, title: `Insertar un nuevo estudiante`, prompt: `La academia inscribió a una nueva estudiante. Inserta en la tabla estudiantes una fila con estos datos: nombre 'Elena Cruz', correo 'elena@correo.com', telefono '809-555-0109', fecha_inscripcion '2026-02-15'. No escribas el id: se genera automáticamente.`, difficulty: `Medio`, starterSql: `INSERT INTO estudiantes (nombre, correo, telefono, fecha_inscripcion)
VALUES ('Elena Cruz', 'elena@correo.com', '809-555-0109', '2026-02-15');`, expectedSql: `INSERT INTO estudiantes (nombre, correo, telefono, fecha_inscripcion) VALUES ('Elena Cruz', 'elena@correo.com', '809-555-0109', '2026-02-15');`, solutionSql: `INSERT INTO estudiantes (nombre, correo, telefono, fecha_inscripcion)
VALUES ('Elena Cruz', 'elena@correo.com', '809-555-0109', '2026-02-15');`, hints: [`Usa INSERT INTO estudiantes (columnas...) VALUES (...).`, `Los textos van entre comillas simples.`, `No incluyas la columna id; es AUTOINCREMENT.`], writable: true }
    ],
  },
  'smod-4': {
    moduleId: `smod-4`,
    caseTitle: `El colmado: unir tablas con JOIN`,
    note: `Entorno: SQLite (sql.js en navegador). En MySQL se usa AUTO_INCREMENT; aquí equivale a AUTOINCREMENT. UPPER() en SQLite solo convierte ASCII (UPPER('Azúcar') da 'AZúCAR'). Datos coherentes con la lección: 5 ventas con cliente, Carlos Ruiz sin compras (NULL en LEFT JOIN).`,
    seedSql: `CREATE TABLE clientes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nombre TEXT NOT NULL,
  telefono TEXT,
  barrio TEXT
);
CREATE TABLE ventas (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  cliente_id INTEGER REFERENCES clientes(id),
  fecha TEXT,
  total REAL,
  metodo_pago TEXT
);
CREATE TABLE productos (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nombre TEXT NOT NULL,
  precio REAL
);
CREATE TABLE detalle_ventas (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  venta_id INTEGER REFERENCES ventas(id),
  producto_id INTEGER REFERENCES productos(id),
  cantidad INTEGER,
  subtotal REAL
);
INSERT INTO clientes (id, nombre, telefono, barrio) VALUES
  (1, 'María Pérez', '809-555-0101', 'Los Mina'),
  (2, 'Juan Santos', '809-555-0102', 'Villa Mella'),
  (3, 'Ana Gómez', '809-555-0103', 'Santo Domingo Este'),
  (4, 'Carlos Ruiz', NULL, 'Los Alcarrizos');
INSERT INTO productos (id, nombre, precio) VALUES
  (1, 'Arroz', 55),
  (2, 'Aceite', 650),
  (3, 'Café', 240);
INSERT INTO ventas (id, cliente_id, fecha, total, metodo_pago) VALUES
  (1, 1, '2026-11-20', 1580, 'efectivo'),
  (2, 3, '2026-11-21', 6700, 'tarjeta'),
  (3, 1, '2026-11-22', 2800, 'efectivo'),
  (4, 2, '2026-11-23', 16500, 'efectivo'),
  (5, 1, '2026-11-24', 12035, 'transferencia');
INSERT INTO detalle_ventas (id, venta_id, producto_id, cantidad, subtotal) VALUES
  (1, 1, 1, 20, 1100),
  (2, 1, 3, 2, 480),
  (3, 2, 2, 10, 6500),
  (4, 3, 1, 40, 2200),
  (5, 4, 2, 25, 16250),
  (6, 5, 3, 5, 1200);
`,
    tables: [
      { name: `clientes`, columns: [{ name: `id`, type: `INTEGER`, pk: true }, { name: `nombre`, type: `TEXT` }, { name: `telefono`, type: `TEXT` }, { name: `barrio`, type: `TEXT` }], sampleRowsSql: `SELECT * FROM clientes;` },
      { name: `ventas`, columns: [{ name: `id`, type: `INTEGER`, pk: true }, { name: `cliente_id`, type: `INTEGER`, fk: `clientes.id` }, { name: `fecha`, type: `TEXT` }, { name: `total`, type: `REAL` }, { name: `metodo_pago`, type: `TEXT` }], sampleRowsSql: `SELECT * FROM ventas;` },
      { name: `productos`, columns: [{ name: `id`, type: `INTEGER`, pk: true }, { name: `nombre`, type: `TEXT` }, { name: `precio`, type: `REAL` }], sampleRowsSql: `SELECT * FROM productos;` },
      { name: `detalle_ventas`, columns: [{ name: `id`, type: `INTEGER`, pk: true }, { name: `venta_id`, type: `INTEGER`, fk: `ventas.id` }, { name: `producto_id`, type: `INTEGER`, fk: `productos.id` }, { name: `cantidad`, type: `INTEGER` }, { name: `subtotal`, type: `REAL` }], sampleRowsSql: `SELECT * FROM detalle_ventas;` },
    ],
    exercises: [
      { id: `m4-1`, title: `Ventas con nombre del cliente (INNER JOIN)`, prompt: `Las ventas solo guardan cliente_id. Une ventas con clientes para ver cada venta con el nombre del cliente. Muestra: id de la venta, nombre del cliente, fecha y total. Usa INNER JOIN con la condición ventas.cliente_id = clientes.id.`, difficulty: `Fácil`, starterSql: `SELECT v.id, c.nombre, v.fecha, v.total
FROM ventas v
INNER JOIN clientes c ON v.cliente_id = c.id;`, expectedSql: `SELECT v.id, c.nombre, v.fecha, v.total FROM ventas v INNER JOIN clientes c ON v.cliente_id = c.id;`, solutionSql: `SELECT v.id, c.nombre, v.fecha, v.total
FROM ventas v
INNER JOIN clientes c ON v.cliente_id = c.id;`, hints: [`FROM ventas v INNER JOIN clientes c ON ...`, `La condición ON une v.cliente_id con c.id.`, `Selecciona v.id, c.nombre, v.fecha, v.total.`] },
      { id: `m4-2`, title: `Todos los clientes, compren o no (LEFT JOIN)`, prompt: `La dirección quiere ver todos los clientes, incluso los que no han comprado. Muestra el nombre del cliente, el id de la venta (como venta_id) y el total. Usa LEFT JOIN desde clientes hacia ventas. Carlos Ruiz debe aparecer con NULL en venta_id y total.`, difficulty: `Medio`, starterSql: `SELECT c.nombre, v.id AS venta_id, v.total
FROM clientes c
LEFT JOIN ventas v ON v.cliente_id = c.id
ORDER BY c.id, v.id;`, expectedSql: `SELECT c.nombre, v.id AS venta_id, v.total FROM clientes c LEFT JOIN ventas v ON v.cliente_id = c.id ORDER BY c.id, v.id;`, solutionSql: `SELECT c.nombre, v.id AS venta_id, v.total
FROM clientes c
LEFT JOIN ventas v ON v.cliente_id = c.id
ORDER BY c.id, v.id;`, hints: [`La tabla de la izquierda es clientes: FROM clientes c LEFT JOIN ventas v ...`, `Si no hay venta, las columnas de ventas salen NULL.`, `Usa ORDER BY c.id, v.id para un orden estable.`], requireOrder: true },
      { id: `m4-3`, title: `JOIN de tres tablas: venta, cliente y producto`, prompt: `Haz un reporte que una tres tablas: detalle_ventas, ventas y clientes, y además productos. Muestra venta_id, nombre del cliente (cliente), nombre del producto (producto) y cantidad. Ordena por venta_id y detalle_ventas.id.`, difficulty: `Medio`, starterSql: `SELECT v.id AS venta_id, c.nombre AS cliente, p.nombre AS producto, d.cantidad
FROM detalle_ventas d
JOIN ventas v ON d.venta_id = v.id
JOIN clientes c ON v.cliente_id = c.id
JOIN productos p ON d.producto_id = p.id
ORDER BY v.id, d.id;`, expectedSql: `SELECT v.id AS venta_id, c.nombre AS cliente, p.nombre AS producto, d.cantidad FROM detalle_ventas d JOIN ventas v ON d.venta_id = v.id JOIN clientes c ON v.cliente_id = c.id JOIN productos p ON d.producto_id = p.id ORDER BY v.id, d.id;`, solutionSql: `SELECT v.id AS venta_id, c.nombre AS cliente, p.nombre AS producto, d.cantidad
FROM detalle_ventas d
JOIN ventas v ON d.venta_id = v.id
JOIN clientes c ON v.cliente_id = c.id
JOIN productos p ON d.producto_id = p.id
ORDER BY v.id, d.id;`, hints: [`Empieza desde detalle_ventas d.`, `Encadena JOIN ventas v y JOIN clientes c y JOIN productos p.`, `Cada JOIN necesita su propio ON.`], requireOrder: true }
    ],
  },
  'smod-5': {
    moduleId: `smod-5`,
    caseTitle: `mi_primera_bd: contar con COUNT`,
    note: `Entorno: SQLite (sql.js en navegador). En MySQL se usa AUTO_INCREMENT; aquí equivale a AUTOINCREMENT. UPPER() en SQLite solo convierte ASCII (UPPER('Azúcar') da 'AZúCAR').`,
    seedSql: `CREATE TABLE estudiantes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nombre TEXT NOT NULL,
  correo TEXT,
  telefono TEXT,
  fecha_inscripcion TEXT
);
CREATE TABLE profesores (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nombre TEXT NOT NULL,
  telefono TEXT UNIQUE,
  especialidad TEXT
);
CREATE TABLE cursos (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nombre TEXT NOT NULL,
  descripcion TEXT,
  duracion_horas INTEGER,
  profesor_id INTEGER REFERENCES profesores(id)
);
CREATE TABLE inscripciones (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  estudiante_id INTEGER REFERENCES estudiantes(id),
  curso_id INTEGER REFERENCES cursos(id),
  fecha_inscripcion TEXT
);
INSERT INTO estudiantes (nombre, correo, telefono, fecha_inscripcion) VALUES
  ('Ana López', 'ana@correo.com', '809-555-0101', '2026-01-15'),
  ('Carlos Ruiz', 'carlos@correo.com', '809-555-0102', '2026-01-16'),
  ('María Pérez', 'maria@correo.com', '809-555-0103', '2026-01-20'),
  ('Luis Gómez', 'luis@correo.com', '809-555-0104', '2026-01-22'),
  ('Sofía Reyes', 'sofia@correo.com', '809-555-0105', '2026-02-01'),
  ('Pedro Núñez', 'pedro@correo.com', '809-555-0106', '2026-02-03'),
  ('Laura Medina', 'laura@correo.com', '809-555-0107', '2026-02-10'),
  ('Diego Torres', 'diego@correo.com', '809-555-0108', '2026-02-12');
-- Datos de apoyo para practicar JOIN/COUNT (tablas creadas en la lección 3.2; filas de apoyo mínimas y coherentes)
INSERT INTO profesores (id, nombre, telefono, especialidad) VALUES
  (1, 'Roberto Díaz', '809-555-0201', 'Bases de datos'),
  (2, 'Carmen Vega', '809-555-0202', 'Programación');
INSERT INTO cursos (id, nombre, descripcion, duracion_horas, profesor_id) VALUES
  (1, 'SQL Básico', 'Consultas y bases de datos desde cero', 20, 1),
  (2, 'Excel Intermedio', 'Hojas de cálculo y análisis', 16, 2),
  (3, 'Programación Web', 'HTML, CSS y JavaScript', 24, 2);
INSERT INTO inscripciones (estudiante_id, curso_id, fecha_inscripcion) VALUES
  (1, 1, '2026-01-20'),
  (2, 1, '2026-01-21'),
  (3, 2, '2026-01-25'),
  (4, 1, '2026-01-26'),
  (5, 2, '2026-02-05'),
  (6, 1, '2026-02-06'),
  (7, 3, '2026-02-11'),
  (8, 2, '2026-02-13');
`,
    tables: [
      { name: `estudiantes`, columns: [{ name: `id`, type: `INTEGER`, pk: true }, { name: `nombre`, type: `TEXT` }, { name: `correo`, type: `TEXT` }, { name: `telefono`, type: `TEXT` }, { name: `fecha_inscripcion`, type: `TEXT` }], sampleRowsSql: `SELECT * FROM estudiantes;` },
      { name: `profesores`, columns: [{ name: `id`, type: `INTEGER`, pk: true }, { name: `nombre`, type: `TEXT` }, { name: `telefono`, type: `TEXT` }, { name: `especialidad`, type: `TEXT` }], sampleRowsSql: `SELECT * FROM profesores;` },
      { name: `cursos`, columns: [{ name: `id`, type: `INTEGER`, pk: true }, { name: `nombre`, type: `TEXT` }, { name: `descripcion`, type: `TEXT` }, { name: `duracion_horas`, type: `INTEGER` }, { name: `profesor_id`, type: `INTEGER`, fk: `profesores.id` }], sampleRowsSql: `SELECT * FROM cursos;` },
      { name: `inscripciones`, columns: [{ name: `id`, type: `INTEGER`, pk: true }, { name: `estudiante_id`, type: `INTEGER`, fk: `estudiantes.id` }, { name: `curso_id`, type: `INTEGER`, fk: `cursos.id` }, { name: `fecha_inscripcion`, type: `TEXT` }], sampleRowsSql: `SELECT * FROM inscripciones;` },
    ],
    exercises: [
      { id: `m5-1`, title: `¿Cuántos estudiantes hay?`, prompt: `Cuenta cuántos estudiantes hay en la tabla estudiantes. Devuelve una sola columna llamada total_estudiantes.`, difficulty: `Fácil`, starterSql: `SELECT COUNT(*) AS total_estudiantes
FROM estudiantes;`, expectedSql: `SELECT COUNT(*) AS total_estudiantes FROM estudiantes;`, solutionSql: `SELECT COUNT(*) AS total_estudiantes FROM estudiantes;`, hints: [`Usa COUNT(*).`, `Ponle alias con AS total_estudiantes.`, `No necesitas WHERE.`] },
      { id: `m5-2`, title: `Inscritos desde febrero`, prompt: `Cuenta cuántos estudiantes se inscribieron desde febrero (fecha_inscripcion >= '2026-02-01'). Devuelve una columna llamada total_febrero.`, difficulty: `Fácil`, starterSql: `SELECT COUNT(*) AS total_febrero
FROM estudiantes
WHERE fecha_inscripcion >= '2026-02-01';`, expectedSql: `SELECT COUNT(*) AS total_febrero FROM estudiantes WHERE fecha_inscripcion >= '2026-02-01';`, solutionSql: `SELECT COUNT(*) AS total_febrero
FROM estudiantes
WHERE fecha_inscripcion >= '2026-02-01';`, hints: [`COUNT(*) cuenta filas; WHERE filtra cuáles contar.`, `La condición es fecha_inscripcion >= '2026-02-01'.`, `Usa AS total_febrero.`] },
      { id: `m5-3`, title: `¿Cuántos en el curso 1?`, prompt: `Cuenta cuántos estudiantes se inscribieron en el curso 1. Usa la tabla inscripciones y filtra por curso_id = 1. Devuelve una columna llamada total_curso_1.`, difficulty: `Fácil`, starterSql: `SELECT COUNT(*) AS total_curso_1
FROM inscripciones
WHERE curso_id = 1;`, expectedSql: `SELECT COUNT(*) AS total_curso_1 FROM inscripciones WHERE curso_id = 1;`, solutionSql: `SELECT COUNT(*) AS total_curso_1
FROM inscripciones
WHERE curso_id = 1;`, hints: [`La tabla es inscripciones.`, `Filtra con WHERE curso_id = 1.`, `COUNT(*) devuelve el número de filas que cumplen la condición.`] },
      { id: `m5-4`, title: `Estudiantes por curso (GROUP BY)`, prompt: `Cuenta cuántos estudiantes hay en cada curso. Muestra curso_id y el total como total_estudiantes, agrupado por curso_id y ordenado por curso_id.`, difficulty: `Medio`, starterSql: `SELECT curso_id, COUNT(*) AS total_estudiantes
FROM inscripciones
GROUP BY curso_id
ORDER BY curso_id;`, expectedSql: `SELECT curso_id, COUNT(*) AS total_estudiantes FROM inscripciones GROUP BY curso_id ORDER BY curso_id;`, solutionSql: `SELECT curso_id, COUNT(*) AS total_estudiantes
FROM inscripciones
GROUP BY curso_id
ORDER BY curso_id;`, hints: [`Usa COUNT(*) con GROUP BY curso_id.`, `Sin GROUP BY, COUNT devuelve una sola fila total.`, `Agrega ORDER BY curso_id para un orden estable.`], requireOrder: true }
    ],
  },
  'smod-6': {
    moduleId: `smod-6`,
    caseTitle: `Proyecto final: base de datos del almacén`,
    note: `Entorno: SQLite (sql.js en navegador). En MySQL se usa AUTO_INCREMENT; aquí equivale a AUTOINCREMENT. UPPER() en SQLite solo convierte ASCII (UPPER('Azúcar') da 'AZúCAR').`,
    seedSql: `CREATE TABLE categorias (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nombre TEXT NOT NULL
);
CREATE TABLE proveedores (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nombre TEXT NOT NULL,
  telefono TEXT UNIQUE,
  producto_principal TEXT,
  fecha_registro TEXT DEFAULT (date('now'))
);
CREATE TABLE productos (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nombre TEXT NOT NULL,
  precio REAL,
  stock INTEGER DEFAULT 0,
  categoria_id INTEGER REFERENCES categorias(id),
  proveedor_id INTEGER REFERENCES proveedores(id)
);
CREATE TABLE ubicaciones (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  codigo TEXT NOT NULL,
  descripcion TEXT
);
CREATE TABLE entradas (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  producto_id INTEGER REFERENCES productos(id),
  cantidad INTEGER NOT NULL,
  fecha TEXT
);
CREATE TABLE salidas (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  producto_id INTEGER REFERENCES productos(id),
  cantidad INTEGER NOT NULL,
  fecha TEXT
);
INSERT INTO categorias (id, nombre) VALUES
  (1, 'Granos'),
  (2, 'Bebidas');
INSERT INTO proveedores (id, nombre, telefono, producto_principal, fecha_registro) VALUES
  (1, 'Distribuidora La Fe', '809-555-1001', 'Arroz', '2026-01-10'),
  (2, 'Comercial del Caribe', '809-555-1002', 'Aceite', '2026-01-12'),
  (3, 'Suplidora Nacional', '809-555-1003', 'Leche evaporada', '2026-01-15');
INSERT INTO productos (id, nombre, precio, stock, categoria_id, proveedor_id) VALUES
  (1, 'Arroz', 55, 25, 1, 1),
  (2, 'Azúcar', 40, 10, 1, 1),
  (3, 'Aceite', 650, 8, 1, 2),
  (4, 'Café', 240, 5, 2, 2),
  (5, 'Leche evaporada', 90, 20, 2, 3);
INSERT INTO ubicaciones (id, codigo, descripcion) VALUES
  (1, 'A-01', 'Pasillo A, estante 1'),
  (2, 'B-01', 'Pasillo B, estante 1');
INSERT INTO entradas (id, producto_id, cantidad, fecha) VALUES
  (1, 1, 30, '2026-02-01'),
  (2, 2, 15, '2026-02-01'),
  (3, 3, 10, '2026-02-02'),
  (4, 4, 8, '2026-02-02'),
  (5, 5, 25, '2026-02-03');
INSERT INTO salidas (id, producto_id, cantidad, fecha) VALUES
  (1, 1, 5, '2026-02-05'),
  (2, 2, 5, '2026-02-05'),
  (3, 3, 2, '2026-02-06'),
  (4, 4, 3, '2026-02-06'),
  (5, 5, 5, '2026-02-07');
`,
    tables: [
      { name: `categorias`, columns: [{ name: `id`, type: `INTEGER`, pk: true }, { name: `nombre`, type: `TEXT` }], sampleRowsSql: `SELECT * FROM categorias;` },
      { name: `proveedores`, columns: [{ name: `id`, type: `INTEGER`, pk: true }, { name: `nombre`, type: `TEXT` }, { name: `telefono`, type: `TEXT` }, { name: `producto_principal`, type: `TEXT` }, { name: `fecha_registro`, type: `TEXT` }], sampleRowsSql: `SELECT * FROM proveedores;` },
      { name: `productos`, columns: [{ name: `id`, type: `INTEGER`, pk: true }, { name: `nombre`, type: `TEXT` }, { name: `precio`, type: `REAL` }, { name: `stock`, type: `INTEGER` }, { name: `categoria_id`, type: `INTEGER`, fk: `categorias.id` }, { name: `proveedor_id`, type: `INTEGER`, fk: `proveedores.id` }], sampleRowsSql: `SELECT * FROM productos;` },
      { name: `ubicaciones`, columns: [{ name: `id`, type: `INTEGER`, pk: true }, { name: `codigo`, type: `TEXT` }, { name: `descripcion`, type: `TEXT` }], sampleRowsSql: `SELECT * FROM ubicaciones;` },
      { name: `entradas`, columns: [{ name: `id`, type: `INTEGER`, pk: true }, { name: `producto_id`, type: `INTEGER`, fk: `productos.id` }, { name: `cantidad`, type: `INTEGER` }, { name: `fecha`, type: `TEXT` }], sampleRowsSql: `SELECT * FROM entradas;` },
      { name: `salidas`, columns: [{ name: `id`, type: `INTEGER`, pk: true }, { name: `producto_id`, type: `INTEGER`, fk: `productos.id` }, { name: `cantidad`, type: `INTEGER` }, { name: `fecha`, type: `TEXT` }], sampleRowsSql: `SELECT * FROM salidas;` },
    ],
    exercises: [
      { id: `m6-1`, title: `Stock calculado por producto`, prompt: `Calcula el stock de cada producto como entradas menos salidas, usando la fórmula del proyecto del almacén. Muestra el nombre del producto y stock_calculado. Ordena por id del producto.`, difficulty: `Medio`, starterSql: `SELECT p.nombre,
  (SELECT COALESCE(SUM(e.cantidad), 0) FROM entradas e WHERE e.producto_id = p.id)
  - (SELECT COALESCE(SUM(s.cantidad), 0) FROM salidas s WHERE s.producto_id = p.id) AS stock_calculado
FROM productos p
ORDER BY p.id;`, expectedSql: `SELECT p.nombre, (SELECT COALESCE(SUM(e.cantidad),0) FROM entradas e WHERE e.producto_id=p.id) - (SELECT COALESCE(SUM(s.cantidad),0) FROM salidas s WHERE s.producto_id=p.id) AS stock_calculado FROM productos p ORDER BY p.id;`, solutionSql: `SELECT p.nombre,
  (SELECT COALESCE(SUM(e.cantidad), 0) FROM entradas e WHERE e.producto_id = p.id)
  - (SELECT COALESCE(SUM(s.cantidad), 0) FROM salidas s WHERE s.producto_id = p.id) AS stock_calculado
FROM productos p
ORDER BY p.id;`, hints: [`Suma entradas por producto y réstale la suma de salidas.`, `Usa COALESCE(..., 0) para tratar ausencia como cero.`, `Usa subconsultas correlacionadas con WHERE e.producto_id = p.id.`], requireOrder: true },
      { id: `m6-2`, title: `Productos por categoría (JOIN)`, prompt: `Lista los productos con el nombre de su categoría. Muestra categoria y producto, uniendo productos con categorias por categoria_id. Ordena por categoría y producto.`, difficulty: `Fácil`, starterSql: `SELECT c.nombre AS categoria, p.nombre AS producto
FROM productos p
JOIN categorias c ON p.categoria_id = c.id
ORDER BY c.nombre, p.nombre;`, expectedSql: `SELECT c.nombre AS categoria, p.nombre AS producto FROM productos p JOIN categorias c ON p.categoria_id = c.id ORDER BY c.nombre, p.nombre;`, solutionSql: `SELECT c.nombre AS categoria, p.nombre AS producto
FROM productos p
JOIN categorias c ON p.categoria_id = c.id
ORDER BY c.nombre, p.nombre;`, hints: [`JOIN productos p con categorias c.`, `La condición es p.categoria_id = c.id.`, `Selecciona c.nombre AS categoria, p.nombre AS producto.`], requireOrder: true },
      { id: `m6-3`, title: `Productos por proveedor (JOIN)`, prompt: `Lista los productos con el nombre de su proveedor. Muestra proveedor y producto, uniendo productos con proveedores por proveedor_id. Ordena por proveedor y producto.`, difficulty: `Fácil`, starterSql: `SELECT pr.nombre AS proveedor, p.nombre AS producto
FROM productos p
JOIN proveedores pr ON p.proveedor_id = pr.id
ORDER BY pr.nombre, p.nombre;`, expectedSql: `SELECT pr.nombre AS proveedor, p.nombre AS producto FROM productos p JOIN proveedores pr ON p.proveedor_id = pr.id ORDER BY pr.nombre, p.nombre;`, solutionSql: `SELECT pr.nombre AS proveedor, p.nombre AS producto
FROM productos p
JOIN proveedores pr ON p.proveedor_id = pr.id
ORDER BY pr.nombre, p.nombre;`, hints: [`JOIN productos p con proveedores pr.`, `La condición es p.proveedor_id = pr.id.`, `Ordena por pr.nombre, p.nombre.`], requireOrder: true },
      { id: `m6-4`, title: `Conteo total de productos (COUNT)`, prompt: `Cuenta cuántos productos hay en el almacén. Devuelve una columna llamada total_productos.`, difficulty: `Fácil`, starterSql: `SELECT COUNT(*) AS total_productos
FROM productos;`, expectedSql: `SELECT COUNT(*) AS total_productos FROM productos;`, solutionSql: `SELECT COUNT(*) AS total_productos FROM productos;`, hints: [`Usa COUNT(*) sobre productos.`, `Dale alias total_productos.`] },
      { id: `m6-5`, title: `Productos por categoría (COUNT + GROUP BY)`, prompt: `Cuenta cuántos productos hay en cada categoría. Muestra categoria_id y total, agrupado por categoria_id y ordenado por categoria_id.`, difficulty: `Medio`, starterSql: `SELECT categoria_id, COUNT(*) AS total
FROM productos
GROUP BY categoria_id
ORDER BY categoria_id;`, expectedSql: `SELECT categoria_id, COUNT(*) AS total FROM productos GROUP BY categoria_id ORDER BY categoria_id;`, solutionSql: `SELECT categoria_id, COUNT(*) AS total
FROM productos
GROUP BY categoria_id
ORDER BY categoria_id;`, hints: [`Agrupa por categoria_id.`, `COUNT(*) cuenta filas por grupo.`, `Ordena por categoria_id.`], requireOrder: true }
    ],
  },
};

export function getSqlPlaygroundConfig(moduleId?: string | null): SqlPlaygroundConfig | null {
  if (!moduleId) return null;
  return SQL_PLAYGROUND_CONFIGS[moduleId] ?? null;
}

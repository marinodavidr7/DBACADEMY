// Configuración del playground SQL — curso "SQL y Bases de Datos desde Cero"
// (sql-bases-datos-desde-cero-01). Contenido producido desde las lecciones del
// curso y verificado ejecutando CADA seed y CADA expectedSql en SQLite.
//
// DIALECTO: SQLite (sql.js en el navegador). Diferencias con el PostgreSQL del
// curso: SERIAL -> INTEGER PRIMARY KEY AUTOINCREMENT; NOW() -> datetime('now');
// EXTRACT(MONTH FROM fecha) -> strftime('%m', fecha). Fechas como TEXT 'YYYY-MM-DD'.
//
// MODELO DE VERIFICACIÓN ASUMIDO: la app ejecuta el SQL del estudiante y el
// expectedSql en dos bases frescas del mismo seedSql y compara los resultados.
// Para los ejercicios writable (INSERT/UPDATE/DELETE/CREATE), la comparación
// debe hacerse sobre el ESTADO FINAL de las tablas afectadas (o sobre el error
// en los ejercicios 6.6), porque un INSERT no devuelve filas que comparar.
// Si la app compara solo el resultado inmediato, esos ejercicios siempre
// darán "correcto" aunque el estudiante no haga nada: hay que comparar estado.
//
// NOTAS DE DISEÑO (decisiones documentadas para David):
// - Teléfonos de los 4 clientes iniciales: NULL (el curso no los da; Luis Peña
//   809-555-0100 aparece solo como INSERT nuevo en la lección 6.1).
// - fecha_registro de clientes: fechas ilustrativas de noviembre 2026.
// - Proveedores del ejercicio 7.7: Distribuidora La Fe (Arroz), Comercial del
//   Caribe (Aceite), Suplidora Nacional (Leche evaporada); teléfonos NULL.
// - FULL JOIN (lección 4.4) se escribe con su forma portable LEFT JOIN +
//   UNION ALL: sql.js antiguo no tiene FULL JOIN. El resultado es el mismo.
// - UPPER() en SQLite solo convierte ASCII: UPPER('Azúcar') da 'AZúCAR'.
// - La venta del ejercicio 6.7 deja el stock del Azúcar en -2 (tenía 0 y se
//   venden 2): el curso no lo discute; la base no tiene CHECK de stock >= 0.
// - El ejercicio 6.5 usa fecha '2026-11-29' (el "hoy" del curso).
// - La imagen de la lección 4.4 dice 13 filas en el FULL JOIN, pero el
//   resultado correcto es 14 (también la Avena nunca se vendió).
// - El material de la lección 2.5 omite la Avena (son 4 granos baratos, no 3)
//   y el de 2.3 omite los Huevos y el Salami (son 4 productos de más de 100,
//   no 2).
// - El material de la lección 7.6 dice que el Aceite es primero en valor con
//   32,500 "si el stock es 50": con el stock real (8) el valor es 5,200 y el
//   primero es Huevos (6,000). El ejercicio usa los valores reales del seed.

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
}

export const SQL_PLAYGROUND_CONFIGS: Record<string, SqlPlaygroundConfig> = {
  'smod-1': {
    moduleId: `smod-1`,
    caseTitle: `El colmado de doña María: la base de datos`,
    seedSql: `CREATE TABLE clientes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nombre TEXT NOT NULL,
  telefono TEXT,
  barrio TEXT,
  fecha_registro TEXT DEFAULT CURRENT_DATE
);
CREATE TABLE productos (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nombre TEXT NOT NULL,
  categoria TEXT,
  precio NUMERIC(10,2) NOT NULL CHECK (precio > 0),
  stock INTEGER DEFAULT 0,
  unidad TEXT
);
CREATE TABLE ventas (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  cliente_id INTEGER REFERENCES clientes(id),
  fecha TEXT DEFAULT CURRENT_DATE,
  total NUMERIC(10,2),
  metodo_pago TEXT
);
CREATE TABLE detalle_ventas (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  venta_id INTEGER REFERENCES ventas(id),
  producto_id INTEGER REFERENCES productos(id),
  cantidad INTEGER CHECK (cantidad > 0),
  precio_unitario NUMERIC(10,2),
  subtotal NUMERIC(10,2)
);
INSERT INTO clientes (id, nombre, telefono, barrio, fecha_registro) VALUES
  (1, 'María Pérez', NULL, 'Los Mina', '2026-11-03'),
  (2, 'Juan Santos', NULL, 'Villa Mella', '2026-11-05'),
  (3, 'Ana Gómez', NULL, 'Santo Domingo Este', '2026-11-10'),
  (4, 'Carlos Ruiz', NULL, 'Los Alcarrizos', '2026-11-12');
INSERT INTO productos (id, nombre, categoria, precio, stock, unidad) VALUES
  (1, 'Arroz', 'granos', 55, 25, 'libra'),
  (2, 'Azúcar', 'granos', 40, 0, 'funda'),
  (3, 'Aceite', 'aceites', 650, 8, 'galón'),
  (4, 'Habichuelas', 'granos', 75, 12, 'libra'),
  (5, 'Café', 'bebidas', 240, 5, 'libra'),
  (6, 'Leche evaporada', 'lácteos', 90, 0, 'lata'),
  (7, 'Huevos', 'proteínas', 200, 30, 'cartón'),
  (8, 'Salami', 'proteínas', 180, 7, 'libra'),
  (9, 'Pan', 'panadería', 25, 40, 'unidad'),
  (10, 'Avena', 'granos', 56, 15, 'libra');
INSERT INTO ventas (id, cliente_id, fecha, total, metodo_pago) VALUES
  (1, 1, '2026-11-20', 1580, 'efectivo'),
  (2, 3, '2026-11-21', 6700, 'tarjeta'),
  (3, 1, '2026-11-22', 2800, 'efectivo'),
  (4, 2, '2026-11-23', 16500, 'efectivo'),
  (5, 1, '2026-11-24', 12035, 'transferencia');
INSERT INTO detalle_ventas (id, venta_id, producto_id, cantidad, precio_unitario, subtotal) VALUES
  (1, 1, 1, 20, 55, 1100),
  (2, 1, 5, 2, 240, 480),
  (3, 2, 3, 10, 650, 6500),
  (4, 2, 2, 5, 40, 200),
  (5, 3, 1, 40, 55, 2200),
  (6, 3, 7, 3, 200, 600),
  (7, 4, 3, 25, 650, 16250),
  (8, 4, 9, 10, 25, 250),
  (9, 5, 1, 35, 55, 1925),
  (10, 5, 3, 15, 650, 9750),
  (11, 5, 8, 2, 180, 360);
`,
    tables: [
      { name: `clientes`, columns: [{ name: `id`, type: `INTEGER`, pk: true }, { name: `nombre`, type: `TEXT` }, { name: `telefono`, type: `TEXT` }, { name: `barrio`, type: `TEXT` }, { name: `fecha_registro`, type: `TEXT` }], sampleRowsSql: `SELECT * FROM clientes;` },
      { name: `productos`, columns: [{ name: `id`, type: `INTEGER`, pk: true }, { name: `nombre`, type: `TEXT` }, { name: `categoria`, type: `TEXT` }, { name: `precio`, type: `NUMERIC(10,2)` }, { name: `stock`, type: `INTEGER` }, { name: `unidad`, type: `TEXT` }], sampleRowsSql: `SELECT * FROM productos;` },
      { name: `ventas`, columns: [{ name: `id`, type: `INTEGER`, pk: true }, { name: `cliente_id`, type: `INTEGER`, fk: `clientes.id` }, { name: `fecha`, type: `TEXT` }, { name: `total`, type: `NUMERIC(10,2)` }, { name: `metodo_pago`, type: `TEXT` }], sampleRowsSql: `SELECT * FROM ventas;` },
      { name: `detalle_ventas`, columns: [{ name: `id`, type: `INTEGER`, pk: true }, { name: `venta_id`, type: `INTEGER`, fk: `ventas.id` }, { name: `producto_id`, type: `INTEGER`, fk: `productos.id` }, { name: `cantidad`, type: `INTEGER` }, { name: `precio_unitario`, type: `NUMERIC(10,2)` }, { name: `subtotal`, type: `NUMERIC(10,2)` }], sampleRowsSql: `SELECT * FROM detalle_ventas;` },
    ],
    exercises: [
    {
      id: `m1-e1`,
      title: `Tu primer SELECT: todo el inventario`,
      prompt: `Doña María quiere ver todo su inventario de un vistazo. Escribe la consulta que muestra TODAS las columnas de TODOS los productos. Deberías ver 10 filas, una por producto.`,
      difficulty: `Fácil`,
      expectedSql: `SELECT * FROM productos;`,
      hints: [`SELECT elige las columnas y FROM dice de qué tabla salen.`, `El asterisco (*) significa 'todas las columnas'.`, `La consulta es: SELECT * FROM productos;`],
      solutionSql: `SELECT * FROM productos;`,
      starterSql: `SELECT * FROM productos;`,
    },
    {
      id: `m1-e2`,
      title: `Los clientes de Los Mina`,
      prompt: `Un cliente de Los Mina pregunta cuánto debe y doña María lo busca en la tabla clientes. Muestra todos los datos de los clientes que viven en Los Mina. Deberías ver 1 fila: María Pérez.`,
      difficulty: `Fácil`,
      expectedSql: `SELECT * FROM clientes WHERE barrio = 'Los Mina';`,
      hints: [`Para filtrar filas se usa WHERE después de FROM.`, `Los textos van entre comillas simples: barrio = 'Los Mina'.`, `La consulta es: SELECT * FROM clientes WHERE barrio = 'Los Mina';`],
      solutionSql: `SELECT * FROM clientes WHERE barrio = 'Los Mina';`,
      starterSql: `SELECT * FROM clientes WHERE barrio = ___; -- escribe el barrio entre comillas simples`,
    },
    {
      id: `m1-e3`,
      title: `¿Cuánto cuesta el aceite?`,
      prompt: `Un proveedor llama y pregunta el precio del aceite. Muestra el nombre y el precio del producto que se llama 'Aceite'. Deberías ver una sola fila con el precio 650.`,
      difficulty: `Fácil`,
      expectedSql: `SELECT nombre, precio FROM productos WHERE nombre = 'Aceite';`,
      hints: [`Pide solo las columnas que necesitas: nombre y precio.`, `Filtra por el nombre con WHERE nombre = 'Aceite'.`, `La consulta es: SELECT nombre, precio FROM productos WHERE nombre = 'Aceite';`],
      solutionSql: `SELECT nombre, precio FROM productos WHERE nombre = 'Aceite';`,
    },
    {
      id: `m1-e4`,
      title: `Nombre y teléfono de todos los clientes`,
      prompt: `Doña María quiere la lista de clientes con su teléfono para avisarles de una oferta. Muestra el nombre y el teléfono de los 4 clientes. Fíjate bien en el resultado: ¿qué ves en la columna teléfono y por qué?`,
      difficulty: `Medio`,
      expectedSql: `SELECT nombre, telefono FROM clientes;`,
      hints: [`El teléfono es una columna de la tabla clientes, como el nombre.`, `Pide las dos columnas en el SELECT, separadas por una coma.`, `La consulta es: SELECT nombre, telefono FROM clientes;`],
      solutionSql: `SELECT nombre, telefono FROM clientes;`,
    },
    {
      id: `m1-e5`,
      title: `¿Cuántos productos tiene el colmado?`,
      prompt: `Sin contar a mano: usa COUNT(*) para saber cuántos productos hay en la tabla productos. Deberías ver el número 10.`,
      difficulty: `Medio`,
      expectedSql: `SELECT COUNT(*) AS total_productos FROM productos;`,
      hints: [`COUNT(*) cuenta todas las filas de la tabla.`, `Con AS le pones un nombre claro a la columna del resultado.`, `La consulta es: SELECT COUNT(*) AS total_productos FROM productos;`],
      solutionSql: `SELECT COUNT(*) AS total_productos FROM productos;`,
    },
    ],
  },
  'smod-2': {
    moduleId: `smod-2`,
    caseTitle: `El colmado de doña María: la lista de precios`,
    seedSql: `CREATE TABLE clientes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nombre TEXT NOT NULL,
  telefono TEXT,
  barrio TEXT,
  fecha_registro TEXT DEFAULT CURRENT_DATE
);
CREATE TABLE productos (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nombre TEXT NOT NULL,
  categoria TEXT,
  precio NUMERIC(10,2) NOT NULL CHECK (precio > 0),
  stock INTEGER DEFAULT 0,
  unidad TEXT
);
CREATE TABLE ventas (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  cliente_id INTEGER REFERENCES clientes(id),
  fecha TEXT DEFAULT CURRENT_DATE,
  total NUMERIC(10,2),
  metodo_pago TEXT
);
CREATE TABLE detalle_ventas (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  venta_id INTEGER REFERENCES ventas(id),
  producto_id INTEGER REFERENCES productos(id),
  cantidad INTEGER CHECK (cantidad > 0),
  precio_unitario NUMERIC(10,2),
  subtotal NUMERIC(10,2)
);
INSERT INTO clientes (id, nombre, telefono, barrio, fecha_registro) VALUES
  (1, 'María Pérez', NULL, 'Los Mina', '2026-11-03'),
  (2, 'Juan Santos', NULL, 'Villa Mella', '2026-11-05'),
  (3, 'Ana Gómez', NULL, 'Santo Domingo Este', '2026-11-10'),
  (4, 'Carlos Ruiz', NULL, 'Los Alcarrizos', '2026-11-12');
INSERT INTO productos (id, nombre, categoria, precio, stock, unidad) VALUES
  (1, 'Arroz', 'granos', 55, 25, 'libra'),
  (2, 'Azúcar', 'granos', 40, 0, 'funda'),
  (3, 'Aceite', 'aceites', 650, 8, 'galón'),
  (4, 'Habichuelas', 'granos', 75, 12, 'libra'),
  (5, 'Café', 'bebidas', 240, 5, 'libra'),
  (6, 'Leche evaporada', 'lácteos', 90, 0, 'lata'),
  (7, 'Huevos', 'proteínas', 200, 30, 'cartón'),
  (8, 'Salami', 'proteínas', 180, 7, 'libra'),
  (9, 'Pan', 'panadería', 25, 40, 'unidad'),
  (10, 'Avena', 'granos', 56, 15, 'libra');
INSERT INTO ventas (id, cliente_id, fecha, total, metodo_pago) VALUES
  (1, 1, '2026-11-20', 1580, 'efectivo'),
  (2, 3, '2026-11-21', 6700, 'tarjeta'),
  (3, 1, '2026-11-22', 2800, 'efectivo'),
  (4, 2, '2026-11-23', 16500, 'efectivo'),
  (5, 1, '2026-11-24', 12035, 'transferencia');
INSERT INTO detalle_ventas (id, venta_id, producto_id, cantidad, precio_unitario, subtotal) VALUES
  (1, 1, 1, 20, 55, 1100),
  (2, 1, 5, 2, 240, 480),
  (3, 2, 3, 10, 650, 6500),
  (4, 2, 2, 5, 40, 200),
  (5, 3, 1, 40, 55, 2200),
  (6, 3, 7, 3, 200, 600),
  (7, 4, 3, 25, 650, 16250),
  (8, 4, 9, 10, 25, 250),
  (9, 5, 1, 35, 55, 1925),
  (10, 5, 3, 15, 650, 9750),
  (11, 5, 8, 2, 180, 360);
`,
    tables: [
      { name: `clientes`, columns: [{ name: `id`, type: `INTEGER`, pk: true }, { name: `nombre`, type: `TEXT` }, { name: `telefono`, type: `TEXT` }, { name: `barrio`, type: `TEXT` }, { name: `fecha_registro`, type: `TEXT` }], sampleRowsSql: `SELECT * FROM clientes;` },
      { name: `productos`, columns: [{ name: `id`, type: `INTEGER`, pk: true }, { name: `nombre`, type: `TEXT` }, { name: `categoria`, type: `TEXT` }, { name: `precio`, type: `NUMERIC(10,2)` }, { name: `stock`, type: `INTEGER` }, { name: `unidad`, type: `TEXT` }], sampleRowsSql: `SELECT * FROM productos;` },
      { name: `ventas`, columns: [{ name: `id`, type: `INTEGER`, pk: true }, { name: `cliente_id`, type: `INTEGER`, fk: `clientes.id` }, { name: `fecha`, type: `TEXT` }, { name: `total`, type: `NUMERIC(10,2)` }, { name: `metodo_pago`, type: `TEXT` }], sampleRowsSql: `SELECT * FROM ventas;` },
      { name: `detalle_ventas`, columns: [{ name: `id`, type: `INTEGER`, pk: true }, { name: `venta_id`, type: `INTEGER`, fk: `ventas.id` }, { name: `producto_id`, type: `INTEGER`, fk: `productos.id` }, { name: `cantidad`, type: `INTEGER` }, { name: `precio_unitario`, type: `NUMERIC(10,2)` }, { name: `subtotal`, type: `NUMERIC(10,2)` }], sampleRowsSql: `SELECT * FROM detalle_ventas;` },
    ],
    exercises: [
    {
      id: `m2-e1`,
      title: `La lista de precios para la pared`,
      prompt: `El dueño quiere imprimir la lista de precios para pegarla en la pared: solo el nombre y el precio de los 10 productos, sin el stock ni el id. Deberías ver 10 filas con 2 columnas.`,
      difficulty: `Fácil`,
      expectedSql: `SELECT nombre, precio FROM productos;`,
      hints: [`SELECT elige qué columnas se muestran y FROM dice la tabla.`, `Las columnas se separan con comas y salen en el orden en que las escribes.`, `La consulta es: SELECT nombre, precio FROM productos;`],
      solutionSql: `SELECT nombre, precio FROM productos;`,
      starterSql: `SELECT nombre, precio FROM productos;`,
    },
    {
      id: `m2-e2`,
      title: `Nombre, precio y stock del inventario`,
      prompt: `Ahora doña María quiere ver el inventario: nombre, precio y stock de cada producto. Reescribe la consulta anterior agregando la columna stock. Deberías ver 10 filas con 3 columnas.`,
      difficulty: `Fácil`,
      expectedSql: `SELECT nombre, precio, stock FROM productos;`,
      hints: [`Es la misma consulta de la lista de precios, con una columna más.`, `Agrega stock después de precio, separada por una coma.`, `La consulta es: SELECT nombre, precio, stock FROM productos;`],
      solutionSql: `SELECT nombre, precio, stock FROM productos;`,
      starterSql: `SELECT nombre, precio, ___ FROM productos; -- escribe la tercera columna`,
    },
    {
      id: `m2-e3`,
      title: `¿Qué productos están agotados?`,
      prompt: `El colmado quiere pedir al proveedor solo lo que está agotado. Muestra el nombre y el stock de los productos con stock igual a 0. Deberías ver 2 filas: Azúcar y Leche evaporada.`,
      difficulty: `Fácil`,
      expectedSql: `SELECT nombre, stock FROM productos WHERE stock = 0;`,
      hints: [`WHERE filtra las filas: solo pasan las que cumplen la condición.`, `La condición es stock = 0, y va después de FROM.`, `La consulta es: SELECT nombre, stock FROM productos WHERE stock = 0;`],
      solutionSql: `SELECT nombre, stock FROM productos WHERE stock = 0;`,
    },
    {
      id: `m2-e4`,
      title: `Productos de más de 100 pesos`,
      prompt: `Para revisar los productos caros, muestra el nombre y el precio de los productos con precio mayor que 100. Deberías ver 4 filas: Aceite, Café, Huevos y Salami.`,
      difficulty: `Medio`,
      expectedSql: `SELECT nombre, precio FROM productos WHERE precio > 100;`,
      hints: [`La condición compara la columna precio con el número 100.`, `Los números van sin comillas; los textos, entre comillas simples.`, `La consulta es: SELECT nombre, precio FROM productos WHERE precio > 100;`],
      solutionSql: `SELECT nombre, precio FROM productos WHERE precio > 100;`,
    },
    {
      id: `m2-e5`,
      title: `Los granos baratos`,
      prompt: `Para una oferta, el colmado busca los productos de la categoría granos con precio menor que 100. Combina las dos condiciones con AND. Deberías ver 4 filas: Arroz, Azúcar, Habichuelas y Avena.`,
      difficulty: `Medio`,
      expectedSql: `SELECT nombre, precio FROM productos WHERE categoria = 'granos' AND precio < 100;`,
      hints: [`AND exige que se cumplan las dos condiciones a la vez.`, `La categoría es texto (con comillas) y el precio es un número (sin comillas).`, `La consulta es: SELECT nombre, precio FROM productos WHERE categoria = 'granos' AND precio < 100;`],
      solutionSql: `SELECT nombre, precio FROM productos WHERE categoria = 'granos' AND precio < 100;`,
    },
    {
      id: `m2-e6`,
      title: `El top 3 de productos más caros`,
      prompt: `Doña María quiere ver los 3 productos más caros primero. Ordena los productos por precio de mayor a menor y quédate con los 3 primeros. El orden sí importa en este ejercicio.`,
      difficulty: `Difícil`,
      expectedSql: `SELECT nombre, precio FROM productos ORDER BY precio DESC LIMIT 3;`,
      hints: [`ORDER BY ordena el resultado y va al final de la consulta.`, `DESC ordena de mayor a menor; LIMIT 3 se queda con las 3 primeras filas.`, `La consulta es: SELECT nombre, precio FROM productos ORDER BY precio DESC LIMIT 3;`],
      solutionSql: `SELECT nombre, precio FROM productos ORDER BY precio DESC LIMIT 3;`,
      requireOrder: true,
    },
    ],
  },
  'smod-3': {
    moduleId: `smod-3`,
    caseTitle: `El colmado de doña María: el reporte del domingo`,
    seedSql: `CREATE TABLE clientes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nombre TEXT NOT NULL,
  telefono TEXT,
  barrio TEXT,
  fecha_registro TEXT DEFAULT CURRENT_DATE
);
CREATE TABLE productos (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nombre TEXT NOT NULL,
  categoria TEXT,
  precio NUMERIC(10,2) NOT NULL CHECK (precio > 0),
  stock INTEGER DEFAULT 0,
  unidad TEXT
);
CREATE TABLE ventas (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  cliente_id INTEGER REFERENCES clientes(id),
  fecha TEXT DEFAULT CURRENT_DATE,
  total NUMERIC(10,2),
  metodo_pago TEXT
);
CREATE TABLE detalle_ventas (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  venta_id INTEGER REFERENCES ventas(id),
  producto_id INTEGER REFERENCES productos(id),
  cantidad INTEGER CHECK (cantidad > 0),
  precio_unitario NUMERIC(10,2),
  subtotal NUMERIC(10,2)
);
INSERT INTO clientes (id, nombre, telefono, barrio, fecha_registro) VALUES
  (1, 'María Pérez', NULL, 'Los Mina', '2026-11-03'),
  (2, 'Juan Santos', NULL, 'Villa Mella', '2026-11-05'),
  (3, 'Ana Gómez', NULL, 'Santo Domingo Este', '2026-11-10'),
  (4, 'Carlos Ruiz', NULL, 'Los Alcarrizos', '2026-11-12');
INSERT INTO productos (id, nombre, categoria, precio, stock, unidad) VALUES
  (1, 'Arroz', 'granos', 55, 25, 'libra'),
  (2, 'Azúcar', 'granos', 40, 0, 'funda'),
  (3, 'Aceite', 'aceites', 650, 8, 'galón'),
  (4, 'Habichuelas', 'granos', 75, 12, 'libra'),
  (5, 'Café', 'bebidas', 240, 5, 'libra'),
  (6, 'Leche evaporada', 'lácteos', 90, 0, 'lata'),
  (7, 'Huevos', 'proteínas', 200, 30, 'cartón'),
  (8, 'Salami', 'proteínas', 180, 7, 'libra'),
  (9, 'Pan', 'panadería', 25, 40, 'unidad'),
  (10, 'Avena', 'granos', 56, 15, 'libra');
INSERT INTO ventas (id, cliente_id, fecha, total, metodo_pago) VALUES
  (1, 1, '2026-11-20', 1580, 'efectivo'),
  (2, 3, '2026-11-21', 6700, 'tarjeta'),
  (3, 1, '2026-11-22', 2800, 'efectivo'),
  (4, 2, '2026-11-23', 16500, 'efectivo'),
  (5, 1, '2026-11-24', 12035, 'transferencia');
INSERT INTO detalle_ventas (id, venta_id, producto_id, cantidad, precio_unitario, subtotal) VALUES
  (1, 1, 1, 20, 55, 1100),
  (2, 1, 5, 2, 240, 480),
  (3, 2, 3, 10, 650, 6500),
  (4, 2, 2, 5, 40, 200),
  (5, 3, 1, 40, 55, 2200),
  (6, 3, 7, 3, 200, 600),
  (7, 4, 3, 25, 650, 16250),
  (8, 4, 9, 10, 25, 250),
  (9, 5, 1, 35, 55, 1925),
  (10, 5, 3, 15, 650, 9750),
  (11, 5, 8, 2, 180, 360);
`,
    tables: [
      { name: `clientes`, columns: [{ name: `id`, type: `INTEGER`, pk: true }, { name: `nombre`, type: `TEXT` }, { name: `telefono`, type: `TEXT` }, { name: `barrio`, type: `TEXT` }, { name: `fecha_registro`, type: `TEXT` }], sampleRowsSql: `SELECT * FROM clientes;` },
      { name: `productos`, columns: [{ name: `id`, type: `INTEGER`, pk: true }, { name: `nombre`, type: `TEXT` }, { name: `categoria`, type: `TEXT` }, { name: `precio`, type: `NUMERIC(10,2)` }, { name: `stock`, type: `INTEGER` }, { name: `unidad`, type: `TEXT` }], sampleRowsSql: `SELECT * FROM productos;` },
      { name: `ventas`, columns: [{ name: `id`, type: `INTEGER`, pk: true }, { name: `cliente_id`, type: `INTEGER`, fk: `clientes.id` }, { name: `fecha`, type: `TEXT` }, { name: `total`, type: `NUMERIC(10,2)` }, { name: `metodo_pago`, type: `TEXT` }], sampleRowsSql: `SELECT * FROM ventas;` },
      { name: `detalle_ventas`, columns: [{ name: `id`, type: `INTEGER`, pk: true }, { name: `venta_id`, type: `INTEGER`, fk: `ventas.id` }, { name: `producto_id`, type: `INTEGER`, fk: `productos.id` }, { name: `cantidad`, type: `INTEGER` }, { name: `precio_unitario`, type: `NUMERIC(10,2)` }, { name: `subtotal`, type: `NUMERIC(10,2)` }], sampleRowsSql: `SELECT * FROM detalle_ventas;` },
    ],
    exercises: [
    {
      id: `m3-e1`,
      title: `Nombres en mayúsculas`,
      prompt: `Los nombres llegaron con mayúsculas mezcladas. Muestra los nombres de los 10 productos en mayúsculas con UPPER, sin cambiar lo guardado en la tabla.`,
      difficulty: `Fácil`,
      expectedSql: `SELECT UPPER(nombre) AS nombre_mayus FROM productos;`,
      hints: [`UPPER convierte un texto a mayúsculas dentro del SELECT.`, `Con AS le pones un nombre claro a la columna del resultado.`, `La consulta es: SELECT UPPER(nombre) AS nombre_mayus FROM productos;`],
      solutionSql: `SELECT UPPER(nombre) AS nombre_mayus FROM productos;`,
      starterSql: `SELECT UPPER(nombre) AS nombre_mayus FROM productos;`,
    },
    {
      id: `m3-e2`,
      title: `El precio con ITBIS`,
      prompt: `El colmado quiere la lista de precios con ITBIS (18%). Muestra el nombre y el precio con ITBIS redondeado a 2 decimales, con la columna llamada precio_itbis. Verifica con el azúcar: 40 por 1.18 da 47.20.`,
      difficulty: `Fácil`,
      expectedSql: `SELECT nombre, ROUND(precio * 1.18, 2) AS precio_itbis FROM productos;`,
      hints: [`ROUND redondea: ROUND(valor, 2) deja 2 decimales.`, `El precio con ITBIS es precio * 1.18.`, `La consulta es: SELECT nombre, ROUND(precio * 1.18, 2) AS precio_itbis FROM productos;`],
      solutionSql: `SELECT nombre, ROUND(precio * 1.18, 2) AS precio_itbis FROM productos;`,
      starterSql: `SELECT nombre, ROUND(precio * 1.18, ___) AS precio_itbis FROM productos; -- ¿cuántos decimales?`,
    },
    {
      id: `m3-e3`,
      title: `El resumen del negocio en una fila`,
      prompt: `Sin sumar a mano: en una sola consulta, cuenta cuántas ventas hay, suma el total vendido y calcula el promedio por venta. Deberías ver: 5 ventas, total 39,615 y promedio 7,923.`,
      difficulty: `Medio`,
      expectedSql: `SELECT COUNT(*) AS cantidad_ventas, SUM(total) AS total_vendido, AVG(total) AS promedio FROM ventas;`,
      hints: [`COUNT cuenta filas, SUM suma una columna y AVG calcula el promedio.`, `Sin GROUP BY, toda la tabla se resume en una sola fila.`, `La consulta es: SELECT COUNT(*) AS cantidad_ventas, SUM(total) AS total_vendido, AVG(total) AS promedio FROM ventas;`],
      solutionSql: `SELECT COUNT(*) AS cantidad_ventas, SUM(total) AS total_vendido, AVG(total) AS promedio FROM ventas;`,
    },
    {
      id: `m3-e4`,
      title: `Productos por categoría`,
      prompt: `¿Cuántos productos hay en cada categoría? Agrupa los productos por categoría y cuenta cuántos hay en cada grupo. Deberías ver 6 filas: granos 4, proteínas 2 y las demás con 1.`,
      difficulty: `Medio`,
      expectedSql: `SELECT categoria, COUNT(*) AS cantidad FROM productos GROUP BY categoria;`,
      hints: [`GROUP BY divide las filas en grupos según una columna.`, `Toda columna del SELECT que no sea agregado debe estar en el GROUP BY.`, `La consulta es: SELECT categoria, COUNT(*) AS cantidad FROM productos GROUP BY categoria;`],
      solutionSql: `SELECT categoria, COUNT(*) AS cantidad FROM productos GROUP BY categoria;`,
    },
    {
      id: `m3-e5`,
      title: `Solo las categorías con más de un producto`,
      prompt: `Ahora filtra los grupos: muestra solo las categorías que tienen más de un producto. Deberías ver 2 filas: granos (4) y proteínas (2). Recuerda: para filtrar grupos se usa HAVING, no WHERE.`,
      difficulty: `Medio`,
      expectedSql: `SELECT categoria, COUNT(*) AS cantidad FROM productos GROUP BY categoria HAVING COUNT(*) > 1;`,
      hints: [`WHERE filtra filas antes de agrupar; HAVING filtra grupos después de resumir.`, `La condición habla del grupo (COUNT(*) > 1), así que va en HAVING.`, `La consulta es: SELECT categoria, COUNT(*) AS cantidad FROM productos GROUP BY categoria HAVING COUNT(*) > 1;`],
      solutionSql: `SELECT categoria, COUNT(*) AS cantidad FROM productos GROUP BY categoria HAVING COUNT(*) > 1;`,
    },
    {
      id: `m3-e6`,
      title: `El reporte del domingo: ventas por producto`,
      prompt: `El reporte que doña María imprime cada domingo: por cada producto, cuánto se vendió (cantidad total), cuántas veces se vendió y cuánto dinero dejó. Quédate solo con los productos vendidos al menos 2 veces, ordena por dinero total de mayor a menor y muestra los 5 primeros. Deberías ver primero el Aceite (50 galones, 32,500 pesos) y luego el Arroz (95 libras, 5,225 pesos).`,
      difficulty: `Difícil`,
      expectedSql: `SELECT p.nombre, SUM(d.cantidad) AS cantidad_vendida, COUNT(*) AS veces_vendido, SUM(d.subtotal) AS total FROM detalle_ventas d JOIN productos p ON d.producto_id = p.id GROUP BY p.nombre HAVING COUNT(*) >= 2 ORDER BY total DESC LIMIT 5;`,
      hints: [`Une detalle_ventas con productos para traer el nombre del producto.`, `Agrupa por nombre, suma cantidad y subtotal, y filtra los grupos con HAVING COUNT(*) >= 2.`, `Ordena por total descendente y limita a 5: ORDER BY total DESC LIMIT 5.`],
      solutionSql: `SELECT p.nombre, SUM(d.cantidad) AS cantidad_vendida, COUNT(*) AS veces_vendido, SUM(d.subtotal) AS total FROM detalle_ventas d JOIN productos p ON d.producto_id = p.id GROUP BY p.nombre HAVING COUNT(*) >= 2 ORDER BY total DESC LIMIT 5;`,
      requireOrder: true,
    },
    ],
  },
  'smod-4': {
    moduleId: `smod-4`,
    caseTitle: `El colmado de doña María: ventas con nombres`,
    seedSql: `CREATE TABLE clientes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nombre TEXT NOT NULL,
  telefono TEXT,
  barrio TEXT,
  fecha_registro TEXT DEFAULT CURRENT_DATE
);
CREATE TABLE productos (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nombre TEXT NOT NULL,
  categoria TEXT,
  precio NUMERIC(10,2) NOT NULL CHECK (precio > 0),
  stock INTEGER DEFAULT 0,
  unidad TEXT
);
CREATE TABLE ventas (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  cliente_id INTEGER REFERENCES clientes(id),
  fecha TEXT DEFAULT CURRENT_DATE,
  total NUMERIC(10,2),
  metodo_pago TEXT
);
CREATE TABLE detalle_ventas (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  venta_id INTEGER REFERENCES ventas(id),
  producto_id INTEGER REFERENCES productos(id),
  cantidad INTEGER CHECK (cantidad > 0),
  precio_unitario NUMERIC(10,2),
  subtotal NUMERIC(10,2)
);
INSERT INTO clientes (id, nombre, telefono, barrio, fecha_registro) VALUES
  (1, 'María Pérez', NULL, 'Los Mina', '2026-11-03'),
  (2, 'Juan Santos', NULL, 'Villa Mella', '2026-11-05'),
  (3, 'Ana Gómez', NULL, 'Santo Domingo Este', '2026-11-10'),
  (4, 'Carlos Ruiz', NULL, 'Los Alcarrizos', '2026-11-12');
INSERT INTO productos (id, nombre, categoria, precio, stock, unidad) VALUES
  (1, 'Arroz', 'granos', 55, 25, 'libra'),
  (2, 'Azúcar', 'granos', 40, 0, 'funda'),
  (3, 'Aceite', 'aceites', 650, 8, 'galón'),
  (4, 'Habichuelas', 'granos', 75, 12, 'libra'),
  (5, 'Café', 'bebidas', 240, 5, 'libra'),
  (6, 'Leche evaporada', 'lácteos', 90, 0, 'lata'),
  (7, 'Huevos', 'proteínas', 200, 30, 'cartón'),
  (8, 'Salami', 'proteínas', 180, 7, 'libra'),
  (9, 'Pan', 'panadería', 25, 40, 'unidad'),
  (10, 'Avena', 'granos', 56, 15, 'libra');
INSERT INTO ventas (id, cliente_id, fecha, total, metodo_pago) VALUES
  (1, 1, '2026-11-20', 1580, 'efectivo'),
  (2, 3, '2026-11-21', 6700, 'tarjeta'),
  (3, 1, '2026-11-22', 2800, 'efectivo'),
  (4, 2, '2026-11-23', 16500, 'efectivo'),
  (5, 1, '2026-11-24', 12035, 'transferencia');
INSERT INTO detalle_ventas (id, venta_id, producto_id, cantidad, precio_unitario, subtotal) VALUES
  (1, 1, 1, 20, 55, 1100),
  (2, 1, 5, 2, 240, 480),
  (3, 2, 3, 10, 650, 6500),
  (4, 2, 2, 5, 40, 200),
  (5, 3, 1, 40, 55, 2200),
  (6, 3, 7, 3, 200, 600),
  (7, 4, 3, 25, 650, 16250),
  (8, 4, 9, 10, 25, 250),
  (9, 5, 1, 35, 55, 1925),
  (10, 5, 3, 15, 650, 9750),
  (11, 5, 8, 2, 180, 360);
`,
    tables: [
      { name: `clientes`, columns: [{ name: `id`, type: `INTEGER`, pk: true }, { name: `nombre`, type: `TEXT` }, { name: `telefono`, type: `TEXT` }, { name: `barrio`, type: `TEXT` }, { name: `fecha_registro`, type: `TEXT` }], sampleRowsSql: `SELECT * FROM clientes;` },
      { name: `productos`, columns: [{ name: `id`, type: `INTEGER`, pk: true }, { name: `nombre`, type: `TEXT` }, { name: `categoria`, type: `TEXT` }, { name: `precio`, type: `NUMERIC(10,2)` }, { name: `stock`, type: `INTEGER` }, { name: `unidad`, type: `TEXT` }], sampleRowsSql: `SELECT * FROM productos;` },
      { name: `ventas`, columns: [{ name: `id`, type: `INTEGER`, pk: true }, { name: `cliente_id`, type: `INTEGER`, fk: `clientes.id` }, { name: `fecha`, type: `TEXT` }, { name: `total`, type: `NUMERIC(10,2)` }, { name: `metodo_pago`, type: `TEXT` }], sampleRowsSql: `SELECT * FROM ventas;` },
      { name: `detalle_ventas`, columns: [{ name: `id`, type: `INTEGER`, pk: true }, { name: `venta_id`, type: `INTEGER`, fk: `ventas.id` }, { name: `producto_id`, type: `INTEGER`, fk: `productos.id` }, { name: `cantidad`, type: `INTEGER` }, { name: `precio_unitario`, type: `NUMERIC(10,2)` }, { name: `subtotal`, type: `NUMERIC(10,2)` }], sampleRowsSql: `SELECT * FROM detalle_ventas;` },
    ],
    exercises: [
    {
      id: `m4-e1`,
      title: `Ventas con el nombre del cliente`,
      prompt: `Las ventas solo guardan el número del cliente. Muestra las 5 ventas con el nombre del cliente al lado, usando INNER JOIN. Deberías ver 5 filas, una por venta.`,
      difficulty: `Fácil`,
      expectedSql: `SELECT v.id, c.nombre, v.total FROM ventas v INNER JOIN clientes c ON v.cliente_id = c.id;`,
      hints: [`JOIN combina dos tablas cuando tienen algo en común, con la condición ON.`, `La condición une la foránea con la primaria: v.cliente_id = c.id.`, `La consulta es: SELECT v.id, c.nombre, v.total FROM ventas v INNER JOIN clientes c ON v.cliente_id = c.id;`],
      solutionSql: `SELECT v.id, c.nombre, v.total FROM ventas v INNER JOIN clientes c ON v.cliente_id = c.id;`,
      starterSql: `SELECT v.id, c.nombre, v.total FROM ventas v INNER JOIN clientes c ON v.cliente_id = c.id;`,
    },
    {
      id: `m4-e2`,
      title: `Cada detalle con el nombre de su producto`,
      prompt: `La tabla detalle_ventas solo guarda el número del producto. Muestra cada detalle de venta con el nombre del producto, la cantidad y el subtotal. Deberías ver 11 filas.`,
      difficulty: `Fácil`,
      expectedSql: `SELECT d.venta_id, p.nombre, d.cantidad, d.subtotal FROM detalle_ventas d INNER JOIN productos p ON d.producto_id = p.id;`,
      hints: [`Une detalle_ventas con productos por la foránea producto_id.`, `Usa alias cortos (d y p) para no repetir los nombres largos.`, `La consulta es: SELECT d.venta_id, p.nombre, d.cantidad, d.subtotal FROM detalle_ventas d INNER JOIN productos p ON d.producto_id = p.id;`],
      solutionSql: `SELECT d.venta_id, p.nombre, d.cantidad, d.subtotal FROM detalle_ventas d INNER JOIN productos p ON d.producto_id = p.id;`,
      starterSql: `SELECT d.venta_id, p.nombre, d.cantidad, d.subtotal FROM detalle_ventas d INNER JOIN productos p ON d.producto_id = ___; -- ¿con qué columna de productos se une?`,
    },
    {
      id: `m4-e3`,
      title: `Todos los clientes con sus ventas`,
      prompt: `Doña María quiere llamar a los clientes que no han comprado. Muestra TODOS los clientes con el total de sus ventas, incluso el que nunca compró: ese saldrá con NULL. Deberías ver 6 filas y a Carlos Ruiz con NULL.`,
      difficulty: `Medio`,
      expectedSql: `SELECT c.nombre, v.total FROM clientes c LEFT JOIN ventas v ON v.cliente_id = c.id;`,
      hints: [`LEFT JOIN trae todas las filas de la izquierda, tengan o no pareja.`, `La izquierda es la tabla que escribes antes de LEFT JOIN: clientes.`, `La consulta es: SELECT c.nombre, v.total FROM clientes c LEFT JOIN ventas v ON v.cliente_id = c.id;`],
      solutionSql: `SELECT c.nombre, v.total FROM clientes c LEFT JOIN ventas v ON v.cliente_id = c.id;`,
    },
    {
      id: `m4-e4`,
      title: `Todo de ambos lados: el FULL JOIN`,
      prompt: `Compara el inventario con las ventas: muestra todos los productos con la cantidad vendida, incluidos los que NUNCA se vendieron (esos salen con NULL). En este playground el FULL JOIN se escribe con su forma portable: un LEFT JOIN unido con UNION ALL a los detalles sin producto. Deberías ver 14 filas y 3 productos con NULL: Habichuelas, Leche evaporada y Avena.`,
      difficulty: `Medio`,
      expectedSql: `SELECT p.nombre, d.cantidad FROM productos p LEFT JOIN detalle_ventas d ON d.producto_id = p.id UNION ALL SELECT p.nombre, d.cantidad FROM detalle_ventas d LEFT JOIN productos p ON d.producto_id = p.id WHERE p.id IS NULL;`,
      hints: [`La primera parte trae todos los productos con su detalle (o NULL si no se vendió).`, `La segunda parte agregaría los detalles sin producto; aquí no hay ninguno, pero la forma es completa.`, `En PostgreSQL esto se escribe con FULL JOIN; en SQLite se usa esta forma con UNION ALL.`],
      solutionSql: `SELECT p.nombre, d.cantidad FROM productos p LEFT JOIN detalle_ventas d ON d.producto_id = p.id UNION ALL SELECT p.nombre, d.cantidad FROM detalle_ventas d LEFT JOIN productos p ON d.producto_id = p.id WHERE p.id IS NULL;`,
    },
    {
      id: `m4-e5`,
      title: `Granos y lácteos en una sola lista`,
      prompt: `Para una oferta, el colmado quiere los productos de granos y los de lácteos en una sola lista, sin repetir. Apila los dos resultados con UNION. Deberías ver 5 filas: Arroz, Azúcar, Habichuelas, Avena y Leche evaporada.`,
      difficulty: `Medio`,
      expectedSql: `SELECT nombre FROM productos WHERE categoria = 'granos' UNION SELECT nombre FROM productos WHERE categoria = 'lácteos';`,
      hints: [`UNION apila dos resultados y quita las filas duplicadas.`, `Las dos consultas deben devolver el mismo número de columnas.`, `La consulta es: SELECT nombre FROM productos WHERE categoria = 'granos' UNION SELECT nombre FROM productos WHERE categoria = 'lácteos';`],
      solutionSql: `SELECT nombre FROM productos WHERE categoria = 'granos' UNION SELECT nombre FROM productos WHERE categoria = 'lácteos';`,
    },
    {
      id: `m4-e6`,
      title: `El reporte completo de cuatro tablas`,
      prompt: `El reporte que lo junta todo: cada producto vendido con la fecha de la venta, el nombre del cliente, el nombre del producto, la cantidad y el subtotal. Une las 4 tablas con 3 JOIN. Deberías ver 11 filas, una por cada detalle de venta.`,
      difficulty: `Difícil`,
      expectedSql: `SELECT v.fecha, c.nombre AS cliente, p.nombre AS producto, d.cantidad, d.subtotal FROM ventas v JOIN clientes c ON v.cliente_id = c.id JOIN detalle_ventas d ON d.venta_id = v.id JOIN productos p ON d.producto_id = p.id;`,
      hints: [`Cada JOIN agrega una tabla con su propia condición ON.`, `Sigue las relaciones: ventas → clientes, ventas → detalle_ventas, detalle_ventas → productos.`, `La consulta encadena: JOIN clientes, JOIN detalle_ventas y JOIN productos, cada uno con su ON.`],
      solutionSql: `SELECT v.fecha, c.nombre AS cliente, p.nombre AS producto, d.cantidad, d.subtotal FROM ventas v JOIN clientes c ON v.cliente_id = c.id JOIN detalle_ventas d ON d.venta_id = v.id JOIN productos p ON d.producto_id = p.id;`,
    },
    ],
  },
  'smod-5': {
    moduleId: `smod-5`,
    caseTitle: `El colmado de doña María: los mejores clientes`,
    seedSql: `CREATE TABLE clientes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nombre TEXT NOT NULL,
  telefono TEXT,
  barrio TEXT,
  fecha_registro TEXT DEFAULT CURRENT_DATE
);
CREATE TABLE productos (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nombre TEXT NOT NULL,
  categoria TEXT,
  precio NUMERIC(10,2) NOT NULL CHECK (precio > 0),
  stock INTEGER DEFAULT 0,
  unidad TEXT
);
CREATE TABLE ventas (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  cliente_id INTEGER REFERENCES clientes(id),
  fecha TEXT DEFAULT CURRENT_DATE,
  total NUMERIC(10,2),
  metodo_pago TEXT
);
CREATE TABLE detalle_ventas (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  venta_id INTEGER REFERENCES ventas(id),
  producto_id INTEGER REFERENCES productos(id),
  cantidad INTEGER CHECK (cantidad > 0),
  precio_unitario NUMERIC(10,2),
  subtotal NUMERIC(10,2)
);
INSERT INTO clientes (id, nombre, telefono, barrio, fecha_registro) VALUES
  (1, 'María Pérez', NULL, 'Los Mina', '2026-11-03'),
  (2, 'Juan Santos', NULL, 'Villa Mella', '2026-11-05'),
  (3, 'Ana Gómez', NULL, 'Santo Domingo Este', '2026-11-10'),
  (4, 'Carlos Ruiz', NULL, 'Los Alcarrizos', '2026-11-12');
INSERT INTO productos (id, nombre, categoria, precio, stock, unidad) VALUES
  (1, 'Arroz', 'granos', 55, 25, 'libra'),
  (2, 'Azúcar', 'granos', 40, 0, 'funda'),
  (3, 'Aceite', 'aceites', 650, 8, 'galón'),
  (4, 'Habichuelas', 'granos', 75, 12, 'libra'),
  (5, 'Café', 'bebidas', 240, 5, 'libra'),
  (6, 'Leche evaporada', 'lácteos', 90, 0, 'lata'),
  (7, 'Huevos', 'proteínas', 200, 30, 'cartón'),
  (8, 'Salami', 'proteínas', 180, 7, 'libra'),
  (9, 'Pan', 'panadería', 25, 40, 'unidad'),
  (10, 'Avena', 'granos', 56, 15, 'libra');
INSERT INTO ventas (id, cliente_id, fecha, total, metodo_pago) VALUES
  (1, 1, '2026-11-20', 1580, 'efectivo'),
  (2, 3, '2026-11-21', 6700, 'tarjeta'),
  (3, 1, '2026-11-22', 2800, 'efectivo'),
  (4, 2, '2026-11-23', 16500, 'efectivo'),
  (5, 1, '2026-11-24', 12035, 'transferencia');
INSERT INTO detalle_ventas (id, venta_id, producto_id, cantidad, precio_unitario, subtotal) VALUES
  (1, 1, 1, 20, 55, 1100),
  (2, 1, 5, 2, 240, 480),
  (3, 2, 3, 10, 650, 6500),
  (4, 2, 2, 5, 40, 200),
  (5, 3, 1, 40, 55, 2200),
  (6, 3, 7, 3, 200, 600),
  (7, 4, 3, 25, 650, 16250),
  (8, 4, 9, 10, 25, 250),
  (9, 5, 1, 35, 55, 1925),
  (10, 5, 3, 15, 650, 9750),
  (11, 5, 8, 2, 180, 360);
`,
    tables: [
      { name: `clientes`, columns: [{ name: `id`, type: `INTEGER`, pk: true }, { name: `nombre`, type: `TEXT` }, { name: `telefono`, type: `TEXT` }, { name: `barrio`, type: `TEXT` }, { name: `fecha_registro`, type: `TEXT` }], sampleRowsSql: `SELECT * FROM clientes;` },
      { name: `productos`, columns: [{ name: `id`, type: `INTEGER`, pk: true }, { name: `nombre`, type: `TEXT` }, { name: `categoria`, type: `TEXT` }, { name: `precio`, type: `NUMERIC(10,2)` }, { name: `stock`, type: `INTEGER` }, { name: `unidad`, type: `TEXT` }], sampleRowsSql: `SELECT * FROM productos;` },
      { name: `ventas`, columns: [{ name: `id`, type: `INTEGER`, pk: true }, { name: `cliente_id`, type: `INTEGER`, fk: `clientes.id` }, { name: `fecha`, type: `TEXT` }, { name: `total`, type: `NUMERIC(10,2)` }, { name: `metodo_pago`, type: `TEXT` }], sampleRowsSql: `SELECT * FROM ventas;` },
      { name: `detalle_ventas`, columns: [{ name: `id`, type: `INTEGER`, pk: true }, { name: `venta_id`, type: `INTEGER`, fk: `ventas.id` }, { name: `producto_id`, type: `INTEGER`, fk: `productos.id` }, { name: `cantidad`, type: `INTEGER` }, { name: `precio_unitario`, type: `NUMERIC(10,2)` }, { name: `subtotal`, type: `NUMERIC(10,2)` }], sampleRowsSql: `SELECT * FROM detalle_ventas;` },
    ],
    exercises: [
    {
      id: `m5-e1`,
      title: `Productos más caros que el promedio`,
      prompt: `¿Qué productos cuestan más que el precio promedio del colmado? Primero calcula el promedio con una subconsulta y luego compara cada producto con ese número. Deberías ver 4 filas: Aceite, Café, Huevos y Salami.`,
      difficulty: `Fácil`,
      expectedSql: `SELECT nombre, precio FROM productos WHERE precio > (SELECT AVG(precio) FROM productos);`,
      hints: [`La subconsulta va entre paréntesis dentro del WHERE.`, `Se lee de adentro hacia afuera: primero se calcula el promedio.`, `La consulta es: SELECT nombre, precio FROM productos WHERE precio > (SELECT AVG(precio) FROM productos);`],
      solutionSql: `SELECT nombre, precio FROM productos WHERE precio > (SELECT AVG(precio) FROM productos);`,
      starterSql: `SELECT nombre, precio FROM productos WHERE precio > (SELECT AVG(precio) FROM productos);`,
    },
    {
      id: `m5-e2`,
      title: `Cada cliente con su número de compras`,
      prompt: `Muestra cada cliente con una columna calculada que diga cuántas veces compró, usando una subconsulta en el SELECT. Deberías ver: María 3, Juan 1, Ana 1 y Carlos 0.`,
      difficulty: `Fácil`,
      expectedSql: `SELECT nombre, (SELECT COUNT(*) FROM ventas v WHERE v.cliente_id = c.id) AS compras FROM clientes c;`,
      hints: [`La subconsulta del SELECT calcula un valor por cada fila de afuera.`, `Relaciónala con la fila de afuera: v.cliente_id = c.id.`, `La consulta es: SELECT nombre, (SELECT COUNT(*) FROM ventas v WHERE v.cliente_id = c.id) AS compras FROM clientes c;`],
      solutionSql: `SELECT nombre, (SELECT COUNT(*) FROM ventas v WHERE v.cliente_id = c.id) AS compras FROM clientes c;`,
      starterSql: `SELECT nombre, (SELECT COUNT(*) FROM ventas v WHERE v.cliente_id = ___) AS compras FROM clientes c; -- ¿qué columna de clientes identifica cada fila?`,
    },
    {
      id: `m5-e3`,
      title: `Granos o lácteos con IN`,
      prompt: `Para una oferta, muestra los productos de granos o de lácteos usando IN con una lista. Deberías ver 5 filas: Arroz, Azúcar, Habichuelas, Avena y Leche evaporada.`,
      difficulty: `Medio`,
      expectedSql: `SELECT nombre FROM productos WHERE categoria IN ('granos', 'lácteos');`,
      hints: [`IN compara una columna con una lista de valores.`, `Es más corto que escribir dos condiciones con OR.`, `La consulta es: SELECT nombre FROM productos WHERE categoria IN ('granos', 'lácteos');`],
      solutionSql: `SELECT nombre FROM productos WHERE categoria IN ('granos', 'lácteos');`,
    },
    {
      id: `m5-e4`,
      title: `Los más caros de su categoría`,
      prompt: `Cada producto contra el promedio de SU categoría, no del negocio entero. Muestra los productos con precio mayor que el promedio de su propia categoría, con una subconsulta correlacionada. Deberías ver 2 filas: Habichuelas (75, sobre el promedio de granos de 56.50) y Huevos (200, sobre el promedio de proteínas de 190).`,
      difficulty: `Medio`,
      expectedSql: `SELECT nombre, precio FROM productos p WHERE precio > (SELECT AVG(precio) FROM productos WHERE categoria = p.categoria);`,
      hints: [`La subconsulta usa p.categoria, una columna de la consulta de afuera: por eso es correlacionada.`, `Se ejecuta una vez por cada fila, comparando cada producto con su propio grupo.`, `La consulta es: SELECT nombre, precio FROM productos p WHERE precio > (SELECT AVG(precio) FROM productos WHERE categoria = p.categoria);`],
      solutionSql: `SELECT nombre, precio FROM productos p WHERE precio > (SELECT AVG(precio) FROM productos WHERE categoria = p.categoria);`,
    },
    {
      id: `m5-e5`,
      title: `Totales por cliente con un CTE`,
      prompt: `Dale nombre al primer paso con WITH: crea un CTE llamado ventas_totales con el total comprado por cada cliente, y úsalo para listar a los clientes con su total. Deberías ver: María 16,415, Juan 16,500 y Ana 6,700.`,
      difficulty: `Medio`,
      expectedSql: `WITH ventas_totales AS (SELECT cliente_id, SUM(total) AS total FROM ventas GROUP BY cliente_id) SELECT c.nombre, v.total FROM clientes c JOIN ventas_totales v ON v.cliente_id = c.id;`,
      hints: [`El CTE se escribe con WITH al principio y se usa después como si fuera una tabla.`, `Primero suma por cliente dentro del CTE; luego une con clientes para traer el nombre.`, `La consulta es: WITH ventas_totales AS (SELECT cliente_id, SUM(total) AS total FROM ventas GROUP BY cliente_id) SELECT c.nombre, v.total FROM clientes c JOIN ventas_totales v ON v.cliente_id = c.id;`],
      solutionSql: `WITH ventas_totales AS (SELECT cliente_id, SUM(total) AS total FROM ventas GROUP BY cliente_id) SELECT c.nombre, v.total FROM clientes c JOIN ventas_totales v ON v.cliente_id = c.id;`,
    },
    {
      id: `m5-e6`,
      title: `Los mejores clientes: ranking sobre el promedio`,
      prompt: `El reto del módulo: con CTEs encadenados, calcula el total comprado por cliente, luego el promedio de esos totales, y quédate solo con los clientes sobre el promedio, ordenados de mayor a menor, con su número de compras. Deberías ver primero a Juan (16,500, 1 compra) y luego a María (16,415, 3 compras).`,
      difficulty: `Difícil`,
      expectedSql: `WITH totales AS (SELECT c.nombre, SUM(v.total) AS total, (SELECT COUNT(*) FROM ventas v2 WHERE v2.cliente_id = c.id) AS compras FROM clientes c LEFT JOIN ventas v ON v.cliente_id = c.id GROUP BY c.nombre), promedio AS (SELECT AVG(total) AS prom FROM totales) SELECT t.nombre, t.total, t.compras FROM totales t, promedio p WHERE t.total > p.prom ORDER BY t.total DESC;`,
      hints: [`El primer CTE suma por cliente (con LEFT JOIN para incluir a Carlos con 0); el segundo calcula el promedio de esos totales (9,903.75).`, `Filtra con WHERE total > prom y ordena por total descendente.`, `La columna de compras sale de una subconsulta en el SELECT.`],
      solutionSql: `WITH totales AS (SELECT c.nombre, SUM(v.total) AS total, (SELECT COUNT(*) FROM ventas v2 WHERE v2.cliente_id = c.id) AS compras FROM clientes c LEFT JOIN ventas v ON v.cliente_id = c.id GROUP BY c.nombre), promedio AS (SELECT AVG(total) AS prom FROM totales) SELECT t.nombre, t.total, t.compras FROM totales t, promedio p WHERE t.total > p.prom ORDER BY t.total DESC;`,
      requireOrder: true,
    },
    ],
  },
  'smod-6': {
    moduleId: `smod-6`,
    caseTitle: `El colmado de doña María: registrar la venta completa`,
    seedSql: `CREATE TABLE clientes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nombre TEXT NOT NULL,
  telefono TEXT,
  barrio TEXT,
  fecha_registro TEXT DEFAULT CURRENT_DATE
);
CREATE TABLE productos (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nombre TEXT NOT NULL,
  categoria TEXT,
  precio NUMERIC(10,2) NOT NULL CHECK (precio > 0),
  stock INTEGER DEFAULT 0,
  unidad TEXT
);
CREATE TABLE ventas (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  cliente_id INTEGER REFERENCES clientes(id),
  fecha TEXT DEFAULT CURRENT_DATE,
  total NUMERIC(10,2),
  metodo_pago TEXT
);
CREATE TABLE detalle_ventas (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  venta_id INTEGER REFERENCES ventas(id),
  producto_id INTEGER REFERENCES productos(id),
  cantidad INTEGER CHECK (cantidad > 0),
  precio_unitario NUMERIC(10,2),
  subtotal NUMERIC(10,2)
);
INSERT INTO clientes (id, nombre, telefono, barrio, fecha_registro) VALUES
  (1, 'María Pérez', NULL, 'Los Mina', '2026-11-03'),
  (2, 'Juan Santos', NULL, 'Villa Mella', '2026-11-05'),
  (3, 'Ana Gómez', NULL, 'Santo Domingo Este', '2026-11-10'),
  (4, 'Carlos Ruiz', NULL, 'Los Alcarrizos', '2026-11-12');
INSERT INTO productos (id, nombre, categoria, precio, stock, unidad) VALUES
  (1, 'Arroz', 'granos', 55, 25, 'libra'),
  (2, 'Azúcar', 'granos', 40, 0, 'funda'),
  (3, 'Aceite', 'aceites', 650, 8, 'galón'),
  (4, 'Habichuelas', 'granos', 75, 12, 'libra'),
  (5, 'Café', 'bebidas', 240, 5, 'libra'),
  (6, 'Leche evaporada', 'lácteos', 90, 0, 'lata'),
  (7, 'Huevos', 'proteínas', 200, 30, 'cartón'),
  (8, 'Salami', 'proteínas', 180, 7, 'libra'),
  (9, 'Pan', 'panadería', 25, 40, 'unidad'),
  (10, 'Avena', 'granos', 56, 15, 'libra');
INSERT INTO ventas (id, cliente_id, fecha, total, metodo_pago) VALUES
  (1, 1, '2026-11-20', 1580, 'efectivo'),
  (2, 3, '2026-11-21', 6700, 'tarjeta'),
  (3, 1, '2026-11-22', 2800, 'efectivo'),
  (4, 2, '2026-11-23', 16500, 'efectivo'),
  (5, 1, '2026-11-24', 12035, 'transferencia');
INSERT INTO detalle_ventas (id, venta_id, producto_id, cantidad, precio_unitario, subtotal) VALUES
  (1, 1, 1, 20, 55, 1100),
  (2, 1, 5, 2, 240, 480),
  (3, 2, 3, 10, 650, 6500),
  (4, 2, 2, 5, 40, 200),
  (5, 3, 1, 40, 55, 2200),
  (6, 3, 7, 3, 200, 600),
  (7, 4, 3, 25, 650, 16250),
  (8, 4, 9, 10, 25, 250),
  (9, 5, 1, 35, 55, 1925),
  (10, 5, 3, 15, 650, 9750),
  (11, 5, 8, 2, 180, 360);
CREATE TABLE proveedores (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nombre TEXT NOT NULL,
  telefono TEXT UNIQUE,
  producto_principal TEXT
);
INSERT INTO proveedores (id, nombre, telefono, producto_principal) VALUES
  (1, 'Distribuidora La Fe', '809-555-0201', 'Arroz');
`,
    tables: [
      { name: `clientes`, columns: [{ name: `id`, type: `INTEGER`, pk: true }, { name: `nombre`, type: `TEXT` }, { name: `telefono`, type: `TEXT` }, { name: `barrio`, type: `TEXT` }, { name: `fecha_registro`, type: `TEXT` }], sampleRowsSql: `SELECT * FROM clientes;` },
      { name: `productos`, columns: [{ name: `id`, type: `INTEGER`, pk: true }, { name: `nombre`, type: `TEXT` }, { name: `categoria`, type: `TEXT` }, { name: `precio`, type: `NUMERIC(10,2)` }, { name: `stock`, type: `INTEGER` }, { name: `unidad`, type: `TEXT` }], sampleRowsSql: `SELECT * FROM productos;` },
      { name: `ventas`, columns: [{ name: `id`, type: `INTEGER`, pk: true }, { name: `cliente_id`, type: `INTEGER`, fk: `clientes.id` }, { name: `fecha`, type: `TEXT` }, { name: `total`, type: `NUMERIC(10,2)` }, { name: `metodo_pago`, type: `TEXT` }], sampleRowsSql: `SELECT * FROM ventas;` },
      { name: `detalle_ventas`, columns: [{ name: `id`, type: `INTEGER`, pk: true }, { name: `venta_id`, type: `INTEGER`, fk: `ventas.id` }, { name: `producto_id`, type: `INTEGER`, fk: `productos.id` }, { name: `cantidad`, type: `INTEGER` }, { name: `precio_unitario`, type: `NUMERIC(10,2)` }, { name: `subtotal`, type: `NUMERIC(10,2)` }], sampleRowsSql: `SELECT * FROM detalle_ventas;` },
      { name: `proveedores`, columns: [{ name: `id`, type: `INTEGER`, pk: true }, { name: `nombre`, type: `TEXT` }, { name: `telefono`, type: `TEXT` }, { name: `producto_principal`, type: `TEXT` }], sampleRowsSql: `SELECT * FROM proveedores;` },
    ],
    exercises: [
    {
      id: `m6-e1`,
      title: `Llegó la mantequilla: insértala`,
      prompt: `Llegó mercancía nueva: inserta el producto Mantequilla, categoría lácteos, precio 120, stock 20, unidad libra. El id se genera solo: no lo escribas. Después verifica con SELECT que quedó guardada.`,
      difficulty: `Fácil`,
      expectedSql: `INSERT INTO productos (nombre, categoria, precio, stock, unidad) VALUES ('Mantequilla', 'lácteos', 120, 20, 'libra');`,
      hints: [`INSERT agrega una fila: nombra las columnas y luego los valores en el mismo orden.`, `Los textos van entre comillas simples y los números sin comillas.`, `La consulta es: INSERT INTO productos (nombre, categoria, precio, stock, unidad) VALUES ('Mantequilla', 'lácteos', 120, 20, 'libra');`],
      solutionSql: `INSERT INTO productos (nombre, categoria, precio, stock, unidad) VALUES ('Mantequilla', 'lácteos', 120, 20, 'libra');`,
      starterSql: `INSERT INTO productos (nombre, categoria, precio, stock, unidad) VALUES ('Mantequilla', 'lácteos', 120, 20, 'libra');`,
      writable: true,
    },
    {
      id: `m6-e2`,
      title: `Llegó Luis Peña, cliente nuevo`,
      prompt: `Un cliente nuevo se registra: inserta a Luis Peña, teléfono 809-555-0100, barrio Los Mina. La fecha de registro se pone sola. Después verifica con SELECT que quedó guardado.`,
      difficulty: `Fácil`,
      expectedSql: `INSERT INTO clientes (nombre, telefono, barrio) VALUES ('Luis Peña', '809-555-0100', 'Los Mina');`,
      hints: [`El id y la fecha de registro se generan solos: no los escribas en el INSERT.`, `El teléfono es texto: va entre comillas simples.`, `La consulta es: INSERT INTO clientes (nombre, telefono, barrio) VALUES ('Luis Peña', '809-555-0100', 'Los Mina');`],
      solutionSql: `INSERT INTO clientes (nombre, telefono, barrio) VALUES ('Luis Peña', '809-555-0100', 'Los Mina');`,
      starterSql: `INSERT INTO clientes (nombre, telefono, barrio) VALUES ('Luis Peña', ___, 'Los Mina'); -- escribe el teléfono entre comillas`,
      writable: true,
    },
    {
      id: `m6-e3`,
      title: `Copia los productos baratos a la tabla ofertas`,
      prompt: `El colmado quiere una tabla ofertas con los productos baratos. Primero crea la tabla ofertas (id automático, nombre y precio) y luego cópiale en una sola orden los productos con precio menor que 60. Deberías copiar 4 productos: Arroz, Azúcar, Pan y Avena.`,
      difficulty: `Medio`,
      expectedSql: `CREATE TABLE ofertas (id INTEGER PRIMARY KEY AUTOINCREMENT, nombre TEXT, precio NUMERIC(10,2)); INSERT INTO ofertas (nombre, precio) SELECT nombre, precio FROM productos WHERE precio < 60;`,
      hints: [`CREATE TABLE define la estructura; INSERT con SELECT copia el resultado de una consulta.`, `Las columnas de destino y las del SELECT deben coincidir en número y tipo.`, `Primero crea la tabla y luego inserta con: INSERT INTO ofertas (nombre, precio) SELECT nombre, precio FROM productos WHERE precio < 60;`],
      solutionSql: `CREATE TABLE ofertas (id INTEGER PRIMARY KEY AUTOINCREMENT, nombre TEXT, precio NUMERIC(10,2)); INSERT INTO ofertas (nombre, precio) SELECT nombre, precio FROM productos WHERE precio < 60;`,
      writable: true,
    },
    {
      id: `m6-e4`,
      title: `El café subió a 260`,
      prompt: `El café subió de precio: corrígelo a 260 con UPDATE, solo en la fila del Café. Antes de ejecutar, verifica la condición con un SELECT para no cambiar toda la tabla. Después comprueba que el precio quedó en 260.`,
      difficulty: `Medio`,
      expectedSql: `UPDATE productos SET precio = 260 WHERE nombre = 'Café';`,
      hints: [`UPDATE cambia filas que ya existen: SET dice qué cambia y WHERE en qué filas.`, `Sin WHERE, UPDATE cambiaría TODA la tabla: nunca lo ejecutes sin condición.`, `La consulta es: UPDATE productos SET precio = 260 WHERE nombre = 'Café';`],
      solutionSql: `UPDATE productos SET precio = 260 WHERE nombre = 'Café';`,
      writable: true,
    },
    {
      id: `m6-e5`,
      title: `Borra la Avena descontinuada`,
      prompt: `La Avena se descontinuó: primero verifica con SELECT que existe y luego bórrala por su nombre con DELETE. Después comprueba que la tabla quedó con 9 productos.`,
      difficulty: `Medio`,
      expectedSql: `DELETE FROM productos WHERE nombre = 'Avena';`,
      hints: [`DELETE borra filas con WHERE; sin WHERE borraría TODA la tabla.`, `Verifica antes con SELECT qué filas se irán.`, `La consulta es: DELETE FROM productos WHERE nombre = 'Avena';`],
      solutionSql: `DELETE FROM productos WHERE nombre = 'Avena';`,
      writable: true,
    },
    {
      id: `m6-e6`,
      title: `La venta completa de Juan Santos`,
      prompt: `El reto del módulo: registra la venta completa de Juan Santos en una transacción. Juan compra 3 libras de arroz, 2 fundas de azúcar y 1 galón de aceite, en efectivo. OJO con la trampa del curso: el total NO es 985. Suma los subtotales (165 + 80 + 650) y verás que el total correcto es 895. Abre con BEGIN, inserta la venta (cliente 2, fecha 2026-11-29, total 895, efectivo), inserta los 3 detalles, baja el stock de los 3 productos y cierra con COMMIT.`,
      difficulty: `Difícil`,
      expectedSql: `BEGIN; INSERT INTO ventas (cliente_id, fecha, total, metodo_pago) VALUES (2, '2026-11-29', 895, 'efectivo'); INSERT INTO detalle_ventas (venta_id, producto_id, cantidad, precio_unitario, subtotal) VALUES (6, 1, 3, 55, 165), (6, 2, 2, 40, 80), (6, 3, 1, 650, 650); UPDATE productos SET stock = stock - 3 WHERE id = 1; UPDATE productos SET stock = stock - 2 WHERE id = 2; UPDATE productos SET stock = stock - 1 WHERE id = 3; COMMIT;`,
      hints: [`Una transacción es todo o nada: BEGIN, los cambios y COMMIT al final.`, `El venta_id de la venta nueva es 6, porque la base ya tiene 5 ventas.`, `Verifica la suma antes del COMMIT: 165 + 80 + 650 = 895, no 985. Si algo no cuadra, usa ROLLBACK.`],
      solutionSql: `BEGIN; INSERT INTO ventas (cliente_id, fecha, total, metodo_pago) VALUES (2, '2026-11-29', 895, 'efectivo'); INSERT INTO detalle_ventas (venta_id, producto_id, cantidad, precio_unitario, subtotal) VALUES (6, 1, 3, 55, 165), (6, 2, 2, 40, 80), (6, 3, 1, 650, 650); UPDATE productos SET stock = stock - 3 WHERE id = 1; UPDATE productos SET stock = stock - 2 WHERE id = 2; UPDATE productos SET stock = stock - 1 WHERE id = 3; COMMIT;`,
      writable: true,
    },
    ],
  },
  'smod-7': {
    moduleId: `smod-7`,
    caseTitle: `El colmado de doña María: diseña la tabla de proveedores`,
    seedSql: `CREATE TABLE clientes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nombre TEXT NOT NULL,
  telefono TEXT,
  barrio TEXT,
  fecha_registro TEXT DEFAULT CURRENT_DATE
);
CREATE TABLE productos (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nombre TEXT NOT NULL,
  categoria TEXT,
  precio NUMERIC(10,2) NOT NULL CHECK (precio > 0),
  stock INTEGER DEFAULT 0,
  unidad TEXT
);
CREATE TABLE ventas (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  cliente_id INTEGER REFERENCES clientes(id),
  fecha TEXT DEFAULT CURRENT_DATE,
  total NUMERIC(10,2),
  metodo_pago TEXT
);
CREATE TABLE detalle_ventas (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  venta_id INTEGER REFERENCES ventas(id),
  producto_id INTEGER REFERENCES productos(id),
  cantidad INTEGER CHECK (cantidad > 0),
  precio_unitario NUMERIC(10,2),
  subtotal NUMERIC(10,2)
);
INSERT INTO clientes (id, nombre, telefono, barrio, fecha_registro) VALUES
  (1, 'María Pérez', NULL, 'Los Mina', '2026-11-03'),
  (2, 'Juan Santos', NULL, 'Villa Mella', '2026-11-05'),
  (3, 'Ana Gómez', NULL, 'Santo Domingo Este', '2026-11-10'),
  (4, 'Carlos Ruiz', NULL, 'Los Alcarrizos', '2026-11-12');
INSERT INTO productos (id, nombre, categoria, precio, stock, unidad) VALUES
  (1, 'Arroz', 'granos', 55, 25, 'libra'),
  (2, 'Azúcar', 'granos', 40, 0, 'funda'),
  (3, 'Aceite', 'aceites', 650, 8, 'galón'),
  (4, 'Habichuelas', 'granos', 75, 12, 'libra'),
  (5, 'Café', 'bebidas', 240, 5, 'libra'),
  (6, 'Leche evaporada', 'lácteos', 90, 0, 'lata'),
  (7, 'Huevos', 'proteínas', 200, 30, 'cartón'),
  (8, 'Salami', 'proteínas', 180, 7, 'libra'),
  (9, 'Pan', 'panadería', 25, 40, 'unidad'),
  (10, 'Avena', 'granos', 56, 15, 'libra');
INSERT INTO ventas (id, cliente_id, fecha, total, metodo_pago) VALUES
  (1, 1, '2026-11-20', 1580, 'efectivo'),
  (2, 3, '2026-11-21', 6700, 'tarjeta'),
  (3, 1, '2026-11-22', 2800, 'efectivo'),
  (4, 2, '2026-11-23', 16500, 'efectivo'),
  (5, 1, '2026-11-24', 12035, 'transferencia');
INSERT INTO detalle_ventas (id, venta_id, producto_id, cantidad, precio_unitario, subtotal) VALUES
  (1, 1, 1, 20, 55, 1100),
  (2, 1, 5, 2, 240, 480),
  (3, 2, 3, 10, 650, 6500),
  (4, 2, 2, 5, 40, 200),
  (5, 3, 1, 40, 55, 2200),
  (6, 3, 7, 3, 200, 600),
  (7, 4, 3, 25, 650, 16250),
  (8, 4, 9, 10, 25, 250),
  (9, 5, 1, 35, 55, 1925),
  (10, 5, 3, 15, 650, 9750),
  (11, 5, 8, 2, 180, 360);
`,
    tables: [
      { name: `clientes`, columns: [{ name: `id`, type: `INTEGER`, pk: true }, { name: `nombre`, type: `TEXT` }, { name: `telefono`, type: `TEXT` }, { name: `barrio`, type: `TEXT` }, { name: `fecha_registro`, type: `TEXT` }], sampleRowsSql: `SELECT * FROM clientes;` },
      { name: `productos`, columns: [{ name: `id`, type: `INTEGER`, pk: true }, { name: `nombre`, type: `TEXT` }, { name: `categoria`, type: `TEXT` }, { name: `precio`, type: `NUMERIC(10,2)` }, { name: `stock`, type: `INTEGER` }, { name: `unidad`, type: `TEXT` }], sampleRowsSql: `SELECT * FROM productos;` },
      { name: `ventas`, columns: [{ name: `id`, type: `INTEGER`, pk: true }, { name: `cliente_id`, type: `INTEGER`, fk: `clientes.id` }, { name: `fecha`, type: `TEXT` }, { name: `total`, type: `NUMERIC(10,2)` }, { name: `metodo_pago`, type: `TEXT` }], sampleRowsSql: `SELECT * FROM ventas;` },
      { name: `detalle_ventas`, columns: [{ name: `id`, type: `INTEGER`, pk: true }, { name: `venta_id`, type: `INTEGER`, fk: `ventas.id` }, { name: `producto_id`, type: `INTEGER`, fk: `productos.id` }, { name: `cantidad`, type: `INTEGER` }, { name: `precio_unitario`, type: `NUMERIC(10,2)` }, { name: `subtotal`, type: `NUMERIC(10,2)` }], sampleRowsSql: `SELECT * FROM detalle_ventas;` },
    ],
    exercises: [
    {
      id: `m7-e1`,
      title: `Crea la tabla proveedores`,
      prompt: `El colmado necesita una tabla de proveedores: id automático como clave primaria, nombre obligatorio, teléfono único, producto principal y fecha de registro con valor por defecto. Créala con CREATE TABLE y verifica que existe vacía.`,
      difficulty: `Fácil`,
      expectedSql: `CREATE TABLE proveedores (id INTEGER PRIMARY KEY AUTOINCREMENT, nombre TEXT NOT NULL, telefono TEXT UNIQUE, producto_principal TEXT, fecha_registro TEXT DEFAULT CURRENT_DATE);`,
      hints: [`CREATE TABLE define la estructura: cada columna lleva nombre, tipo y restricciones.`, `La primera columna suele ser id INTEGER PRIMARY KEY AUTOINCREMENT.`, `La tabla es: CREATE TABLE proveedores (id INTEGER PRIMARY KEY AUTOINCREMENT, nombre TEXT NOT NULL, telefono TEXT UNIQUE, producto_principal TEXT, fecha_registro TEXT DEFAULT CURRENT_DATE);`],
      solutionSql: `CREATE TABLE proveedores (id INTEGER PRIMARY KEY AUTOINCREMENT, nombre TEXT NOT NULL, telefono TEXT UNIQUE, producto_principal TEXT, fecha_registro TEXT DEFAULT CURRENT_DATE);`,
      starterSql: `CREATE TABLE proveedores (id INTEGER PRIMARY KEY AUTOINCREMENT, nombre TEXT NOT NULL, telefono TEXT UNIQUE, producto_principal TEXT, fecha_registro TEXT DEFAULT CURRENT_DATE);`,
      writable: true,
    },
    {
      id: `m7-e2`,
      title: `Crea la tabla categorias`,
      prompt: `Practica el diseño: crea una tabla categorias con id automático, nombre único y descripcion. El nombre no puede repetirse: ¿qué regla lo impide?`,
      difficulty: `Fácil`,
      expectedSql: `CREATE TABLE categorias (id INTEGER PRIMARY KEY AUTOINCREMENT, nombre TEXT UNIQUE, descripcion TEXT);`,
      hints: [`El nombre único se logra con la restricción UNIQUE.`, `La estructura es igual a la de proveedores, pero más simple.`, `La tabla es: CREATE TABLE categorias (id INTEGER PRIMARY KEY AUTOINCREMENT, nombre TEXT UNIQUE, descripcion TEXT);`],
      solutionSql: `CREATE TABLE categorias (id INTEGER PRIMARY KEY AUTOINCREMENT, nombre TEXT UNIQUE, descripcion TEXT);`,
      starterSql: `CREATE TABLE categorias (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nombre TEXT ___,
  descripcion TEXT
); -- ¿qué regla impide repetir el nombre?`,
      writable: true,
    },
    {
      id: `m7-e3`,
      title: `Las claves de detalle_ventas`,
      prompt: `Vuelve a crear la tabla detalle_ventas con sus dos claves foráneas: venta_id apuntando a ventas(id) y producto_id apuntando a productos(id). Como la tabla ya existe en la base de práctica, primero bórrala y luego créala con las foráneas (la base se restablece en cada ejercicio, así que no pierdes nada).`,
      difficulty: `Medio`,
      expectedSql: `DROP TABLE IF EXISTS detalle_ventas; CREATE TABLE detalle_ventas (id INTEGER PRIMARY KEY AUTOINCREMENT, venta_id INTEGER REFERENCES ventas(id), producto_id INTEGER REFERENCES productos(id), cantidad INTEGER CHECK (cantidad > 0), precio_unitario NUMERIC(10,2), subtotal NUMERIC(10,2));`,
      hints: [`La foránea se escribe: columna TIPO REFERENCES tabla_otra(columna).`, `Sin foráneas, la base permitiría vender productos que no existen.`, `Primero DROP TABLE IF EXISTS detalle_ventas y luego CREATE TABLE con venta_id REFERENCES ventas(id) y producto_id REFERENCES productos(id).`],
      solutionSql: `DROP TABLE IF EXISTS detalle_ventas; CREATE TABLE detalle_ventas (id INTEGER PRIMARY KEY AUTOINCREMENT, venta_id INTEGER REFERENCES ventas(id), producto_id INTEGER REFERENCES productos(id), cantidad INTEGER CHECK (cantidad > 0), precio_unitario NUMERIC(10,2), subtotal NUMERIC(10,2));`,
      writable: true,
    },
    {
      id: `m7-e4`,
      title: `Un índice para buscar por categoría`,
      prompt: `El colmado consulta todos los días por categoría. Crea un índice en productos(categoria) para que esas búsquedas lleguen directo a las filas. Después verifica que el índice existe.`,
      difficulty: `Medio`,
      expectedSql: `CREATE INDEX idx_productos_categoria ON productos(categoria);`,
      hints: [`Un índice es como el índice de un libro: acelera la búsqueda en una columna.`, `Se crea con CREATE INDEX nombre ON tabla(columna).`, `La consulta es: CREATE INDEX idx_productos_categoria ON productos(categoria);`],
      solutionSql: `CREATE INDEX idx_productos_categoria ON productos(categoria);`,
      writable: true,
    },
    {
      id: `m7-e5`,
      title: `Guarda el reporte en una vista`,
      prompt: `El reporte de ventas por cliente se escribe todos los domingos. Guárdalo con nombre: crea la vista ventas_por_cliente con el nombre del cliente y su total comprado, y luego consúltala ordenada por total descendente. Deberías ver primero a Juan (16,500), luego a María (16,415) y luego a Ana (6,700).`,
      difficulty: `Medio`,
      expectedSql: `CREATE VIEW ventas_por_cliente AS SELECT c.nombre, SUM(v.total) AS total FROM ventas v JOIN clientes c ON v.cliente_id = c.id GROUP BY c.nombre;`,
      hints: [`Una vista es una consulta guardada con nombre: CREATE VIEW nombre AS SELECT ...`, `La vista no guarda datos, guarda la consulta: cada vez que la lees, calcula de nuevo.`, `La vista es: CREATE VIEW ventas_por_cliente AS SELECT c.nombre, SUM(v.total) AS total FROM ventas v JOIN clientes c ON v.cliente_id = c.id GROUP BY c.nombre;`],
      solutionSql: `CREATE VIEW ventas_por_cliente AS SELECT c.nombre, SUM(v.total) AS total FROM ventas v JOIN clientes c ON v.cliente_id = c.id GROUP BY c.nombre;`,
      writable: true,
    },
    {
      id: `m7-e6`,
      title: `Ejercicio 7: la tabla de proveedores completa`,
      prompt: `El reto del módulo: diseña la tabla de proveedores desde cero y déjala funcionando. Crea la tabla con sus restricciones, carga los tres proveedores del curso (Distribuidora La Fe que surte Arroz, Comercial del Caribe que surte Aceite y Suplidora Nacional que surte Leche evaporada), agrega la columna proveedor_id a productos como foránea a proveedores, asigna el proveedor a tres productos (Arroz, Aceite y Leche evaporada) y crea un índice en productos(proveedor_id). Después verifica con SELECT qué proveedor surte el Arroz.`,
      difficulty: `Difícil`,
      expectedSql: `CREATE TABLE proveedores (id INTEGER PRIMARY KEY AUTOINCREMENT, nombre TEXT NOT NULL, telefono TEXT UNIQUE, producto_principal TEXT, fecha_registro TEXT DEFAULT CURRENT_DATE); INSERT INTO proveedores (nombre, producto_principal) VALUES ('Distribuidora La Fe', 'Arroz'), ('Comercial del Caribe', 'Aceite'), ('Suplidora Nacional', 'Leche evaporada'); ALTER TABLE productos ADD COLUMN proveedor_id INTEGER REFERENCES proveedores(id); UPDATE productos SET proveedor_id = 1 WHERE nombre = 'Arroz'; UPDATE productos SET proveedor_id = 2 WHERE nombre = 'Aceite'; UPDATE productos SET proveedor_id = 3 WHERE nombre = 'Leche evaporada'; CREATE INDEX idx_productos_proveedor ON productos(proveedor_id);`,
      hints: [`Son 6 pasos en orden: CREATE TABLE, INSERT de los 3, ALTER TABLE para la columna, UPDATE de 3 productos y CREATE INDEX.`, `El proveedor_id se asigna según el producto principal: Arroz es 1, Aceite es 2 y Leche evaporada es 3.`, `Verifica al final con: SELECT nombre, proveedor_id FROM productos WHERE proveedor_id IS NOT NULL;`],
      solutionSql: `CREATE TABLE proveedores (id INTEGER PRIMARY KEY AUTOINCREMENT, nombre TEXT NOT NULL, telefono TEXT UNIQUE, producto_principal TEXT, fecha_registro TEXT DEFAULT CURRENT_DATE); INSERT INTO proveedores (nombre, producto_principal) VALUES ('Distribuidora La Fe', 'Arroz'), ('Comercial del Caribe', 'Aceite'), ('Suplidora Nacional', 'Leche evaporada'); ALTER TABLE productos ADD COLUMN proveedor_id INTEGER REFERENCES proveedores(id); UPDATE productos SET proveedor_id = 1 WHERE nombre = 'Arroz'; UPDATE productos SET proveedor_id = 2 WHERE nombre = 'Aceite'; UPDATE productos SET proveedor_id = 3 WHERE nombre = 'Leche evaporada'; CREATE INDEX idx_productos_proveedor ON productos(proveedor_id);`,
      writable: true,
    },
    ],
  },
  'smod-8': {
    moduleId: `smod-8`,
    caseTitle: `El colmado de doña María: el proyecto final`,
    seedSql: `CREATE TABLE clientes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nombre TEXT NOT NULL,
  telefono TEXT,
  barrio TEXT,
  fecha_registro TEXT DEFAULT CURRENT_DATE
);
CREATE TABLE productos (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nombre TEXT NOT NULL,
  categoria TEXT,
  precio NUMERIC(10,2) NOT NULL CHECK (precio > 0),
  stock INTEGER DEFAULT 0,
  unidad TEXT
);
CREATE TABLE ventas (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  cliente_id INTEGER REFERENCES clientes(id),
  fecha TEXT DEFAULT CURRENT_DATE,
  total NUMERIC(10,2),
  metodo_pago TEXT
);
CREATE TABLE detalle_ventas (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  venta_id INTEGER REFERENCES ventas(id),
  producto_id INTEGER REFERENCES productos(id),
  cantidad INTEGER CHECK (cantidad > 0),
  precio_unitario NUMERIC(10,2),
  subtotal NUMERIC(10,2)
);
INSERT INTO clientes (id, nombre, telefono, barrio, fecha_registro) VALUES
  (1, 'María Pérez', NULL, 'Los Mina', '2026-11-03'),
  (2, 'Juan Santos', NULL, 'Villa Mella', '2026-11-05'),
  (3, 'Ana Gómez', NULL, 'Santo Domingo Este', '2026-11-10'),
  (4, 'Carlos Ruiz', NULL, 'Los Alcarrizos', '2026-11-12');
INSERT INTO productos (id, nombre, categoria, precio, stock, unidad) VALUES
  (1, 'Arroz', 'granos', 55, 25, 'libra'),
  (2, 'Azúcar', 'granos', 40, 0, 'funda'),
  (3, 'Aceite', 'aceites', 650, 8, 'galón'),
  (4, 'Habichuelas', 'granos', 75, 12, 'libra'),
  (5, 'Café', 'bebidas', 240, 5, 'libra'),
  (6, 'Leche evaporada', 'lácteos', 90, 0, 'lata'),
  (7, 'Huevos', 'proteínas', 200, 30, 'cartón'),
  (8, 'Salami', 'proteínas', 180, 7, 'libra'),
  (9, 'Pan', 'panadería', 25, 40, 'unidad'),
  (10, 'Avena', 'granos', 56, 15, 'libra');
INSERT INTO ventas (id, cliente_id, fecha, total, metodo_pago) VALUES
  (1, 1, '2026-11-20', 1580, 'efectivo'),
  (2, 3, '2026-11-21', 6700, 'tarjeta'),
  (3, 1, '2026-11-22', 2800, 'efectivo'),
  (4, 2, '2026-11-23', 16500, 'efectivo'),
  (5, 1, '2026-11-24', 12035, 'transferencia');
INSERT INTO detalle_ventas (id, venta_id, producto_id, cantidad, precio_unitario, subtotal) VALUES
  (1, 1, 1, 20, 55, 1100),
  (2, 1, 5, 2, 240, 480),
  (3, 2, 3, 10, 650, 6500),
  (4, 2, 2, 5, 40, 200),
  (5, 3, 1, 40, 55, 2200),
  (6, 3, 7, 3, 200, 600),
  (7, 4, 3, 25, 650, 16250),
  (8, 4, 9, 10, 25, 250),
  (9, 5, 1, 35, 55, 1925),
  (10, 5, 3, 15, 650, 9750),
  (11, 5, 8, 2, 180, 360);
`,
    tables: [
      { name: `clientes`, columns: [{ name: `id`, type: `INTEGER`, pk: true }, { name: `nombre`, type: `TEXT` }, { name: `telefono`, type: `TEXT` }, { name: `barrio`, type: `TEXT` }, { name: `fecha_registro`, type: `TEXT` }], sampleRowsSql: `SELECT * FROM clientes;` },
      { name: `productos`, columns: [{ name: `id`, type: `INTEGER`, pk: true }, { name: `nombre`, type: `TEXT` }, { name: `categoria`, type: `TEXT` }, { name: `precio`, type: `NUMERIC(10,2)` }, { name: `stock`, type: `INTEGER` }, { name: `unidad`, type: `TEXT` }], sampleRowsSql: `SELECT * FROM productos;` },
      { name: `ventas`, columns: [{ name: `id`, type: `INTEGER`, pk: true }, { name: `cliente_id`, type: `INTEGER`, fk: `clientes.id` }, { name: `fecha`, type: `TEXT` }, { name: `total`, type: `NUMERIC(10,2)` }, { name: `metodo_pago`, type: `TEXT` }], sampleRowsSql: `SELECT * FROM ventas;` },
      { name: `detalle_ventas`, columns: [{ name: `id`, type: `INTEGER`, pk: true }, { name: `venta_id`, type: `INTEGER`, fk: `ventas.id` }, { name: `producto_id`, type: `INTEGER`, fk: `productos.id` }, { name: `cantidad`, type: `INTEGER` }, { name: `precio_unitario`, type: `NUMERIC(10,2)` }, { name: `subtotal`, type: `NUMERIC(10,2)` }], sampleRowsSql: `SELECT * FROM detalle_ventas;` },
    ],
    exercises: [
    {
      id: `m8-e1`,
      title: `Inventario valorizado: ¿cuánto vale el almacén?`,
      prompt: `Primer reporte del proyecto: calcula cuánto vale el inventario multiplicando stock por precio en cada producto, y ordénalo de mayor a menor valor. Deberías ver primero los Huevos (30 por 200 = 6,000) y luego el Aceite (8 por 650 = 5,200). El orden sí importa en este ejercicio.`,
      difficulty: `Medio`,
      expectedSql: `SELECT nombre, stock, precio, stock * precio AS valor FROM productos ORDER BY valor DESC;`,
      hints: [`El valor es stock * precio, calculado en el SELECT con un alias.`, `ORDER BY valor DESC pone el mayor valor arriba.`, `La consulta es: SELECT nombre, stock, precio, stock * precio AS valor FROM productos ORDER BY valor DESC;`],
      solutionSql: `SELECT nombre, stock, precio, stock * precio AS valor FROM productos ORDER BY valor DESC;`,
      starterSql: `SELECT nombre, stock, precio, stock * precio AS valor FROM productos ORDER BY valor DESC;`,
      requireOrder: true,
    },
    {
      id: `m8-e2`,
      title: `Ventas por producto, de mayor a menor`,
      prompt: `Segundo reporte del proyecto: por cada producto, cuánto se vendió en total, ordenado de mayor a menor dinero. Deberías ver primero el Aceite (32,500) y luego el Arroz (5,225). El orden sí importa en este ejercicio.`,
      difficulty: `Medio`,
      expectedSql: `SELECT p.nombre, SUM(d.cantidad) AS cantidad, SUM(d.subtotal) AS total FROM detalle_ventas d JOIN productos p ON d.producto_id = p.id GROUP BY p.nombre ORDER BY total DESC;`,
      hints: [`Une detalle_ventas con productos para traer el nombre.`, `Agrupa por producto, suma cantidad y subtotal, y ordena por total descendente.`, `La consulta es: SELECT p.nombre, SUM(d.cantidad) AS cantidad, SUM(d.subtotal) AS total FROM detalle_ventas d JOIN productos p ON d.producto_id = p.id GROUP BY p.nombre ORDER BY total DESC;`],
      solutionSql: `SELECT p.nombre, SUM(d.cantidad) AS cantidad, SUM(d.subtotal) AS total FROM detalle_ventas d JOIN productos p ON d.producto_id = p.id GROUP BY p.nombre ORDER BY total DESC;`,
      starterSql: `SELECT p.nombre, SUM(d.cantidad) AS cantidad, SUM(d.subtotal) AS total FROM detalle_ventas d JOIN productos p ON d.producto_id = p.id GROUP BY p.nombre ORDER BY ___ DESC; -- ¿por qué columna se ordena el reporte?`,
      requireOrder: true,
    },
    {
      id: `m8-e3`,
      title: `Total vendido por método de pago`,
      prompt: `Tercer reporte del proyecto: agrupa las ventas por método de pago y muestra cuántas ventas hubo y cuánto sumaron en cada uno. Deberías ver: efectivo 3 ventas por 20,880; tarjeta 1 por 6,700; transferencia 1 por 12,035.`,
      difficulty: `Medio`,
      expectedSql: `SELECT metodo_pago, COUNT(*) AS ventas, SUM(total) AS total FROM ventas GROUP BY metodo_pago;`,
      hints: [`Agrupa por metodo_pago y resume cada grupo con COUNT y SUM.`, `Cada grupo es un método de pago distinto.`, `La consulta es: SELECT metodo_pago, COUNT(*) AS ventas, SUM(total) AS total FROM ventas GROUP BY metodo_pago;`],
      solutionSql: `SELECT metodo_pago, COUNT(*) AS ventas, SUM(total) AS total FROM ventas GROUP BY metodo_pago;`,
    },
    {
      id: `m8-e4`,
      title: `Reto final: el ranking de mejores clientes`,
      prompt: `El reto final del curso: combina todo lo aprendido. Con CTEs, calcula el total comprado por cliente y el promedio de esos totales, quédate solo con los clientes sobre el promedio y ordénalos de mayor a menor, con su número de compras. Deberías ver primero a Juan (16,500, 1 compra) y luego a María (16,415, 3 compras). Si tu ranking coincide con el mismo resultado obtenido por JOIN con GROUP BY, tu lógica está bien.`,
      difficulty: `Difícil`,
      expectedSql: `WITH totales AS (SELECT c.nombre, SUM(v.total) AS total, (SELECT COUNT(*) FROM ventas v2 WHERE v2.cliente_id = c.id) AS compras FROM clientes c LEFT JOIN ventas v ON v.cliente_id = c.id GROUP BY c.nombre), promedio AS (SELECT AVG(total) AS prom FROM totales) SELECT t.nombre, t.total, t.compras FROM totales t, promedio p WHERE t.total > p.prom ORDER BY t.total DESC;`,
      hints: [`El primer CTE suma por cliente (LEFT JOIN para incluir a Carlos con 0); el segundo calcula el promedio (9,903.75).`, `Filtra a los de arriba del promedio y ordena por total descendente.`, `Verifica el resultado con el camino del JOIN: los dos deben coincidir.`],
      solutionSql: `WITH totales AS (SELECT c.nombre, SUM(v.total) AS total, (SELECT COUNT(*) FROM ventas v2 WHERE v2.cliente_id = c.id) AS compras FROM clientes c LEFT JOIN ventas v ON v.cliente_id = c.id GROUP BY c.nombre), promedio AS (SELECT AVG(total) AS prom FROM totales) SELECT t.nombre, t.total, t.compras FROM totales t, promedio p WHERE t.total > p.prom ORDER BY t.total DESC;`,
      requireOrder: true,
    },
    ],
  },
};

export function getSqlPlaygroundConfig(moduleId?: string | null): SqlPlaygroundConfig | null {
  if (!moduleId) return null;
  return SQL_PLAYGROUND_CONFIGS[moduleId] ?? null;
}

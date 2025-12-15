-- ============================================================
-- SCRIPT DE INICIALIZACION DE BASE DE DATOS
-- ============================================================

CREATE TABLE IF NOT EXISTS sales (
    id SERIAL PRIMARY KEY,
    date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    product_id INTEGER,
    product_name VARCHAR(200),
    quantity INTEGER,
    unit_price DECIMAL(10,2),
    total DECIMAL(10,2),
    region VARCHAR(50)
);

CREATE TABLE IF NOT EXISTS employees (
    employee_id SERIAL PRIMARY KEY,
    full_name VARCHAR(200),
    department VARCHAR(100),
    salary DECIMAL(10,2)
);

CREATE TABLE IF NOT EXISTS products (
    id SERIAL PRIMARY KEY,
    name VARCHAR(200),
    category VARCHAR(100),
    price DECIMAL(10,2),
    stock INTEGER
);

CREATE TABLE IF NOT EXISTS customers (
    id SERIAL PRIMARY KEY,
    name VARCHAR(200),
    email VARCHAR(200),
    region VARCHAR(50)
);

-- Datos de empleados
INSERT INTO employees (full_name, department, salary) VALUES
('Maria Garcia', 'Ventas', 35000),
('Carlos Rodriguez', 'Ventas', 36000),
('Ana Martinez', 'Logistica', 48000),
('Pedro Sanchez', 'RRHH', 28000),
('Laura Fernandez', 'Ventas', 42000);

-- Datos de productos
INSERT INTO products (name, category, price, stock) VALUES
('Laptop Pro', 'Electronica', 1299.99, 50),
('Mouse Inalambrico', 'Accesorios', 29.99, 200),
('Teclado Mecanico', 'Accesorios', 89.99, 150),
('Monitor 27 pulgadas', 'Electronica', 449.99, 75),
('Auriculares BT', 'Audio', 149.99, 100);

-- Datos de ventas (noviembre y diciembre)
INSERT INTO sales (date, product_id, product_name, quantity, unit_price, total, region) VALUES
('2024-11-02', 1, 'Laptop Pro', 5, 1299.99, 6499.95, 'Norte'),
('2024-11-05', 2, 'Mouse Inalambrico', 25, 29.99, 749.75, 'Sur'),
('2024-11-08', 3, 'Teclado Mecanico', 10, 89.99, 899.90, 'Este'),
('2024-11-10', 4, 'Monitor 27 pulgadas', 8, 449.99, 3599.92, 'Oeste'),
('2024-11-12', 5, 'Auriculares BT', 15, 149.99, 2249.85, 'Norte'),
('2024-11-15', 1, 'Laptop Pro', 3, 1299.99, 3899.97, 'Centro'),
('2024-11-18', 2, 'Mouse Inalambrico', 30, 29.99, 899.70, 'Sur'),
('2024-11-20', 3, 'Teclado Mecanico', 12, 89.99, 1079.88, 'Norte'),
('2024-11-22', 4, 'Monitor 27 pulgadas', 5, 449.99, 2249.95, 'Este'),
('2024-11-25', 5, 'Auriculares BT', 20, 149.99, 2999.80, 'Oeste'),
('2024-11-28', 1, 'Laptop Pro', 2, 1299.99, 2599.98, 'Centro'),
('2024-12-01', 1, 'Laptop Pro', 10, 1299.99, 12999.90, 'Norte'),
('2024-12-03', 4, 'Monitor 27 pulgadas', 8, 449.99, 3599.92, 'Sur'),
('2024-12-05', 5, 'Auriculares BT', 15, 149.99, 2249.85, 'Este');

-- Datos de clientes
INSERT INTO customers (name, email, region) VALUES
('Empresa ABC', 'contacto@abc.com', 'Norte'),
('Comercial XYZ', 'info@xyz.com', 'Sur'),
('Tech Solutions', 'ventas@tech.com', 'Este'),
('Digital Corp', 'admin@digital.com', 'Oeste'),
('Innovate SA', 'hola@innovate.com', 'Centro');

-- Verificacion
SELECT 'Tablas creadas correctamente' as resultado;
SELECT table_name FROM information_schema.tables WHERE table_schema = 'public';

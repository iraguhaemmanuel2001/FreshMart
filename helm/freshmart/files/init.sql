CREATE TABLE IF NOT EXISTS branches (
  id SERIAL PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  location VARCHAR(180) NOT NULL
);
CREATE TABLE IF NOT EXISTS products (
  id SERIAL PRIMARY KEY,
  sku VARCHAR(40) UNIQUE NOT NULL,
  name VARCHAR(160) NOT NULL,
  category VARCHAR(100) NOT NULL,
  price NUMERIC(12,2) NOT NULL CHECK (price >= 0),
  stock INTEGER NOT NULL DEFAULT 0 CHECK (stock >= 0),
  branch_id INTEGER REFERENCES branches(id),
  created_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS suppliers (
  id SERIAL PRIMARY KEY,
  name VARCHAR(160) NOT NULL,
  phone VARCHAR(40),
  email VARCHAR(160)
);
CREATE TABLE IF NOT EXISTS customers (
  id SERIAL PRIMARY KEY,
  full_name VARCHAR(160) NOT NULL,
  phone VARCHAR(40) UNIQUE,
  loyalty_points INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS sales (
  id SERIAL PRIMARY KEY,
  branch_id INTEGER REFERENCES branches(id),
  customer_id INTEGER REFERENCES customers(id),
  total NUMERIC(12,2) NOT NULL CHECK (total >= 0),
  created_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS sale_items (
  id SERIAL PRIMARY KEY,
  sale_id INTEGER NOT NULL REFERENCES sales(id) ON DELETE CASCADE,
  product_id INTEGER NOT NULL REFERENCES products(id),
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  unit_price NUMERIC(12,2) NOT NULL CHECK (unit_price >= 0)
);
CREATE TABLE IF NOT EXISTS supplier_orders (
  id SERIAL PRIMARY KEY,
  supplier_id INTEGER NOT NULL REFERENCES suppliers(id),
  branch_id INTEGER NOT NULL REFERENCES branches(id),
  status VARCHAR(30) NOT NULL DEFAULT 'PENDING',
  created_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS supplier_order_items (
  id SERIAL PRIMARY KEY,
  order_id INTEGER NOT NULL REFERENCES supplier_orders(id) ON DELETE CASCADE,
  product_id INTEGER NOT NULL REFERENCES products(id),
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  unit_cost NUMERIC(12,2) NOT NULL CHECK (unit_cost >= 0)
);

INSERT INTO branches (id, name, location) VALUES
 (1, 'FreshMart Kigali City', 'Nyarugenge, Kigali'),
 (2, 'FreshMart Remera', 'Gasabo, Kigali'),
 (3, 'FreshMart Kicukiro', 'Kicukiro, Kigali')
ON CONFLICT (id) DO NOTHING;

INSERT INTO products (sku, name, category, price, stock, branch_id) VALUES
 ('FM001', 'Rice 5kg', 'Groceries', 8500, 45, 1),
 ('FM002', 'Cooking Oil 1L', 'Groceries', 3200, 80, 1),
 ('FM003', 'Milk 1L', 'Dairy', 1500, 25, 2),
 ('FM004', 'Bread', 'Bakery', 1200, 35, 3),
 ('FM005', 'Sugar 1kg', 'Groceries', 1800, 60, 2)
ON CONFLICT (sku) DO NOTHING;

INSERT INTO suppliers (name, phone, email) VALUES
 ('Kigali Food Distributors', '+250780000001', 'sales@example.com'),
 ('Rwanda Fresh Produce', '+250780000002', 'orders@example.com')
ON CONFLICT DO NOTHING;

INSERT INTO customers (full_name, phone, loyalty_points) VALUES
 ('Demo Customer', '+250788000001', 25)
ON CONFLICT (phone) DO NOTHING;

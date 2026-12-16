const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const pool = require('./db');
const { canSell } = require('./inventory');

const app = express();
app.use(helmet());
app.use(cors());
app.use(express.json({ limit: '1mb' }));

app.get('/api/health', async (_req, res) => {
  try {
    await pool.query('SELECT 1');
    res.json({ status: 'ok', service: 'freshmart-api', database: 'connected' });
  } catch (_error) {
    res.status(503).json({ status: 'error', database: 'unavailable' });
  }
});

app.get('/api/branches', async (_req, res, next) => {
  try { res.json((await pool.query('SELECT * FROM branches ORDER BY id')).rows); }
  catch (e) { next(e); }
});

app.get('/api/products', async (req, res, next) => {
  try {
    const values = [];
    let sql = `SELECT p.*, b.name AS branch_name FROM products p LEFT JOIN branches b ON b.id=p.branch_id`;
    if (req.query.branchId) {
      const branchId = Number(req.query.branchId);
      if (!Number.isInteger(branchId) || branchId <= 0) {
        return res.status(400).json({ error: 'branchId must be a positive integer.' });
      }
      values.push(branchId);
      sql += ` WHERE p.branch_id=$1`;
    }
    sql += ' ORDER BY p.name';
    res.json((await pool.query(sql, values)).rows);
  } catch (e) { next(e); }
});

app.post('/api/products', async (req, res, next) => {
  try {
    const { sku, name, category, price, stock = 0, branch_id } = req.body;
    if (!sku || !name || !category || !Number.isFinite(Number(price)) ||
        Number(price) < 0 || !Number.isInteger(Number(stock)) || Number(stock) < 0) {
      return res.status(400).json({ error: 'Valid sku, name, category, non-negative price and stock are required.' });
    }
    const result = await pool.query(
      `INSERT INTO products (sku,name,category,price,stock,branch_id)
       VALUES ($1,$2,$3,$4,$5,$6) RETURNING *`,
      [sku, name, category, Number(price), Number(stock), branch_id || null]
    );
    res.status(201).json(result.rows[0]);
  } catch (e) { next(e); }
});

app.patch('/api/products/:id', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const { price, stock, branch_id } = req.body;
    if (!Number.isInteger(id) || id <= 0 ||
        (price !== undefined && (!Number.isFinite(Number(price)) || Number(price) < 0)) ||
        (stock !== undefined && (!Number.isInteger(Number(stock)) || Number(stock) < 0)) ||
        (branch_id !== undefined && branch_id !== null &&
          (!Number.isInteger(Number(branch_id)) || Number(branch_id) <= 0))) {
      return res.status(400).json({ error: 'Provide a valid product id and non-negative price or stock.' });
    }
    const fields = [];
    const values = [];
    if (price !== undefined) { values.push(Number(price)); fields.push(`price=$${values.length}`); }
    if (stock !== undefined) { values.push(Number(stock)); fields.push(`stock=$${values.length}`); }
    if (branch_id !== undefined) {
      values.push(branch_id === null ? null : Number(branch_id));
      fields.push(`branch_id=$${values.length}`);
    }
    if (!fields.length) return res.status(400).json({ error: 'No inventory fields were provided.' });
    values.push(id);
    const result = await pool.query(
      `UPDATE products SET ${fields.join(',')} WHERE id=$${values.length} RETURNING *`,
      values
    );
    if (!result.rowCount) return res.status(404).json({ error: 'Product not found.' });
    res.json(result.rows[0]);
  } catch (e) { next(e); }
});

app.get('/api/customers', async (req, res, next) => {
  try {
    const values = [];
    let sql = 'SELECT * FROM customers';
    if (req.query.phone) {
      values.push(req.query.phone);
      sql += ' WHERE phone=$1';
    }
    sql += ' ORDER BY full_name';
    res.json((await pool.query(sql, values)).rows);
  } catch (e) { next(e); }
});

app.post('/api/customers', async (req, res, next) => {
  try {
    const { full_name, phone } = req.body;
    if (!full_name || typeof full_name !== 'string' || !phone || typeof phone !== 'string') {
      return res.status(400).json({ error: 'full_name and phone are required.' });
    }
    const result = await pool.query(
      'INSERT INTO customers (full_name,phone) VALUES ($1,$2) RETURNING *',
      [full_name.trim(), phone.trim()]
    );
    res.status(201).json(result.rows[0]);
  } catch (e) { next(e); }
});

app.get('/api/sales', async (req, res, next) => {
  try {
    const limit = Math.min(Math.max(Number(req.query.limit) || 20, 1), 100);
    const result = await pool.query(
      `SELECT s.id,s.total,s.created_at,b.name AS branch_name,c.full_name AS customer_name,
       COUNT(si.id)::int AS items
       FROM sales s
       JOIN branches b ON b.id=s.branch_id
       LEFT JOIN customers c ON c.id=s.customer_id
       LEFT JOIN sale_items si ON si.sale_id=s.id
       GROUP BY s.id,b.name,c.full_name
       ORDER BY s.created_at DESC LIMIT $1`,
      [limit]
    );
    res.json(result.rows);
  } catch (e) { next(e); }
});

app.get('/api/supplier-orders', async (_req, res, next) => {
  try {
    const result = await pool.query(
      `SELECT so.*,s.name AS supplier_name,b.name AS branch_name,
       COALESCE(json_agg(json_build_object(
         'product_id', soi.product_id,'product_name',p.name,'quantity',soi.quantity,
         'unit_cost',soi.unit_cost
       ) ORDER BY soi.id) FILTER (WHERE soi.id IS NOT NULL),'[]') AS items
       FROM supplier_orders so
       JOIN suppliers s ON s.id=so.supplier_id
       JOIN branches b ON b.id=so.branch_id
       LEFT JOIN supplier_order_items soi ON soi.order_id=so.id
       LEFT JOIN products p ON p.id=soi.product_id
       GROUP BY so.id,s.name,b.name
       ORDER BY so.created_at DESC`
    );
    res.json(result.rows);
  } catch (e) { next(e); }
});

app.post('/api/supplier-orders', async (req, res, next) => {
  const client = await pool.connect();
  try {
    const { supplier_id, branch_id, items } = req.body;
    if (!Number.isInteger(Number(supplier_id)) || !Number.isInteger(Number(branch_id)) ||
        !Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ error: 'supplier_id, branch_id and a non-empty items array are required.' });
    }
    const normalized = items.map((item) => ({
      product_id: Number(item.product_id),
      quantity: Number(item.quantity),
      unit_cost: Number(item.unit_cost)
    }));
    if (normalized.some((item) => !Number.isInteger(item.product_id) || item.product_id <= 0 ||
        !Number.isInteger(item.quantity) || item.quantity <= 0 ||
        !Number.isFinite(item.unit_cost) || item.unit_cost < 0)) {
      return res.status(400).json({ error: 'Each order item requires a valid product, positive quantity and non-negative unit cost.' });
    }
    await client.query('BEGIN');
    const order = await client.query(
      'INSERT INTO supplier_orders (supplier_id,branch_id) VALUES ($1,$2) RETURNING *',
      [Number(supplier_id), Number(branch_id)]
    );
    for (const item of normalized) {
      await client.query(
        'INSERT INTO supplier_order_items (order_id,product_id,quantity,unit_cost) VALUES ($1,$2,$3,$4)',
        [order.rows[0].id, item.product_id, item.quantity, item.unit_cost]
      );
    }
    await client.query('COMMIT');
    res.status(201).json(order.rows[0]);
  } catch (e) {
    await client.query('ROLLBACK');
    next(e);
  } finally { client.release(); }
});

app.patch('/api/supplier-orders/:id', async (req, res, next) => {
  const client = await pool.connect();
  try {
    const id = Number(req.params.id);
    const status = typeof req.body.status === 'string' ? req.body.status.toUpperCase() : '';
    if (!Number.isInteger(id) || id <= 0 || !['PENDING', 'RECEIVED', 'CANCELLED'].includes(status)) {
      return res.status(400).json({ error: 'A valid order id and PENDING, RECEIVED or CANCELLED status are required.' });
    }
    await client.query('BEGIN');
    const order = await client.query('SELECT * FROM supplier_orders WHERE id=$1 FOR UPDATE', [id]);
    if (!order.rowCount) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Supplier order not found.' });
    }
    if (order.rows[0].status === status) {
      await client.query('COMMIT');
      return res.json(order.rows[0]);
    }
    if (order.rows[0].status === 'RECEIVED' || order.rows[0].status === 'CANCELLED') {
      throw Object.assign(new Error('Received or cancelled orders cannot be changed.'), { status: 409 });
    }
    if (status === 'RECEIVED') {
      const items = await client.query(
        'SELECT product_id,quantity FROM supplier_order_items WHERE order_id=$1',
        [id]
      );
      for (const item of items.rows) {
        const updated = await client.query(
          'UPDATE products SET stock=stock+$1 WHERE id=$2 AND branch_id=$3',
          [item.quantity, item.product_id, order.rows[0].branch_id]
        );
        if (!updated.rowCount) {
          throw Object.assign(new Error('An order item does not belong to the selected branch.'), { status: 409 });
        }
      }
    }
    const updated = await client.query(
      'UPDATE supplier_orders SET status=$1 WHERE id=$2 RETURNING *',
      [status, id]
    );
    await client.query('COMMIT');
    res.json(updated.rows[0]);
  } catch (e) {
    await client.query('ROLLBACK');
    next(e);
  } finally { client.release(); }
});

app.get('/api/suppliers', async (_req, res, next) => {
  try { res.json((await pool.query('SELECT * FROM suppliers ORDER BY name')).rows); }
  catch (e) { next(e); }
});

app.post('/api/sales', async (req, res, next) => {
  const client = await pool.connect();
  try {
    const { branch_id, customer_id = null, items } = req.body;
    if (!Number.isInteger(Number(branch_id)) || branch_id <= 0 ||
        (customer_id !== null && (!Number.isInteger(Number(customer_id)) || customer_id <= 0)) ||
        !Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ error: 'branch_id and a non-empty items array are required.' });
    }
    await client.query('BEGIN');
    let total = 0;
    const validated = [];
    for (const item of items) {
      const quantity = Number(item.quantity);
      const found = await client.query(
        'SELECT * FROM products WHERE id=$1 AND branch_id=$2 FOR UPDATE',
        [Number(item.product_id), Number(branch_id)]
      );
      if (!found.rowCount || !Number.isInteger(quantity) || quantity <= 0 ||
          !canSell(found.rows[0].stock, quantity)) {
        throw Object.assign(new Error('Product unavailable or insufficient stock.'), { status: 400 });
      }
      const product = found.rows[0];
      total += Number(product.price) * quantity;
      validated.push({ product, quantity });
    }
    const sale = await client.query(
      'INSERT INTO sales (branch_id,customer_id,total) VALUES ($1,$2,$3) RETURNING *',
      [Number(branch_id), customer_id, total]
    );
    for (const item of validated) {
      await client.query('INSERT INTO sale_items (sale_id,product_id,quantity,unit_price) VALUES ($1,$2,$3,$4)',
        [sale.rows[0].id, item.product.id, item.quantity, item.product.price]);
      await client.query('UPDATE products SET stock=stock-$1 WHERE id=$2', [item.quantity, item.product.id]);
    }
    if (customer_id) {
      await client.query('UPDATE customers SET loyalty_points=loyalty_points+$1 WHERE id=$2',
        [Math.floor(total / 1000), customer_id]);
    }
    await client.query('COMMIT');
    res.status(201).json({ ...sale.rows[0], items: validated.length });
  } catch (e) {
    await client.query('ROLLBACK');
    next(e);
  } finally { client.release(); }
});

app.get('/api/reports/daily-sales', async (req, res, next) => {
  try {
    const result = await pool.query(
      `SELECT b.name AS branch, COUNT(s.id)::int AS transactions,
       COALESCE(SUM(s.total),0)::numeric(12,2) AS total_sales
       FROM branches b LEFT JOIN sales s ON s.branch_id=b.id
       AND s.created_at::date=COALESCE($1::date,CURRENT_DATE)
       GROUP BY b.id ORDER BY b.id`, [req.query.date || null]
    );
    res.json(result.rows);
  } catch (e) { next(e); }
});

app.use((err, _req, res, _next) => {
  console.error(err.message);
  res.status(err.status || (err.code === '23505' ? 409 : 500))
    .json({ error: err.status ? err.message : (err.code === '23505' ? 'Record already exists.' : 'Internal server error.') });
});

module.exports = app;

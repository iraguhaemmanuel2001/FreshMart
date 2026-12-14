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
      values.push(Number(req.query.branchId));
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

app.get('/api/customers', async (_req, res, next) => {
  try { res.json((await pool.query('SELECT * FROM customers ORDER BY full_name')).rows); }
  catch (e) { next(e); }
});

app.get('/api/suppliers', async (_req, res, next) => {
  try { res.json((await pool.query('SELECT * FROM suppliers ORDER BY name')).rows); }
  catch (e) { next(e); }
});

app.post('/api/sales', async (req, res, next) => {
  const client = await pool.connect();
  try {
    const { branch_id, customer_id = null, items } = req.body;
    if (!Number.isInteger(Number(branch_id)) || !Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ error: 'branch_id and a non-empty items array are required.' });
    }
    await client.query('BEGIN');
    let total = 0;
    const validated = [];
    for (const item of items) {
      const quantity = Number(item.quantity);
      const found = await client.query('SELECT * FROM products WHERE id=$1 FOR UPDATE', [Number(item.product_id)]);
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

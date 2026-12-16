const request = require('supertest');
const app = require('../../src/app');
const pool = require('../../src/db');

afterAll(async () => {
  await pool.end();
});

describe('FreshMart API integration', () => {
  test('health endpoint confirms the database is available', async () => {
    const response = await request(app).get('/api/health');
    expect(response.status).toBe(200);
    expect(response.body).toEqual(expect.objectContaining({
      status: 'ok',
      database: 'connected'
    }));
  });

  test('products endpoint returns the seeded database data', async () => {
    const response = await request(app).get('/api/products');
    expect(response.status).toBe(200);
    expect(Array.isArray(response.body)).toBe(true);
    expect(response.body.some((product) => product.sku === 'FM001')).toBe(true);
  });

  test('receiving a supplier order adds stock to the selected branch', async () => {
    const product = (await pool.query(
      'SELECT id,branch_id,stock FROM products WHERE sku=$1',
      ['FM001']
    )).rows[0];
    const supplier = (await pool.query('SELECT id FROM suppliers ORDER BY id LIMIT 1')).rows[0];
    const before = Number(product.stock);

    const orderResponse = await request(app).post('/api/supplier-orders').send({
      supplier_id: supplier.id,
      branch_id: product.branch_id,
      items: [{ product_id: product.id, quantity: 2, unit_cost: 8000 }]
    });
    expect(orderResponse.status).toBe(201);

    const receiveResponse = await request(app)
      .patch(`/api/supplier-orders/${orderResponse.body.id}`)
      .send({ status: 'RECEIVED' });
    expect(receiveResponse.status).toBe(200);
    expect(receiveResponse.body.status).toBe('RECEIVED');

    const after = Number((await pool.query(
      'SELECT stock FROM products WHERE id=$1',
      [product.id]
    )).rows[0].stock);
    expect(after).toBe(before + 2);

    await pool.query('DELETE FROM supplier_orders WHERE id=$1', [orderResponse.body.id]);
    await pool.query('UPDATE products SET stock=$1 WHERE id=$2', [before, product.id]);
  });
});

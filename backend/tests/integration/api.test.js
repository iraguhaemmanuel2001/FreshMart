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
});

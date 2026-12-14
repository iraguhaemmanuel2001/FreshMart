const request = require('supertest');
const app = require('../../src/app');
const pool = require('../../src/db');

afterAll(async () => {
  await pool.end();
});

describe('FreshMart API integration', () => {
  test('health endpoint responds with database status', async () => {
    const response = await request(app).get('/api/health');
    expect([200, 503]).toContain(response.status);
    expect(response.body).toHaveProperty('status');
  });

  test('products endpoint returns an array when database is available', async () => {
    const response = await request(app).get('/api/products');
    if (response.status === 200) expect(Array.isArray(response.body)).toBe(true);
    else expect(response.status).toBe(500);
  });
});

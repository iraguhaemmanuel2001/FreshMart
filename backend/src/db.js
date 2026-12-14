const { Pool } = require('pg');

const pool = new Pool({
  connectionString: process.env.DATABASE_URL || 'postgres://freshmart:freshmart_dev_password@localhost:5432/freshmart',
  ssl: process.env.PGSSL === 'true' ? { rejectUnauthorized: false } : undefined
});

module.exports = pool;

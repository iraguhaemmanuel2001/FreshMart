const app = require('./app');
const migrate = require('./migrate');
const port = process.env.PORT || 5000;

migrate()
  .then(() => app.listen(port, '0.0.0.0', () => console.log(`FreshMart API listening on ${port}`)))
  .catch((error) => {
    console.error('Database migration failed:', error.message);
    process.exit(1);
  });

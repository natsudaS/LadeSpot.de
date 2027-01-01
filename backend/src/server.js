let config;
try {
  config = require('./config');
} catch (err) {
  console.error('Server kann nicht starten:', err.message);
  process.exit(1);
}

const { initDb } = require('./data/db');
initDb(config.dbPath);

const app = require('./app');
const { PORT } = require('./config');

app.listen(PORT, () => {
  console.log(`LadeSpot-API läuft auf http://localhost:${PORT}`);
});
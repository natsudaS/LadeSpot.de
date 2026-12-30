let config;
try {
  config = require('./config');
} catch (err) {
  console.error('Server kann nicht starten:', err.message);
  process.exit(1);
}

const app = require('./app');

app.listen(config.port, () => {
  console.log(`LadeSpot-API läuft auf http://localhost:${config.port}`);
});

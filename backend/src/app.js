const express = require('express');
const cors = require('cors');
const config = require('./config');
const stationsRouter = require('./routes/stations');

const app = express();

app.use(cors({ origin: config.corsOrigin }));
app.use(express.json({ limit: '100kb' }));

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok' });
});

app.use('/api/stations', stationsRouter);

// Unbekannte Routen → 404 als JSON
app.use((req, res) => {
  res.status(404).json({ error: 'Route nicht gefunden.' });
});

// Kaputtes JSON im Body → 400 statt 500
app.use((err, req, res, next) => {
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Ungültiges JSON im Request-Body.' });
  }
  return next(err);
});

module.exports = app;

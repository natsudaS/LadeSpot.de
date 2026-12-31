const express = require('express');
const cors = require('cors');
const config = require('./config');
const stationsRouter = require('./routes/stations');

const favoritesRouter = require('./routes/favorites');
const messagesRouter = require('./routes/messages');
const authRouter = require('./routes/auth');

const app = express();

app.use('/api/auth', authRouter);
app.use(cors({ origin: config.corsOrigin }));
app.use(express.json({ limit: '100kb' }));

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok' });
});

app.use('/api/auth', authRouter);
app.use('/api/stations', stationsRouter);
app.use('/api/favorites', favoritesRouter);
app.use('/api/messages', messagesRouter);

// Unbekannte Routen → 404 als JSON
app.use((req, res) => {
  res.status(404).json({ error: 'Route nicht gefunden.' });
});

// Zentraler Error-Handler: loggt den Fehler, antwortet mit 500 und ohne Stacktrace
app.use((err, req, res, next) => {
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Ungültiges JSON im Request-Body.' });
  }
  if (err.type === 'entity.too.large') {
    return res.status(413).json({ error: 'Request-Body ist zu groß (maximal 100 kb).' });
  }
  console.error(err);
  return res.status(500).json({ error: 'Interner Serverfehler.' });
});

module.exports = app;

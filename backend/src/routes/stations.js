const express = require('express');
const store = require('../data/repositories/stations');
const {
  validateStation,
  isValidCitySlug,
  isValidChargingType,
} = require('../validation/station');
const { requireAuth, optionalAuth } = require('../middleware/auth');
const { sendValidationError } = require('../validation/helpers');

const router = express.Router();

// :id akzeptiert "12" und "c-12"
function parseId(raw) {
  const match = /^(?:c-)?(\d+)$/.exec(String(raw));
  if (!match) return null;
  const id = Number(match[1]);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

// Antwortformat laut Plan 2.5: user_id wird nicht ausgeliefert, is_own pro Anfrage
function toPublic(station, viewerId) {
  const { user_id, ...rest } = station;
  return { ...rest, is_own: viewerId != null && user_id === viewerId };
}

// GET /api/stations – alle sichtbaren Säulen mit Filtern
router.get('/', optionalAuth, (req, res) => {
  const viewerId = req.user ? req.user.id : null;
  const { city, charging_type: chargingType, mine } = req.query;

  for (const [name, value] of Object.entries({ city, charging_type: chargingType, mine })) {
    if (value !== undefined && typeof value !== 'string') {
      return res.status(400).json({
        error: `Ungültiger Filter ${name}.`,
        details: [`Filter ${name} darf nur einmal vorkommen.`],
      });
    }
  }

  if (city !== undefined && city !== 'none' && !isValidCitySlug(city)) {
    return res.status(400).json({
      error: 'Ungültiger Filter city.',
      details: ['Filter city: gültiger Stadt-Slug oder "none".'],
    });
  }
  if (chargingType !== undefined && !isValidChargingType(chargingType)) {
    return res.status(400).json({
      error: 'Ungültiger Filter charging_type.',
      details: ['Filter charging_type: Normalladeeinrichtung oder Schnellladeeinrichtung.'],
    });
  }
  if (mine !== undefined && mine !== 'true') {
    return res.status(400).json({
      error: 'Ungültiger Filter mine.',
      details: ['Filter mine: nur "true" ist erlaubt.'],
    });
  }
  if (mine === 'true' && !req.user) {
    return res.status(401).json({ error: 'Für mine=true ist eine Anmeldung erforderlich.' });
  }

  const stations = store.findStations({
    viewerId,
    city,
    chargingType,
    mine: mine === 'true',
  });

  res.json(stations.map((station) => toPublic(station, viewerId)));
});

// GET /api/stations/:id – eine Säule
router.get('/:id', optionalAuth, (req, res) => {
  const viewerId = req.user ? req.user.id : null;
  const id = parseId(req.params.id);
  const station = id ? store.findStationById(id, viewerId) : undefined;

  if (!station) {
    return res.status(404).json({ error: 'Ladesäule nicht gefunden.' });
  }
  res.json(toPublic(station, viewerId));
});

// POST /api/stations – neue Säule anlegen
router.post('/', requireAuth, (req, res) => {
  const { errors, value } = validateStation(req.body);
  if (errors.length > 0) return sendValidationError(res, errors);

  const station = store.createStation(req.user.id, value);
  res.status(201).location(`/api/stations/${station.station_id}`).json(toPublic(station, req.user.id));
});

// PUT /api/stations/:id – Säule komplett ersetzen (nur Ersteller)
router.put('/:id', requireAuth, (req, res) => {
  const id = parseId(req.params.id);
  const existing = id ? store.findStationById(id, req.user.id) : undefined;

  if (!existing) {
    return res.status(404).json({ error: 'Ladesäule nicht gefunden.' });
  }
  if (existing.user_id !== req.user.id) {
    return res.status(403).json({ error: 'Nur der Ersteller darf diese Ladesäule ändern.' });
  }

  const { errors, value } = validateStation(req.body);
  if (errors.length > 0) return sendValidationError(res, errors);

  const station = store.updateStation(id, value);
  res.json(toPublic(station, req.user.id));
});

// DELETE /api/stations/:id – Säule löschen (nur Ersteller)
router.delete('/:id', requireAuth, (req, res) => {
  const id = parseId(req.params.id);
  const existing = id ? store.findStationById(id, req.user.id) : undefined;

  if (!existing) {
    return res.status(404).json({ error: 'Ladesäule nicht gefunden.' });
  }
  if (existing.user_id !== req.user.id) {
    return res.status(403).json({ error: 'Nur der Ersteller darf diese Ladesäule löschen.' });
  }

  store.deleteStation(id);
  res.status(204).end();
});

module.exports = router;

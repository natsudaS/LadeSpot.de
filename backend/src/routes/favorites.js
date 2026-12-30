const express = require('express');
const store = require('../store/memoryStore');
const { validateFavorite, isValidSource } = require('../validation/favorite');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

// Alle Favoriten-Routen brauchen einen Login.
router.use(requireAuth);

function parseCommunityStationId(stationId) {
  const match = /^c-(\d+)$/.exec(stationId);
  if (!match) return null;
  const id = Number(match[1]);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

function toPublic(favorite) {
  return {
    source: favorite.source,
    station_id: favorite.station_id,
    city_slug: favorite.city_slug,
    created_at: favorite.created_at,
  };
}

// GET /api/favorites – eigene Favoriten
router.get('/', (req, res) => {
  res.json(store.listFavorites(req.user.id).map(toPublic));
});

// POST /api/favorites – Favorit hinzufügen
router.post('/', (req, res) => {
  const { errors, value } = validateFavorite(req.body);
  if (errors.length > 0) {
    return res.status(400).json({ error: 'Ungültige Eingabe.', details: errors });
  }

  if (value.source === 'community') {
    const id = parseCommunityStationId(value.station_id);
    const station = id ? store.getStationById(id) : null;
    const visible = station && (!station.is_private || station.user_id === req.user.id);
    if (!visible) {
      return res.status(404).json({ error: 'Ladesäule nicht gefunden.' });
    }
    // station_id und city_slug kommen serverseitig aus der gespeicherten Säule.
    value.station_id = station.station_id;
    value.city_slug = station.city_slug;
  }

  if (store.findFavorite(req.user.id, value.source, value.station_id)) {
    return res.status(409).json({ error: 'Favorit existiert bereits.' });
  }

  const favorite = store.addFavorite(req.user.id, value);
  res.status(201).json(toPublic(favorite));
});

// DELETE /api/favorites – alle eigenen Favoriten löschen
router.delete('/', (req, res) => {
  store.clearFavorites(req.user.id);
  res.status(204).end();
});

// DELETE /api/favorites/:source/:stationId – einen Favoriten entfernen
router.delete('/:source/:stationId', (req, res) => {
  const { source, stationId } = req.params;
  if (!isValidSource(source)) {
    return res.status(400).json({
      error: 'Ungültige Eingabe.',
      details: ['Feld source: muss "bnetza" oder "community" sein.'],
    });
  }
  if (typeof stationId !== 'string' || stationId.trim().length < 1 || stationId.trim().length > 100) {
    return res.status(400).json({
      error: 'Ungültige Eingabe.',
      details: ['Feld stationId: Text mit 1–100 Zeichen.'],
    });
  }

  const removed = store.removeFavorite(req.user.id, source, stationId.trim());
  if (!removed) {
    return res.status(404).json({ error: 'Favorit nicht gefunden.' });
  }
  res.status(204).end();
});

module.exports = router;

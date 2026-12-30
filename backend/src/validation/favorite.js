const { isValidCitySlug } = require('./station');

const SOURCES = ['bnetza', 'community'];

// POST /favorites: {source: 'bnetza'|'community', station_id, city_slug}
function validateFavorite(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { errors: ['Der Request-Body muss ein JSON-Objekt sein.'], value: null };
  }

  const errors = [];
  const value = {};

  if (typeof body.source !== 'string' || !SOURCES.includes(body.source)) {
    errors.push('Feld source: Pflicht, "bnetza" oder "community".');
  } else {
    value.source = body.source;
  }

  if (typeof body.station_id !== 'string' || body.station_id.trim().length < 1 || body.station_id.trim().length > 100) {
    errors.push('Feld station_id: Pflicht, Text mit 1–100 Zeichen.');
  } else {
    value.station_id = body.station_id.trim();
  }

  if (body.city_slug === undefined || body.city_slug === null) {
    value.city_slug = null;
  } else if (!isValidCitySlug(body.city_slug)) {
    errors.push('Feld city_slug: optional, gültiger Stadt-Slug oder null.');
  } else {
    value.city_slug = body.city_slug;
  }

  if (errors.length > 0) return { errors, value: null };
  return { errors: [], value };
}

function isValidSource(source) {
  return typeof source === 'string' && SOURCES.includes(source);
}

module.exports = { SOURCES, validateFavorite, isValidSource };

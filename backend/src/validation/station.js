const cities = require('../data/cities.json');

const CONNECTOR_TYPES = [
  'AC Typ 2 Steckdose',
  'AC Typ 2 Fahrzeugkupplung',
  'DC Kupplung Combo',
  'CCS',
  'DC CHAdeMO',
  'AC Schuko',
];

const CHARGING_TYPES = ['Normalladeeinrichtung', 'Schnellladeeinrichtung'];

const CITY_SLUGS = new Set(cities.map((c) => c.slug));
const MAX_CITY_DISTANCE_KM = 25;

function isValidCitySlug(slug) {
  return typeof slug === 'string' && CITY_SLUGS.has(slug);
}

function isValidChargingType(type) {
  return typeof type === 'string' && CHARGING_TYPES.includes(type);
}

function distanceKm(lat1, lon1, lat2, lon2) {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

// Nächste Infranode-Stadt, wenn sie höchstens 25 km entfernt ist. Sonst null.
function nearestCitySlug(lat, lon) {
  let bestSlug = null;
  let bestDistance = Infinity;
  for (const city of cities) {
    const d = distanceKm(lat, lon, city.lat, city.lon);
    if (d < bestDistance) {
      bestDistance = d;
      bestSlug = city.slug;
    }
  }
  return bestDistance <= MAX_CITY_DISTANCE_KM ? bestSlug : null;
}

function validateStation(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { errors: ['Der Request-Body muss ein JSON-Objekt sein.'], value: null };
  }

  const errors = [];
  const value = {};

  // operator
  if (
    typeof body.operator !== 'string' ||
    body.operator.trim().length < 2 ||
    body.operator.trim().length > 100
  ) {
    errors.push('Feld operator: Pflicht, Text mit 2–100 Zeichen.');
  } else {
    value.operator = body.operator.trim();
  }

  // points
  if (!Number.isInteger(body.points) || body.points < 1 || body.points > 50) {
    errors.push('Feld points: Pflicht, ganze Zahl von 1 bis 50.');
  } else {
    value.points = body.points;
  }

  // connectors
  if (!Array.isArray(body.connectors) || body.connectors.length < 1 || body.connectors.length > 20) {
    errors.push('Feld connectors: Pflicht, Liste mit 1–20 Steckern.');
  } else {
    const connectors = [];
    body.connectors.forEach((connector, index) => {
      if (!connector || typeof connector !== 'object' || Array.isArray(connector)) {
        errors.push(`Feld connectors[${index}]: Objekt mit type und power_kw.`);
        return;
      }
      if (!CONNECTOR_TYPES.includes(connector.type)) {
        errors.push(
          `Feld connectors[${index}].type: muss einer dieser Typen sein: ${CONNECTOR_TYPES.join(', ')}.`
        );
        return;
      }
      if (
        typeof connector.power_kw !== 'number' ||
        !Number.isFinite(connector.power_kw) ||
        connector.power_kw <= 0 ||
        connector.power_kw > 400
      ) {
        errors.push(`Feld connectors[${index}].power_kw: Zahl größer 0 und höchstens 400.`);
        return;
      }
      connectors.push({ type: connector.type, power_kw: connector.power_kw });
    });
    value.connectors = connectors;
  }

  // lat / lon
  if (
    typeof body.lat !== 'number' ||
    !Number.isFinite(body.lat) ||
    body.lat < -90 ||
    body.lat > 90
  ) {
    errors.push('Feld lat: Pflicht, Zahl von -90 bis 90.');
  } else {
    value.lat = body.lat;
  }
  if (
    typeof body.lon !== 'number' ||
    !Number.isFinite(body.lon) ||
    body.lon < -180 ||
    body.lon > 180
  ) {
    errors.push('Feld lon: Pflicht, Zahl von -180 bis 180.');
  } else {
    value.lon = body.lon;
  }

  // post_code (optional)
  const rawPostCode = body.post_code;
  const postCode =
    typeof rawPostCode === 'string'
      ? rawPostCode.trim()
      : Number.isInteger(rawPostCode)
        ? String(rawPostCode)
        : null;
  if (rawPostCode === undefined || rawPostCode === null || postCode === '') {
    value.post_code = null;
  } else if (!/^\d{5}$/.test(postCode)) {
    errors.push('Feld post_code: optional, wenn angegeben genau 5 Ziffern.');
  } else {
    value.post_code = postCode;
  }

  // place (optional)
  if (body.place === undefined || body.place === null || body.place === '') {
    value.place = null;
  } else if (typeof body.place !== 'string' || body.place.trim().length > 100) {
    errors.push('Feld place: optional, Text mit höchstens 100 Zeichen.');
  } else {
    value.place = body.place.trim() || null;
  }

  // is_private (optional)
  if (body.is_private === undefined) {
    value.is_private = false;
  } else if (typeof body.is_private !== 'boolean') {
    errors.push('Feld is_private: optional, Boolean (true oder false).');
  } else {
    value.is_private = body.is_private;
  }

  // Berechnete Felder. Werte vom Client werden ignoriert.
  if (value.connectors && value.connectors.length > 0) {
    const sum = value.connectors.reduce((acc, c) => acc + c.power_kw, 0);
    value.power_kw = Math.round(sum * 1000) / 1000;
    value.charging_type = value.connectors.some((c) => c.power_kw > 22)
      ? 'Schnellladeeinrichtung'
      : 'Normalladeeinrichtung';
  }

  // city_slug: automatisch aus lat/lon bestimmt. Werte vom Client werden ignoriert.
  if (value.lat !== undefined && value.lon !== undefined) {
    value.city_slug = nearestCitySlug(value.lat, value.lon);
  } else {
    value.city_slug = null;
  }

  if (errors.length > 0) return { errors, value: null };
  return { errors: [], value };
}

module.exports = {
  CONNECTOR_TYPES,
  CHARGING_TYPES,
  validateStation,
  isValidCitySlug,
  isValidChargingType,
  nearestCitySlug,
};

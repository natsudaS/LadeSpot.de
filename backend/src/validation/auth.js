const { isValidCitySlug } = require('./station');

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// E-Mail: Pflicht, gültiges Format, max. 254 Zeichen, getrimmt und kleingeschrieben
function normalizeEmail(raw) {
  if (typeof raw !== 'string') return null;
  const email = raw.trim().toLowerCase();
  if (email.length === 0 || email.length > 254 || !EMAIL_RE.test(email)) return null;
  return email;
}

function validateRegister(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { errors: ['Der Request-Body muss ein JSON-Objekt sein.'], value: null };
  }

  const errors = [];
  const value = {};

  const email = normalizeEmail(body.email);
  if (!email) {
    errors.push('Feld email: Pflicht, gültiges E-Mail-Format, höchstens 254 Zeichen.');
  } else {
    value.email = email;
  }

  if (typeof body.password !== 'string' || body.password.length < 8 || body.password.length > 72) {
    errors.push('Feld password: Pflicht, 8–72 Zeichen.');
  } else {
    value.password = body.password;
  }

  // home_city: optional, gültiger Stadt-Slug oder null (leer = keine Heimatstadt)
  if (body.home_city === undefined || body.home_city === null || body.home_city === '') {
    value.home_city = null;
  } else if (!isValidCitySlug(body.home_city)) {
    errors.push('Feld home_city: optional, gültiger Stadt-Slug oder null.');
  } else {
    value.home_city = body.home_city;
  }

  if (errors.length > 0) return { errors, value: null };
  return { errors: [], value };
}

// Login: gleiche Regeln für die E-Mail; Passwort nur auf Vorhandensein prüfen
function validateLogin(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { errors: ['Der Request-Body muss ein JSON-Objekt sein.'], value: null };
  }

  const errors = [];
  const value = {};

  const email = normalizeEmail(body.email);
  if (!email) {
    errors.push('Feld email: Pflicht, gültiges E-Mail-Format, höchstens 254 Zeichen.');
  } else {
    value.email = email;
  }

  if (typeof body.password !== 'string' || body.password.length < 1 || body.password.length > 72) {
    errors.push('Feld password: Pflicht, 1–72 Zeichen.');
  } else {
    value.password = body.password;
  }

  if (errors.length > 0) return { errors, value: null };
  return { errors: [], value };
}

module.exports = { normalizeEmail, validateRegister, validateLogin };

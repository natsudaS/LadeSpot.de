function isPlainObject(val) {
  return val !== null && typeof val === 'object' && !Array.isArray(val);
}

function isValidEmail(email) {
  return typeof email === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function normalizeEmail(email) {
  if (typeof email !== 'string') return '';
  const value = email.trim().toLowerCase();
  return isValidEmail(value) && value.length <= 254 ? value : '';
}

function validateRegister(body) {
  const errors = [];
  const value = {};

  if (!isPlainObject(body)) {
    return { errors: ['Der Request-Body muss ein JSON-Objekt sein.'], value };
  }

  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  if (!email) {
    errors.push('E-Mail ist erforderlich.');
  } else if (email.length > 254 || !isValidEmail(email)) {
    errors.push('E-Mail ist ungültig.');
  }
  value.email = email;

  const password = typeof body.password === 'string' ? body.password : '';
  if (!password) {
    errors.push('Passwort ist erforderlich.');
  } else if (password.length < 8) {
    errors.push('Passwort muss mindestens 8 Zeichen lang sein.');
  } else if (password.length > 72) {
    errors.push('Passwort darf höchstens 72 Zeichen lang sein.');
  }
  value.password = password;

  const citySlug = typeof body.city_slug === 'string' ? body.city_slug.trim() : '';
  if (!citySlug) {
    errors.push('city_slug ist erforderlich.');
  } else if (citySlug.length > 100) {
    errors.push('city_slug ist zu lang.');
  }
  value.city_slug = citySlug;

  return { errors, value };
}

function validateLogin(body) {
  const errors = [];
  const value = {};

  if (!isPlainObject(body)) {
    return { errors: ['Der Request-Body muss ein JSON-Objekt sein.'], value };
  }

  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  if (!email) {
    errors.push('E-Mail ist erforderlich.');
  } else if (!isValidEmail(email)) {
    errors.push('E-Mail ist ungültig.');
  }
  value.email = email;

  const password = typeof body.password === 'string' ? body.password : '';
  if (!password) {
    errors.push('Passwort ist erforderlich.');
  }
  value.password = password;

  return { errors, value };
}

module.exports = { validateRegister, validateLogin, normalizeEmail };
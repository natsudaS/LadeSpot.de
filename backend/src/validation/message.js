const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// POST /messages: {name, email, message}
function validateMessage(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { errors: ['Der Request-Body muss ein JSON-Objekt sein.'], value: null };
  }

  const errors = [];
  const value = {};

  const name = typeof body.name === 'string' ? body.name.trim() : '';
  if (name.length < 2 || name.length > 100) {
    errors.push('Feld name: Pflicht, Text mit 2–100 Zeichen.');
  } else {
    value.name = name;
  }

  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  if (email.length === 0 || email.length > 254 || !EMAIL_RE.test(email)) {
    errors.push('Feld email: Pflicht, gültiges E-Mail-Format, höchstens 254 Zeichen.');
  } else {
    value.email = email;
  }

  const message = typeof body.message === 'string' ? body.message.trim() : '';
  if (message.length < 10 || message.length > 2000) {
    errors.push('Feld message: Pflicht, Text mit 10–2000 Zeichen.');
  } else {
    value.message = message;
  }

  if (errors.length > 0) return { errors, value: null };
  return { errors: [], value };
}

module.exports = { validateMessage };

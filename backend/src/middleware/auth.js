const jwt = require('jsonwebtoken');
const config = require('../config');

function readUser(req) {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) return null;
  const token = header.slice(7).trim();
  if (!token) return null;
  try {
    const payload = jwt.verify(token, config.jwtSecret);
    const id = payload.sub ?? payload.id;
    if (id === undefined || id === null) return null;
    return { id, email: payload.email };
  } catch (err) {
    return null;
  }
}

// Pflicht-Login: fehlt oder ungültig → 401
function requireAuth(req, res, next) {
  const user = readUser(req);
  if (!user) {
    return res.status(401).json({ error: 'Anmeldung erforderlich. Bitte gültiges Token senden.' });
  }
  req.user = user;
  next();
}

// Optionaler Login: ohne gültiges Token geht es anonym weiter
function optionalAuth(req, res, next) {
  const user = readUser(req);
  if (user) req.user = user;
  next();
}

module.exports = { requireAuth, optionalAuth };

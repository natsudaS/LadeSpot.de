const express = require('express');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const config = require('../config');
const store = require('../data/repositories/users');
const { validateRegister, validateLogin } = require('../validation/auth');
const { sendValidationError } = require('../validation/helpers');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

function toPublicUser(user) {
  return { id: user.id, email: user.email, city_slug: user.city_slug ?? null };
}

// POST /api/auth/register
router.post('/register', async (req, res) => {
  const { errors, value } = validateRegister(req.body);
  if (errors.length > 0) return sendValidationError(res, errors);

  if (store.findUserByEmail(value.email)) {
    return res.status(409).json({ error: 'Diese E-Mail ist bereits registriert.' });
  }

  const passwordHash = await bcrypt.hash(value.password, config.bcryptRounds);
  const user = store.createUser(value.email, passwordHash, value.city_slug);

  res.status(201).json({ user: toPublicUser(user) });
});

// POST /api/auth/login
router.post('/login', async (req, res) => {
  const { errors, value } = validateLogin(req.body);
  if (errors.length > 0) return sendValidationError(res, errors);

  const falsch = { error: 'E-Mail oder Passwort falsch.' };
  const user = store.findUserByEmail(value.email);
  if (!user) return res.status(401).json(falsch);

  const ok = await bcrypt.compare(value.password, user.password_hash);
  if (!ok) return res.status(401).json(falsch);

  const token = jwt.sign({ sub: user.id, email: user.email }, config.jwtSecret, {
    expiresIn: config.jwtExpiresIn,
  });
  res.json({ token, user: toPublicUser(user) });
});

// GET /api/auth/me
router.get('/me', requireAuth, (req, res) => {
  const user = store.findUserById(req.user.id);
  if (!user) {
    return res.status(401).json({ error: 'Anmeldung ungültig. Bitte neu anmelden.' });
  }
  res.json({ user: toPublicUser(user) });
});

module.exports = router;
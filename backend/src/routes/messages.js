const express = require('express');
const store = require('../store/memoryStore');
const { validateMessage } = require('../validation/message');

const router = express.Router();

// POST /api/messages – Kontaktnachricht speichern (ohne Login)
router.post('/', (req, res) => {
  const { errors, value } = validateMessage(req.body);
  if (errors.length > 0) {
    return res.status(400).json({ error: 'Ungültige Eingabe.', details: errors });
  }

  const message = store.createMessage(value);
  res.status(201).json(message);
});

module.exports = router;

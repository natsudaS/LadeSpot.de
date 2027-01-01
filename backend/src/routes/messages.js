const express = require('express');
const store = require('../data/repositories/messages');
const { validateMessage } = require('../validation/message');
const { sendValidationError } = require('../validation/helpers');

const router = express.Router();

// POST /api/messages – Kontaktnachricht speichern (ohne Login)
router.post('/', (req, res) => {
  const { errors, value } = validateMessage(req.body);
  if (errors.length > 0) return sendValidationError(res, errors);

  const message = store.createMessage(value);
  res.status(201).json(message);
});

module.exports = router;

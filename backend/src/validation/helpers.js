// Gemeinsame Antwort für Validierungsfehler (Status 400)
function sendValidationError(res, errors) {
  return res.status(400).json({ error: 'Ungültige Eingabe.', details: errors });
}



module.exports = { sendValidationError };

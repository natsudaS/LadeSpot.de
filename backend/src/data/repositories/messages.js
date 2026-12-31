const { getDb } = require('../db');

function createMessage({ name, email, message }) {
  const info = getDb()
    .prepare('INSERT INTO messages (name, email, message) VALUES (?, ?, ?)')
    .run(name, email, message);
  return getDb()
    .prepare('SELECT id, created_at FROM messages WHERE id = ?')
    .get(info.lastInsertRowid);
}

module.exports = { createMessage };
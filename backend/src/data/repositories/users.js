const { getDb } = require('../db');

function createUser(email, passwordHash, citySlug) {
  const db = getDb();
  const info = db.prepare(
    'INSERT INTO users (email, password_hash, city_slug) VALUES (?, ?, ?)'
  ).run(email, passwordHash, citySlug);
  return { id: info.lastInsertRowid, email, city_slug: citySlug };
}

function findUserByEmail(email) {
  return getDb()
    .prepare('SELECT id, email, password_hash, city_slug FROM users WHERE email = ?')
    .get(email);
}

function findUserById(id) {
  return getDb()
    .prepare('SELECT id, email, city_slug FROM users WHERE id = ?')
    .get(id);
}

module.exports = { createUser, findUserByEmail, findUserById };
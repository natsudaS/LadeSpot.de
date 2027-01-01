const { getDb } = require('../db');

function listFavorites(userId) {
  return getDb()
    .prepare('SELECT source, station_id, city_slug, created_at FROM favorites WHERE user_id = ?')
    .all(userId);
}

function findFavorite(userId, source, stationId) {
  return getDb()
    .prepare(
      'SELECT source, station_id, city_slug, created_at FROM favorites WHERE user_id = ? AND source = ? AND station_id = ?'
    )
    .get(userId, source, stationId);
}

function addFavorite(userId, { source, station_id, city_slug }) {
  const db = getDb();
  db.prepare(`
    INSERT INTO favorites (user_id, source, station_id, city_slug)
    VALUES (?, ?, ?, ?)
  `).run(userId, source, station_id, city_slug ?? null);
  return db
    .prepare(
      'SELECT source, station_id, city_slug, created_at FROM favorites WHERE user_id = ? AND source = ? AND station_id = ?'
    )
    .get(userId, source, station_id);
}

function removeFavorite(userId, source, stationId) {
  const info = getDb()
    .prepare('DELETE FROM favorites WHERE user_id = ? AND source = ? AND station_id = ?')
    .run(userId, source, stationId);
  return info.changes > 0;
}

function clearFavorites(userId) {
  getDb().prepare('DELETE FROM favorites WHERE user_id = ?').run(userId);
}

module.exports = { listFavorites, findFavorite, addFavorite, removeFavorite, clearFavorites };

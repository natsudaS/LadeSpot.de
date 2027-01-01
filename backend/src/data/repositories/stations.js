const { getDb } = require('../db');

function rowToStation(row, connectors) {
  if (!row) return undefined;
  return {
    id: row.id,
    user_id: row.user_id,
    station_id: `c-${row.id}`,
    source: 'community',
    operator: row.operator,
    power_kw: row.power_kw,
    charging_type: row.charging_type,
    points: row.points,
    post_code: row.post_code,
    place: row.place,
    city_slug: row.city_slug,
    lat: row.lat,
    lon: row.lon,
    is_private: Boolean(row.is_private),
    created_at: row.created_at,
    updated_at: row.updated_at,
    connectors: connectors || []
  };
}

function getConnectorsFor(stationId) {
  return getDb()
    .prepare('SELECT type, power_kw FROM connectors WHERE station_id = ?')
    .all(stationId);
}

function createStation(userId, data) {
  const db = getDb();
  const tx = db.transaction(() => {
    const info = db.prepare(`
      INSERT INTO stations
        (user_id, operator, power_kw, charging_type, points,
         post_code, place, city_slug, lat, lon, is_private)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      userId, data.operator, data.power_kw, data.charging_type, data.points,
      data.post_code ?? null, data.place ?? null, data.city_slug ?? null,
      data.lat, data.lon, data.is_private ? 1 : 0
    );
    const stationId = info.lastInsertRowid;

    const insertConnector = db.prepare(
      'INSERT INTO connectors (station_id, type, power_kw) VALUES (?, ?, ?)'
    );
    for (const c of data.connectors) {
      insertConnector.run(stationId, c.type, c.power_kw);
    }

    const row = db.prepare('SELECT * FROM stations WHERE id = ?').get(stationId);
    return rowToStation(row, getConnectorsFor(stationId));
  });
  return tx();
}

function findStations({ viewerId = null, city, chargingType, mine } = {}) {
  const db = getDb();
  const where = ['(is_private = 0 OR user_id = ?)'];
  const params = [viewerId ?? -1];

  if (city === 'none') {
    where.push('city_slug IS NULL');
  } else if (city) {
    where.push('city_slug = ?');
    params.push(city);
  }
  if (chargingType) {
    where.push('charging_type = ?');
    params.push(chargingType);
  }
  if (mine) {
    where.push('user_id = ?');
    params.push(viewerId ?? -1);
  }

  const rows = db.prepare(`SELECT * FROM stations WHERE ${where.join(' AND ')} ORDER BY id DESC`).all(...params);
  return rows.map((r) => rowToStation(r, getConnectorsFor(r.id)));
}

function findStationById(id, viewerId = null) {
  const db = getDb();
  const row = db.prepare('SELECT * FROM stations WHERE id = ?').get(id);
  if (!row) return undefined;
  if (row.is_private && row.user_id !== viewerId) return undefined;
  return rowToStation(row, getConnectorsFor(row.id));
}

function getStationOwner(id) {
  const row = getDb().prepare('SELECT user_id FROM stations WHERE id = ?').get(id);
  return row ? row.user_id : undefined;
}

function updateStation(id, data) {
  const db = getDb();
  const tx = db.transaction(() => {
    db.prepare(`
      UPDATE stations SET
        operator = ?, power_kw = ?, charging_type = ?, points = ?,
        post_code = ?, place = ?, city_slug = ?, lat = ?, lon = ?,
        is_private = ?, updated_at = datetime('now')
      WHERE id = ?
    `).run(
      data.operator, data.power_kw, data.charging_type, data.points,
      data.post_code ?? null, data.place ?? null, data.city_slug ?? null,
      data.lat, data.lon, data.is_private ? 1 : 0, id
    );

    db.prepare('DELETE FROM connectors WHERE station_id = ?').run(id);
    const insertConnector = db.prepare(
      'INSERT INTO connectors (station_id, type, power_kw) VALUES (?, ?, ?)'
    );
    for (const c of data.connectors) {
      insertConnector.run(id, c.type, c.power_kw);
    }

    const row = db.prepare('SELECT * FROM stations WHERE id = ?').get(id);
    return rowToStation(row, getConnectorsFor(id));
  });
  return tx();
}

function deleteStation(id) {
  const db = getDb();
  const tx = db.transaction(() => {
    db.prepare("DELETE FROM favorites WHERE source = 'community' AND station_id = ?").run(`c-${id}`);
    const info = db.prepare('DELETE FROM stations WHERE id = ?').run(id);
    return info.changes > 0;
  });
  return tx();
}

module.exports = {
  createStation, findStations, findStationById,
  getStationOwner, updateStation, deleteStation
};
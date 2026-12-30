// In-Memory-Speicher für Ladesäulen und User.
// Übergangslösung, bis Sabinas DB-Modul (Aufgabe 3) fertig ist.
// Die Daten liegen nur im Arbeitsspeicher und sind nach einem Neustart weg.

let stations = [];
let nextId = 1;

let users = [];
let nextUserId = 1;

function now() {
  return new Date().toISOString();
}

function copy(station) {
  return station ? { ...station, connectors: station.connectors.map((c) => ({ ...c })) } : null;
}

function listStations() {
  return stations.map(copy);
}

function getStationById(id) {
  return copy(stations.find((s) => s.id === Number(id)));
}

function createStation(data) {
  const id = nextId++;
  const station = {
    station_id: `c-${id}`,
    id,
    source: 'community',
    ...data,
    status: 'Community-Meldung',
    created_at: now(),
    updated_at: now(),
  };
  stations.push(station);
  return copy(station);
}

function replaceStation(id, data) {
  const index = stations.findIndex((s) => s.id === Number(id));
  if (index === -1) return null;
  const old = stations[index];
  const station = {
    station_id: old.station_id,
    id: old.id,
    source: old.source,
    ...data,
    status: 'Community-Meldung',
    created_at: old.created_at,
    updated_at: now(),
  };
  stations[index] = station;
  return copy(station);
}

function deleteStation(id) {
  const index = stations.findIndex((s) => s.id === Number(id));
  if (index === -1) return false;
  stations.splice(index, 1);
  return true;
}

function resetStations() {
  stations = [];
  nextId = 1;
}

function findUserByEmail(email) {
  const user = users.find((u) => u.email === email);
  return user ? { ...user } : null;
}

function findUserById(id) {
  const user = users.find((u) => u.id === Number(id));
  return user ? { ...user } : null;
}

function createUser(data) {
  const id = nextUserId++;
  const user = {
    id,
    ...data,
    created_at: now(),
  };
  users.push(user);
  return { ...user };
}

function resetUsers() {
  users = [];
  nextUserId = 1;
}

module.exports = {
  listStations,
  getStationById,
  createStation,
  replaceStation,
  deleteStation,
  resetStations,
  findUserByEmail,
  findUserById,
  createUser,
  resetUsers,
};

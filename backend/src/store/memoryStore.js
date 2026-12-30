// In-Memory-Speicher für Ladesäulen und User.
// Übergangslösung, bis Sabinas DB-Modul (Aufgabe 3) fertig ist.
// Die Daten liegen nur im Arbeitsspeicher und sind nach einem Neustart weg.

let stations = [];
let nextId = 1;

let favorites = [];

let messages = [];
let nextMessageId = 1;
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
  const station = stations[index];
  stations.splice(index, 1);
  // Favoriten der gelöschten Community-Säule mit entfernen.
  favorites = favorites.filter(
    (f) => !(f.source === 'community' && f.station_id === station.station_id)
  );
  return true;
}

function resetStations() {
  stations = [];
  nextId = 1;
}

function copyFavorite(favorite) {
  return favorite ? { ...favorite } : null;
}

function listFavorites(userId) {
  return favorites.filter((f) => f.user_id === Number(userId)).map(copyFavorite);
}

function findFavorite(userId, source, stationId) {
  const favorite = favorites.find(
    (f) => f.user_id === Number(userId) && f.source === source && f.station_id === stationId
  );
  return copyFavorite(favorite);
}

function addFavorite(userId, data) {
  const favorite = {
    user_id: Number(userId),
    source: data.source,
    station_id: data.station_id,
    city_slug: data.city_slug ?? null,
    created_at: now(),
  };
  favorites.push(favorite);
  return copyFavorite(favorite);
}

function removeFavorite(userId, source, stationId) {
  const index = favorites.findIndex(
    (f) => f.user_id === Number(userId) && f.source === source && f.station_id === stationId
  );
  if (index === -1) return false;
  favorites.splice(index, 1);
  return true;
}

function clearFavorites(userId) {
  const before = favorites.length;
  favorites = favorites.filter((f) => f.user_id !== Number(userId));
  return before - favorites.length;
}

function resetFavorites() {
  favorites = [];
}

function createMessage(data) {
  const id = nextMessageId++;
  const message = {
    id,
    name: data.name,
    email: data.email,
    message: data.message,
    created_at: now(),
  };
  messages.push(message);
  return { id: message.id, created_at: message.created_at };
}

function listMessages() {
  return messages.map((m) => ({ ...m }));
}

function resetMessages() {
  messages = [];
  nextMessageId = 1;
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
  listFavorites,
  findFavorite,
  addFavorite,
  removeFavorite,
  clearFavorites,
  resetFavorites,
  createMessage,
  listMessages,
  resetMessages,
  findUserByEmail,
  findUserById,
  createUser,
  resetUsers,
};

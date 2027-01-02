require('dotenv').config();
const bcrypt = require('bcrypt');
const { initDb, closeDb } = require('./db');
const users = require('./repositories/users');
const stations = require('./repositories/stations');

const db = initDb();

const DEMO_EMAIL = 'demo@ladespot.de';
const DEMO_PASSWORD = 'demo12345';
const DEMO_CITY = 'berlin';

let demoUser = users.findUserByEmail(DEMO_EMAIL);
if (!demoUser) {
  const hash = bcrypt.hashSync(DEMO_PASSWORD, Number(process.env.BCRYPT_ROUNDS || 10));
  const created = users.createUser(DEMO_EMAIL, hash, DEMO_CITY);
  demoUser = { id: created.id, email: created.email, city_slug: created.city_slug };
}

// Idempotent: alte Stationen dieses Users löschen
for (const s of stations.findStations({ viewerId: demoUser.id, mine: true })) {
  stations.deleteStation(s.id);
}

const demoStations = [
  {
    operator: 'Testlader Berlin Mitte', points: 2,
    post_code: '10115', place: 'Berlin', city_slug: 'berlin',
    lat: 52.5320, lon: 13.3840, is_private: false,
    connectors: [
      { type: 'AC Typ 2 Steckdose', power_kw: 22 },
      { type: 'AC Typ 2 Steckdose', power_kw: 22 }
    ]
  },
  {
    operator: 'Testlader Schnell', points: 1,
    post_code: '20095', place: 'Hamburg', city_slug: 'hamburg',
    lat: 53.5511, lon: 9.9937, is_private: false,
    connectors: [{ type: 'CCS', power_kw: 150 }]
  },
  {
    operator: 'Testlader Privat', points: 1,
    post_code: '13599', place: 'Berlin', city_slug: 'berlin',
    lat: 52.5406, lon: 13.2183, is_private: true,
    connectors: [{ type: 'AC Typ 2 Steckdose', power_kw: 11 }]
  },
  {
    // Außerhalb der 84 Städte → city_slug = null
    operator: 'Landladesäule Neuruppin', points: 1,
    post_code: '16816', place: 'Neuruppin', city_slug: null,
    lat: 52.9230, lon: 12.8000, is_private: false,
    connectors: [{ type: 'AC Typ 2 Steckdose', power_kw: 11 }]
  }

  {
    // Außerhalb der 84 deutschen Städte (Ausland) → city_slug = null
    operator: 'Laadpaal Amsterdam Centraal', points: 2,
    post_code: null, place: 'Amsterdam', city_slug: null,
    lat: 52.3791, lon: 4.9003, is_private: false,
    connectors: [
      { type: 'AC Typ 2 Steckdose', power_kw: 11 },
      { type: 'CCS', power_kw: 50 }
    ]
  }

];

const ids = [];
for (const s of demoStations) {
  const power_kw = s.connectors.reduce((sum, c) => sum + c.power_kw, 0);
  const charging_type = s.connectors.some((c) => c.power_kw > 22)
    ? 'Schnellladeeinrichtung'
    : 'Normalladeeinrichtung';
  const created = stations.createStation(demoUser.id, { ...s, power_kw, charging_type });
  ids.push(created.id);
}

console.log(`Seed erfolgreich!`);
console.log(`Demo-Login: ${DEMO_EMAIL} / ${DEMO_PASSWORD}`);
console.log(`Angelegte Station-IDs: ${ids.join(', ')}`);
closeDb();
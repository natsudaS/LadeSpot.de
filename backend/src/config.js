const path = require('path');
const dotenv = require('dotenv');

dotenv.config({ path: path.resolve(__dirname, '..', '.env') });

function requireEnv(name) {
  const value = process.env[name];
  if (!value || value.trim() === '') {
    throw new Error(
      `Umgebungsvariable ${name} fehlt. Bitte .env aus .env.example erstellen und ${name} setzen.`
    );
  }
  return value;
}

const config = {
  port: Number(process.env.PORT || 3000),
  dbPath: process.env.DB_PATH || './data/ladespot.db',
  jwtSecret: requireEnv('JWT_SECRET'),
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '2h',
  bcryptRounds: Number(process.env.BCRYPT_ROUNDS || 10),
  corsOrigin: process.env.CORS_ORIGIN || 'http://localhost:8000',
};

module.exports = config;

require('dotenv').config();

module.exports = {
  PORT: Number(process.env.PORT) || 3000,
  DB_PATH: process.env.DB_PATH || './data/ladespot.db',
  JWT_SECRET: process.env.JWT_SECRET,
  JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN || '2h',
  BCRYPT_ROUNDS: Number(process.env.BCRYPT_ROUNDS || 10),
  CORS_ORIGIN: process.env.CORS_ORIGIN || 'http://localhost:8000'
};
// Anmeldung mit den MySQL-Benutzern aus db/init/02_users.sql.
// Jede Sitzung hat einen eigenen Verbindungspool mit den Zugangsdaten des Benutzers.
// So gelten die Rechte aus der Datenbank (protokoll nur lesen) und die Trigger
// tragen den richtigen SQL-User in die Tabelle protokoll ein.
// Sitzungen liegen nur im Speicher: Nach einem Neustart des Backends meldet man sich neu an.

import crypto from 'node:crypto';
import mysql from 'mysql2/promise';

const IDLE_MS = Number(process.env.SESSION_IDLE_MINUTES ?? 480) * 60_000;

/** @typedef {{ user: string, pool: import('mysql2/promise').Pool, lastSeen: number }} Session */

/** @type {Map<string, Session>} */
const sessions = new Map();

export const dbConfig = () => ({
  host: process.env.DB_HOST ?? 'db',
  port: Number(process.env.DB_PORT ?? 3306),
  database: process.env.DB_DATABASE ?? 'ftirent',
  // MySQL 8.4 (caching_sha2_password) braucht fuer die erste Anmeldung eines Benutzers TLS.
  // Der Server erzeugt sein Zertifikat selbst; die Verbindung laeuft nur im internen Docker-Netz.
  ssl: process.env.DB_SSL === 'false' ? undefined : { rejectUnauthorized: false },
});

const allowedUser = new RegExp(process.env.ALLOWED_USER_PATTERN ?? '^fti_[a-z0-9_]+$');

/**
 * Prueft die Zugangsdaten gegen MySQL und legt eine Sitzung an.
 * @returns {Promise<{ token: string, user: string } | null>} null bei falschen Zugangsdaten
 */
export async function login(user, password) {
  if (typeof user !== 'string' || typeof password !== 'string') return null;
  if (!allowedUser.test(user) || user.length > 32 || password.length > 200) return null;
  const pool = mysql.createPool({
    ...dbConfig(),
    user,
    password,
    connectionLimit: 3,
    dateStrings: true,
    decimalNumbers: true,
    timezone: 'Z',
  });
  try {
    await pool.query('SELECT 1');
  } catch (err) {
    await pool.end().catch(() => {});
    if (err?.code === 'ER_ACCESS_DENIED_ERROR' || err?.code === 'ER_DBACCESS_DENIED_ERROR') return null;
    throw err;
  }
  const token = crypto.randomBytes(32).toString('base64url');
  sessions.set(token, { user, pool, lastSeen: Date.now() });
  return { token, user };
}

/** @returns {Session | undefined} */
export function get(token) {
  if (!token) return undefined;
  const s = sessions.get(token);
  if (!s) return undefined;
  if (Date.now() - s.lastSeen > IDLE_MS) {
    logout(token);
    return undefined;
  }
  s.lastSeen = Date.now();
  return s;
}

export function logout(token) {
  const s = sessions.get(token);
  if (!s) return;
  sessions.delete(token);
  s.pool.end().catch(() => {});
}

export function count() {
  return sessions.size;
}

// Abgelaufene Sitzungen regelmaessig aufraeumen (Pools schliessen)
setInterval(() => {
  for (const [token, s] of sessions) if (Date.now() - s.lastSeen > IDLE_MS) logout(token);
}, 60_000).unref();

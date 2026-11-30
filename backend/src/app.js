import express from 'express';
import cookieParser from 'cookie-parser';
import { rateLimit } from 'express-rate-limit';
import { entities, entityByName } from './entities.js';
import { validate, ValidationError } from './validate.js';
import { withVersion } from './version.js';
import * as presence from './presence.js';
import * as sessions from './sessions.js';

const COOKIE = 'ftirent_session';

class HttpError extends Error {
  constructor(status, message, errors, extra) {
    super(message);
    this.status = status;
    this.errors = errors;
    this.extra = extra;
  }
}

const q = (name) => '`' + name.replace(/`/g, '') + '`';

export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  // Anzahl der Proxys vor dem Backend (lokal: nginx = 1, VPS: Caddy + nginx = 2), fuer die Client-IP im Rate-Limit
  app.set('trust proxy', Number(process.env.TRUST_PROXY ?? 1));
  app.use(express.json({ limit: '100kb' }));
  app.use(cookieParser());

  const cookieOptions = {
    httpOnly: true,
    sameSite: 'strict',
    secure: process.env.COOKIE_SECURE === 'true',
    path: '/api',
  };

  app.get('/api/health', (_req, res) => res.json({ ok: true }));

  // ---------------------------------------------------------------- Anmeldung
  const loginLimiter = rateLimit({
    windowMs: 15 * 60_000,
    limit: Number(process.env.LOGIN_RATE_LIMIT ?? 20),
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: { message: 'Zu viele Anmeldeversuche. Bitte in 15 Minuten erneut versuchen.' },
  });

  app.post('/api/auth/login', loginLimiter, async (req, res, next) => {
    try {
      const { username, password } = req.body ?? {};
      const result = await sessions.login(username, password);
      if (!result) throw new HttpError(401, 'Benutzername oder Passwort ist falsch.');
      res.cookie(COOKIE, result.token, cookieOptions);
      res.json({ user: result.user });
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/auth/logout', (req, res) => {
    sessions.logout(req.cookies?.[COOKIE]);
    res.clearCookie(COOKIE, cookieOptions);
    res.status(204).end();
  });

  // Alles weitere nur mit gueltiger Sitzung
  app.use('/api', (req, _res, next) => {
    const s = sessions.get(req.cookies?.[COOKIE]);
    if (!s) return next(new HttpError(401, 'Bitte anmelden.'));
    req.session = s;
    next();
  });

  app.get('/api/auth/me', (req, res) => res.json({ user: req.session.user }));

  app.get('/api/meta', (_req, res) =>
    res.json(
      entities.map(({ name, label, plural, group, fields }) => ({ name, label, plural, group, fields })),
    ),
  );

  // ---------------------------------------------------------------- Uebersicht
  app.get('/api/stats', async (req, res, next) => {
    try {
      const db = req.session.pool;
      const [[counts]] = await db.query(`
        SELECT
          (SELECT COUNT(*) FROM kunde WHERE deleted = 0) AS kunden,
          (SELECT COUNT(*) FROM fahrzeug WHERE deleted = 0) AS fahrzeuge,
          (SELECT COUNT(*) FROM fahrzeug WHERE deleted = 0 AND werkstatt = 1) AS werkstatt,
          (SELECT COUNT(*) FROM vermietung WHERE deleted = 0 AND NOW() BETWEEN von AND bis) AS aktiv,
          (SELECT COUNT(*) FROM vermietung WHERE deleted = 0 AND von > NOW()) AS geplant`);
      const [laufend] = await db.query(`
        SELECT v.id, v.von, v.bis,
               CONCAT(k.nachname, ', ', k.vorname) AS kunde,
               CONCAT(f.kennzeichen, ' (', COALESCE(ma.bezeichnung, ''), ' ', COALESCE(mo.bezeichnung, ''), ')') AS fahrzeug,
               f.tagespreis
        FROM vermietung v
        JOIN kunde k ON k.id = v.kunde_id
        JOIN fahrzeug f ON f.id = v.fahrzeug_id
        LEFT JOIN modell mo ON mo.id = f.modell_id
        LEFT JOIN marke ma ON ma.id = mo.marke_id
        WHERE v.deleted = 0 AND v.bis >= NOW()
        ORDER BY v.von
        LIMIT 20`);
      res.json({ ...counts, naechste: laufend });
    } catch (err) {
      next(err);
    }
  });

  // ---------------------------------------------------------------- Protokoll (nur lesen)
  app.get('/api/protokoll', async (req, res, next) => {
    try {
      const limit = Math.min(Math.max(Number(req.query.limit) || 500, 1), 5000);
      const [rows] = await req.session.pool.query(
        'SELECT id, tabelle, art, zeitpunkt, sql_user FROM protokoll ORDER BY id DESC LIMIT ?',
        [limit],
      );
      res.json(rows);
    } catch (err) {
      next(err);
    }
  });

  // ---------------------------------------------------------------- Fachtabellen (generisch)
  const entityParam = (req) => {
    const e = entityByName.get(req.params.entity);
    if (!e) throw new HttpError(404, 'Unbekannte Tabelle.');
    return e;
  };
  const idParam = (req) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) throw new HttpError(404, 'Datensatz nicht gefunden.');
    return id;
  };
  const columns = (e) => ['t.id', ...e.fields.map((f) => 't.' + q(f.name)), 't.deleted'].join(', ');

  async function findOne(db, e, id) {
    const [rows] = await db.query(`SELECT ${columns(e)} FROM ${q(e.name)} t WHERE t.id = ?`, [id]);
    if (!rows.length) throw new HttpError(404, 'Datensatz nicht gefunden.');
    return withVersion(e, rows[0]);
  }

  /**
   * Fuehrt eine Aenderung an genau einem Datensatz aus, nachdem er gesperrt (SELECT ... FOR UPDATE)
   * und seine Version geprueft wurde. Hat jemand den Datensatz seit dem Oeffnen geaendert
   * (anderer Benutzer, anderer Tab oder dieselbe Person), gibt es HTTP 409 statt zu ueberschreiben.
   * @param {string|undefined} expected Version, die der Client beim Oeffnen bekommen hat
   * @param {(conn: import('mysql2/promise').PoolConnection, row: Record<string, any>) => Promise<void>} change
   * @param {string} art Art der Aenderung fuer "zuletzt geaendert von"
   */
  async function changeLocked(req, e, id, expected, change, art) {
    const pool = req.session.pool;
    if (typeof expected !== 'string' || !expected)
      throw new HttpError(428, 'Die Version des Datensatzes fehlt. Bitte die Seite neu laden.');
    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();
      const [rows] = await conn.query(`SELECT ${columns(e)} FROM ${q(e.name)} t WHERE t.id = ? FOR UPDATE`, [id]);
      if (!rows.length) throw new HttpError(404, 'Datensatz nicht gefunden.');
      const current = withVersion(e, rows[0]);
      if (current._version !== expected)
        throw new HttpError(
          409,
          'Der Datensatz wurde inzwischen geändert (von einem anderen Benutzer oder in einem anderen Fenster). ' +
            'Deine Änderungen wurden nicht gespeichert. Bitte neu laden und erneut bearbeiten.',
          undefined,
          { conflict: true, current, lastChange: presence.lastChange(e.name, id) },
        );
      await change(conn, current);
      await conn.commit();
      presence.recordChange(e.name, id, req.session.user, art);
    } catch (err) {
      await conn.rollback().catch(() => {});
      throw err;
    } finally {
      conn.release();
    }
  }

  // Liste; ?deleted=1 zeigt nur geloeschte, ?deleted=all alle
  app.get('/api/e/:entity', async (req, res, next) => {
    try {
      const e = entityParam(req);
      const where = req.query.deleted === 'all' ? '' : req.query.deleted === '1' ? 'WHERE t.deleted = 1' : 'WHERE t.deleted = 0';
      const [rows] = await req.session.pool.query(
        `SELECT ${columns(e)} FROM ${q(e.name)} t ${where} ORDER BY ${e.orderBy}, t.id LIMIT 10000`,
      );
      res.json(rows.map((r) => withVersion(e, r)));
    } catch (err) {
      next(err);
    }
  });

  // Auswahllisten fuer Fremdschluessel (inkl. geloeschter, damit alte Verweise lesbar bleiben)
  app.get('/api/e/:entity/options', async (req, res, next) => {
    try {
      const e = entityParam(req);
      const [rows] = await req.session.pool.query(
        `SELECT t.id, ${e.labelSql} AS label, t.deleted FROM ${q(e.name)} t ${e.labelJoin ?? ''} ORDER BY label, t.id`,
      );
      res.json(rows);
    } catch (err) {
      next(err);
    }
  });

  app.get('/api/e/:entity/:id', async (req, res, next) => {
    try {
      const e = entityParam(req);
      const id = idParam(req);
      res.json({ ...(await findOne(req.session.pool, e, id)), _lastChange: presence.lastChange(e.name, id) });
    } catch (err) {
      next(err);
    }
  });

  // "Wer bearbeitet gerade?": Das Formular meldet sich alle 15 s (Heartbeat), Eintraege verfallen nach 45 s
  const clientIdOf = (v) => (typeof v === 'string' && /^[\w-]{8,64}$/.test(v) ? v : null);
  app.post('/api/e/:entity/:id/editing', (req, res, next) => {
    try {
      const e = entityParam(req);
      const id = idParam(req);
      const clientId = clientIdOf(req.body?.clientId);
      if (!clientId) throw new HttpError(400, 'clientId fehlt.');
      res.json({ others: presence.heartbeat(e.name, id, clientId, req.session.user), lastChange: presence.lastChange(e.name, id) });
    } catch (err) {
      next(err);
    }
  });
  app.delete('/api/e/:entity/:id/editing', (req, res, next) => {
    try {
      const e = entityParam(req);
      const clientId = clientIdOf(req.query.clientId);
      if (clientId) presence.leave(e.name, idParam(req), clientId);
      res.status(204).end();
    } catch (err) {
      next(err);
    }
  });

  /** Fachliche Pruefungen, die die Datenbank selbst nicht abdeckt */
  async function checkRules(db, e, values, before) {
    // Verweise auf geloeschte Datensaetze nur, wenn sie schon vorher bestanden
    for (const f of e.fields.filter((f) => f.type === 'ref')) {
      if (values[f.name] == null || (before && before[f.name] === values[f.name])) continue;
      const [rows] = await db.query(`SELECT deleted FROM ${q(f.ref)} WHERE id = ?`, [values[f.name]]);
      if (!rows.length || rows[0].deleted)
        throw new ValidationError({ [f.name]: `${f.label}: Datensatz existiert nicht oder ist geloescht.` });
    }
    if (e.name === 'vermietung') {
      const vehicleChanged = !before || before.fahrzeug_id !== values.fahrzeug_id;
      if (vehicleChanged) {
        const [[f]] = await db.query('SELECT werkstatt FROM fahrzeug WHERE id = ?', [values.fahrzeug_id]);
        if (f?.werkstatt) throw new ValidationError({ fahrzeug_id: 'Das Fahrzeug ist in der Werkstatt.' });
      }
      const [overlap] = await db.query(
        `SELECT id, von, bis FROM vermietung
         WHERE deleted = 0 AND fahrzeug_id = ? AND von < ? AND bis > ? AND id <> ? LIMIT 1`,
        [values.fahrzeug_id, values.bis, values.von, before?.id ?? 0],
      );
      if (overlap.length)
        throw new ValidationError({
          fahrzeug_id: `Das Fahrzeug ist in diesem Zeitraum bereits vermietet (Vermietung #${overlap[0].id}).`,
        });
    }
  }

  app.post('/api/e/:entity', async (req, res, next) => {
    try {
      const e = entityParam(req);
      const values = validate(e, req.body);
      const db = req.session.pool;
      await checkRules(db, e, values, null);
      const cols = Object.keys(values);
      const [result] = await db.query(
        `INSERT INTO ${q(e.name)} (${cols.map(q).join(', ')}) VALUES (${cols.map(() => '?').join(', ')})`,
        cols.map((c) => values[c]),
      );
      presence.recordChange(e.name, result.insertId, req.session.user, 'angelegt');
      res.status(201).json(await findOne(db, e, result.insertId));
    } catch (err) {
      next(err);
    }
  });

  app.put('/api/e/:entity/:id', async (req, res, next) => {
    try {
      const e = entityParam(req);
      const id = idParam(req);
      const db = req.session.pool;
      const values = validate(e, req.body);
      await changeLocked(req, e, id, req.body?._version, async (conn, before) => {
        await checkRules(conn, e, values, before);
        const cols = Object.keys(values);
        await conn.query(`UPDATE ${q(e.name)} SET ${cols.map((c) => q(c) + ' = ?').join(', ')} WHERE id = ?`, [
          ...cols.map((c) => values[c]),
          id,
        ]);
      }, 'geändert');
      res.json(await findOne(db, e, id));
    } catch (err) {
      next(err);
    }
  });

  // Loeschen = als geloescht markieren (Spalte deleted), wie im Schema vorgesehen.
  // Die Version kommt als ?version=… (aus der Liste), damit nichts geloescht wird, was sich inzwischen geaendert hat.
  app.delete('/api/e/:entity/:id', async (req, res, next) => {
    try {
      const e = entityParam(req);
      const id = idParam(req);
      await changeLocked(
        req, e, id, req.query.version,
        (conn) => conn.query(`UPDATE ${q(e.name)} SET deleted = 1 WHERE id = ?`, [id]),
        'gelöscht',
      );
      res.status(204).end();
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/e/:entity/:id/restore', async (req, res, next) => {
    try {
      const e = entityParam(req);
      const id = idParam(req);
      const db = req.session.pool;
      await changeLocked(req, e, id, req.body?._version, async (conn, row) => {
        // Wiederherstellen darf keine Ueberschneidung mit anderen Vermietungen erzeugen
        if (e.name === 'vermietung') await checkRules(conn, e, row, row);
        await conn.query(`UPDATE ${q(e.name)} SET deleted = 0 WHERE id = ?`, [id]);
      }, 'wiederhergestellt');
      res.json(await findOne(db, e, id));
    } catch (err) {
      next(err);
    }
  });

  app.use('/api', (_req, _res, next) => next(new HttpError(404, 'Nicht gefunden.')));

  // ---------------------------------------------------------------- Fehler
  // eslint-disable-next-line no-unused-vars
  app.use((err, _req, res, _next) => {
    if (err instanceof ValidationError) return res.status(422).json({ message: err.message, errors: err.errors });
    if (err instanceof HttpError)
      return res.status(err.status).json({ message: err.message, errors: err.errors, ...err.extra });
    if (err?.type === 'entity.parse.failed') return res.status(400).json({ message: 'Ungueltiges JSON.' });
    switch (err?.code) {
      case 'ER_DUP_ENTRY':
        return res.status(409).json({ message: 'Ein Datensatz mit diesem Wert existiert bereits (z. B. Kennzeichen).' });
      case 'ER_NO_REFERENCED_ROW_2':
        return res.status(422).json({ message: 'Ein verknuepfter Datensatz existiert nicht.' });
      case 'ER_TABLEACCESS_DENIED_ERROR':
      case 'ER_COLUMNACCESS_DENIED_ERROR':
        return res.status(403).json({ message: 'Dafuer fehlt diesem Datenbank-Benutzer die Berechtigung.' });
      case 'ECONNREFUSED':
      case 'ENOTFOUND':
      case 'ETIMEDOUT':
        return res.status(503).json({ message: 'Datenbank nicht erreichbar.' });
    }
    console.error(err);
    res.status(500).json({ message: 'Interner Fehler.' });
  });

  return app;
}

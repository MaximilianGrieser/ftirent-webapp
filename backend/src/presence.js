// Zusatzinfos fuer Kollisionen, nur im Speicher der API (gehen bei einem Neustart verloren):
// - wer hat einen Datensatz zuletzt ueber die Webapp geaendert und wann
// - wer hat einen Datensatz gerade zum Bearbeiten geoeffnet (Heartbeat aus dem Formular)
// Die Tabelle protokoll kennt nur Tabelle/Art/Zeit/Benutzer, aber nicht die Datensatz-ID.

const EDIT_TTL_MS = 45_000;

/** @type {Map<string, { user: string, at: string, art: string }>} */
const lastChanges = new Map();
/** @type {Map<string, Map<string, { user: string, since: string, seen: number }>>} */
const editing = new Map();

const key = (entity, id) => `${entity}:${id}`;

export function recordChange(entity, id, user, art) {
  lastChanges.set(key(entity, id), { user, at: new Date().toISOString(), art });
}

export function lastChange(entity, id) {
  return lastChanges.get(key(entity, id)) ?? null;
}

/** Meldet ein geoeffnetes Formular an (clientId = ein Browser-Tab) und liefert die anderen Bearbeiter */
export function heartbeat(entity, id, clientId, user) {
  const k = key(entity, id);
  let m = editing.get(k);
  if (!m) editing.set(k, (m = new Map()));
  const now = Date.now();
  const prev = m.get(clientId);
  m.set(clientId, { user, since: prev?.since ?? new Date(now).toISOString(), seen: now });
  return others(entity, id, clientId, user);
}

export function others(entity, id, clientId, user) {
  const m = editing.get(key(entity, id));
  if (!m) return [];
  const now = Date.now();
  const list = [];
  for (const [cid, e] of m) {
    if (now - e.seen > EDIT_TTL_MS) m.delete(cid);
    else if (cid !== clientId) list.push({ user: e.user, sameUser: e.user === user, since: e.since });
  }
  return list;
}

export function leave(entity, id, clientId) {
  editing.get(key(entity, id))?.delete(clientId);
}

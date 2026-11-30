// Optimistisches Sperren ohne Schemaaenderung: Die "Version" eines Datensatzes ist ein Hash
// ueber alle seine Spalten (inkl. deleted). Aendert jemand den Datensatz, aendert sich die Version.
// Das Frontend schickt beim Speichern die Version mit, die es beim Oeffnen bekommen hat.
import crypto from 'node:crypto';

/**
 * @param {import('./entities.js').Entity} entity
 * @param {Record<string, unknown>} row
 */
export function rowVersion(entity, row) {
  const values = [row.id, ...entity.fields.map((f) => row[f.name] ?? null), row.deleted];
  return crypto.createHash('sha256').update(JSON.stringify(values)).digest('base64url').slice(0, 22);
}

/** Haengt _version an eine Zeile aus der Datenbank */
export function withVersion(entity, row) {
  return { ...row, _version: rowVersion(entity, row) };
}

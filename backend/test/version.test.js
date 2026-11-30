import { test } from 'node:test';
import assert from 'node:assert/strict';
import { entityByName } from '../src/entities.js';
import { rowVersion } from '../src/version.js';

const fahrzeug = entityByName.get('fahrzeug');
const row = {
  id: 1, kennzeichen: 'KA-FT 101', modell_id: 1, baujahr: '2021-03-01', tagespreis: 49,
  getriebe_id: 1, kategorie_id: 2, werkstatt: 0, deleted: 0,
};

test('gleicher Inhalt ergibt gleiche Version', () => {
  assert.equal(rowVersion(fahrzeug, row), rowVersion(fahrzeug, { ...row, _version: 'egal' }));
});

test('jede Aenderung einer Spalte aendert die Version', () => {
  const v = rowVersion(fahrzeug, row);
  for (const [k, val] of Object.entries({ kennzeichen: 'KA-FT 999', tagespreis: 50, werkstatt: 1, deleted: 1 }))
    assert.notEqual(rowVersion(fahrzeug, { ...row, [k]: val }), v, k);
});

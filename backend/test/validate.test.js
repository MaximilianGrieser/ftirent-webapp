import { test } from 'node:test';
import assert from 'node:assert/strict';
import { entityByName } from '../src/entities.js';
import { validate, ValidationError } from '../src/validate.js';

const fahrzeug = entityByName.get('fahrzeug');
const vermietung = entityByName.get('vermietung');

test('Fahrzeug: gueltige Werte werden normalisiert', () => {
  const v = validate(fahrzeug, {
    kennzeichen: ' KA-AB 123 ',
    modell_id: '2',
    baujahr: '2020-05-01',
    tagespreis: '49,9',
    getriebe_id: 1,
    kategorie_id: 1,
    werkstatt: true,
  });
  assert.deepEqual(v, {
    kennzeichen: 'KA-AB 123',
    modell_id: 2,
    baujahr: '2020-05-01',
    tagespreis: 49.9,
    getriebe_id: 1,
    kategorie_id: 1,
    werkstatt: 1,
  });
});

test('Pflichtfelder, Laenge und Datum werden geprueft', () => {
  assert.throws(
    () => validate(fahrzeug, { kennzeichen: 'X'.repeat(16), baujahr: '2020-02-30', tagespreis: -1 }),
    (err) => {
      assert.ok(err instanceof ValidationError);
      assert.deepEqual(Object.keys(err.errors).sort(), [
        'baujahr', 'getriebe_id', 'kategorie_id', 'kennzeichen', 'modell_id', 'tagespreis',
      ]);
      return true;
    },
  );
});

test('Vermietung: bis muss nach von liegen, Datum aus datetime-local wird umgewandelt', () => {
  const ok = validate(vermietung, { kunde_id: 1, fahrzeug_id: 1, von: '2026-12-01T10:00', bis: '2026-12-03T10:00' });
  assert.equal(ok.von, '2026-12-01 10:00:00');
  assert.throws(
    () => validate(vermietung, { kunde_id: 1, fahrzeug_id: 1, von: '2026-12-03T10:00', bis: '2026-12-01T10:00' }),
    (err) => 'bis' in err.errors,
  );
});

test('Nur bekannte Spalten landen im Ergebnis', () => {
  const v = validate(entityByName.get('marke'), { bezeichnung: 'VW', id: 99, deleted: 1, 'x`; DROP': 1 });
  assert.deepEqual(v, { bezeichnung: 'VW' });
});

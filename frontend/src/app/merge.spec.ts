import { analyze, sameValue } from './merge';
import { Field } from './models';

const fields: Field[] = [
  { name: 'kennzeichen', label: 'Kennzeichen', type: 'text' },
  { name: 'tagespreis', label: 'Tagespreis', type: 'decimal' },
  { name: 'werkstatt', label: 'Werkstatt', type: 'bool' },
  { name: 'von', label: 'Von', type: 'datetime' },
];
const original = { kennzeichen: 'KA-1', tagespreis: 49, werkstatt: 0, von: '2026-12-01 10:00:00', deleted: 0 };
const formOf = (o: typeof original) => ({ kennzeichen: o.kennzeichen, tagespreis: o.tagespreis, werkstatt: !!o.werkstatt, von: o.von.replace(' ', 'T').slice(0, 16) });

describe('merge', () => {
  it('vergleicht Formular- und Datenbankwerte normalisiert', () => {
    expect(sameValue(fields[1], '49', 49)).toBe(true);
    expect(sameValue(fields[1], '49,5', 49.5)).toBe(true);
    expect(sameValue(fields[2], false, 0)).toBe(true);
    expect(sameValue(fields[3], '2026-12-01T10:00', '2026-12-01 10:00:00')).toBe(true);
  });

  it('fuehrt automatisch zusammen, wenn verschiedene Felder geaendert wurden', () => {
    const mine = { ...formOf(original), tagespreis: 55 };
    const current = { ...original, kennzeichen: 'KA-2' };
    const r = analyze(fields, original, mine, current);
    expect(r.autoMergeable).toBe(true);
    expect(r.merged['kennzeichen']).toBe('KA-2');
    expect(r.merged['tagespreis']).toBe(55);
  });

  it('meldet einen Konflikt, wenn beide dasselbe Feld unterschiedlich geaendert haben', () => {
    const mine = { ...formOf(original), tagespreis: 55 };
    const current = { ...original, tagespreis: 60 };
    const r = analyze(fields, original, mine, current);
    expect(r.autoMergeable).toBe(false);
    expect(r.diffs.filter((d) => d.conflict).map((d) => d.field.name)).toEqual(['tagespreis']);
  });

  it('gleiche Aenderung auf beiden Seiten ist kein Konflikt', () => {
    const r = analyze(fields, original, { ...formOf(original), tagespreis: 60 }, { ...original, tagespreis: 60 });
    expect(r.autoMergeable).toBe(true);
  });

  it('geloeschte Datensaetze werden nie automatisch ueberschrieben', () => {
    const r = analyze(fields, original, formOf(original), { ...original, deleted: 1 });
    expect(r.autoMergeable).toBe(false);
  });
});

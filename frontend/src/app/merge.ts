// Vergleich und Zusammenfuehren bei Kollisionen (optimistisches Sperren).
// "original" = Stand beim Oeffnen, "mine" = aktuelle Formularwerte, "current" = Stand in der Datenbank.
import { toDateTimeLocal } from './format';
import { Field } from './models';

/** Datenbankwert -> Formularwert (wie beim Laden des Formulars) */
export function toFormValue(f: Field, v: unknown): unknown {
  if (f.type === 'bool') return !!v;
  if (f.type === 'datetime') return toDateTimeLocal(v);
  if (v === null || v === undefined) return f.type === 'ref' ? null : '';
  return v;
}

/** Vergleichbare Form eines Werts, egal ob aus Formular oder Datenbank */
function norm(f: Field, v: unknown): string {
  if (f.type === 'bool') return v === true || v === 1 || v === '1' || v === 'true' ? '1' : '0';
  if (v === null || v === undefined || v === '') return '';
  switch (f.type) {
    case 'datetime':
      return String(v).replace('T', ' ').slice(0, 16);
    case 'decimal': {
      const n = Number(String(v).replace(',', '.'));
      return Number.isFinite(n) ? n.toFixed(2) : String(v);
    }
    case 'ref':
      return String(Number(v));
    default:
      return String(v).trim();
  }
}

export const sameValue = (f: Field, a: unknown, b: unknown) => norm(f, a) === norm(f, b);

export interface FieldDiff {
  field: Field;
  original: unknown;
  mine: unknown;
  theirs: unknown;
  mineChanged: boolean;
  theirsChanged: boolean;
  /** beide haben das Feld geaendert, und zwar unterschiedlich */
  conflict: boolean;
}

export interface MergeResult {
  diffs: FieldDiff[];
  /** keine echten Konflikte: eigene Aenderungen lassen sich auf den aktuellen Stand anwenden */
  autoMergeable: boolean;
  /** Formularwerte: aktueller Stand + eigene Aenderungen (bei Konflikten vorerst die eigenen) */
  merged: Record<string, unknown>;
}

export function analyze(
  fields: Field[],
  original: Record<string, unknown>,
  mine: Record<string, unknown>,
  current: Record<string, unknown>,
): MergeResult {
  const diffs = fields.map((f) => {
    const mineChanged = !sameValue(f, mine[f.name], original[f.name]);
    const theirsChanged = !sameValue(f, current[f.name], original[f.name]);
    return {
      field: f,
      original: original[f.name],
      mine: mine[f.name],
      theirs: current[f.name],
      mineChanged,
      theirsChanged,
      conflict: mineChanged && theirsChanged && !sameValue(f, mine[f.name], current[f.name]),
    };
  });
  const merged: Record<string, unknown> = {};
  for (const d of diffs) merged[d.field.name] = d.mineChanged ? d.mine : toFormValue(d.field, d.theirs);
  // Geloeschte Datensaetze nie automatisch ueberschreiben
  const autoMergeable = !diffs.some((d) => d.conflict) && !current['deleted'];
  return { diffs, autoMergeable, merged };
}

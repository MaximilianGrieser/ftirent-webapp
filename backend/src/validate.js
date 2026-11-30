// Prueft und normalisiert Formulardaten anhand der Feldbeschreibung aus entities.js.

export class ValidationError extends Error {
  /** @param {Record<string, string>} errors */
  constructor(errors) {
    super(Object.values(errors).join(' '));
    this.errors = errors;
  }
}

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const DATETIME = /^(\d{4}-\d{2}-\d{2})[T ](\d{2}:\d{2})(:\d{2})?$/;

function isRealDate(s) {
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}

/**
 * @param {import('./entities.js').Entity} entity
 * @param {Record<string, unknown>} body
 * @returns {Record<string, string|number|null>} Werte in Spaltenreihenfolge, bereit fuer SQL
 */
export function validate(entity, body) {
  /** @type {Record<string, string>} */
  const errors = {};
  /** @type {Record<string, string|number|null>} */
  const values = {};
  for (const f of entity.fields) {
    let v = body?.[f.name];
    if (typeof v === 'string') v = v.trim();
    const empty = v === undefined || v === null || v === '';

    if (f.type === 'bool') {
      values[f.name] = v === true || v === 1 || v === '1' || v === 'true' ? 1 : 0;
      continue;
    }
    if (empty) {
      if (f.required) errors[f.name] = `${f.label} ist ein Pflichtfeld.`;
      values[f.name] = null;
      continue;
    }
    switch (f.type) {
      case 'text':
        if (typeof v !== 'string') errors[f.name] = `${f.label} muss Text sein.`;
        else if (f.maxLength && v.length > f.maxLength)
          errors[f.name] = `${f.label} darf hoechstens ${f.maxLength} Zeichen lang sein.`;
        else values[f.name] = v;
        break;
      case 'ref': {
        const n = Number(v);
        if (!Number.isInteger(n) || n <= 0) errors[f.name] = `${f.label} ist ungueltig.`;
        else values[f.name] = n;
        break;
      }
      case 'decimal': {
        const n = Number(String(v).replace(',', '.'));
        if (!Number.isFinite(n) || n < 0 || n >= 1e8) errors[f.name] = `${f.label} muss eine Zahl >= 0 sein.`;
        else values[f.name] = Math.round(n * 100) / 100;
        break;
      }
      case 'date':
        if (typeof v !== 'string' || !DATE.test(v) || !isRealDate(v))
          errors[f.name] = `${f.label} muss ein gueltiges Datum sein.`;
        else values[f.name] = v;
        break;
      case 'datetime': {
        const m = typeof v === 'string' ? DATETIME.exec(v) : null;
        if (!m || !isRealDate(m[1])) errors[f.name] = `${f.label} muss Datum und Uhrzeit enthalten.`;
        else values[f.name] = `${m[1]} ${m[2]}${m[3] ?? ':00'}`;
        break;
      }
    }
  }

  if (entity.name === 'vermietung' && !errors['von'] && !errors['bis'] && values['von'] && values['bis']) {
    if (String(values['bis']) <= String(values['von'])) errors['bis'] = 'Bis muss nach Von liegen.';
  }

  if (Object.keys(errors).length) throw new ValidationError(errors);
  return values;
}

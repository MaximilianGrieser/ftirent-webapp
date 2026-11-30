// Beschreibung der Fachtabellen aus db/init/01_schema.sql.
// Das Backend baut daraus alle SQL-Abfragen (nur diese Tabellen und Spalten sind erlaubt),
// das Frontend baut daraus Listen und Formulare (GET /api/meta).
//
// Feldtypen: text, date, datetime, decimal, bool, ref (Fremdschluessel auf eine andere Tabelle)

/** @typedef {{ name: string, label: string, type: 'text'|'date'|'datetime'|'decimal'|'bool'|'ref', required?: boolean, maxLength?: number, ref?: string, list?: boolean }} Field */
/** @typedef {{ name: string, label: string, plural: string, group: string, fields: Field[], labelSql: string, labelJoin?: string, orderBy: string }} Entity */

/** @type {Entity[]} */
export const entities = [
  {
    name: 'vermietung',
    label: 'Vermietung',
    plural: 'Vermietungen',
    group: 'Vermietung',
    fields: [
      { name: 'kunde_id', label: 'Kunde', type: 'ref', ref: 'kunde', required: true },
      { name: 'fahrzeug_id', label: 'Fahrzeug', type: 'ref', ref: 'fahrzeug', required: true },
      { name: 'von', label: 'Von', type: 'datetime', required: true },
      { name: 'bis', label: 'Bis', type: 'datetime', required: true },
    ],
    labelSql: "CONCAT('#', t.id, ' ', DATE_FORMAT(t.von, '%d.%m.%Y'))",
    orderBy: 't.von DESC',
  },
  {
    name: 'kunde',
    label: 'Kunde',
    plural: 'Kunden',
    group: 'Vermietung',
    fields: [
      { name: 'vorname', label: 'Vorname', type: 'text', required: true, maxLength: 255 },
      { name: 'nachname', label: 'Nachname', type: 'text', required: true, maxLength: 255 },
      { name: 'geburtsdatum', label: 'Geburtsdatum', type: 'date', required: true },
      { name: 'geschlecht_id', label: 'Geschlecht', type: 'ref', ref: 'geschlecht', required: true },
    ],
    labelSql: "CONCAT(t.nachname, ', ', t.vorname)",
    orderBy: 't.nachname, t.vorname',
  },
  {
    name: 'fahrzeug',
    label: 'Fahrzeug',
    plural: 'Fahrzeuge',
    group: 'Vermietung',
    fields: [
      { name: 'kennzeichen', label: 'Kennzeichen', type: 'text', required: true, maxLength: 15 },
      { name: 'modell_id', label: 'Modell', type: 'ref', ref: 'modell', required: true },
      { name: 'baujahr', label: 'Baujahr', type: 'date', required: true },
      { name: 'tagespreis', label: 'Tagespreis', type: 'decimal', required: true },
      { name: 'getriebe_id', label: 'Getriebe', type: 'ref', ref: 'getriebe', required: true },
      { name: 'kategorie_id', label: 'Kategorie', type: 'ref', ref: 'kategorie', required: true },
      { name: 'werkstatt', label: 'In der Werkstatt', type: 'bool' },
    ],
    labelSql: "CONCAT(t.kennzeichen, ' (', COALESCE(ma.bezeichnung, ''), ' ', COALESCE(mo.bezeichnung, ''), ')')",
    labelJoin: 'LEFT JOIN `modell` mo ON mo.id = t.modell_id LEFT JOIN `marke` ma ON ma.id = mo.marke_id',
    orderBy: 't.kennzeichen',
  },
  {
    name: 'marke',
    label: 'Marke',
    plural: 'Marken',
    group: 'Stammdaten',
    fields: [{ name: 'bezeichnung', label: 'Bezeichnung', type: 'text', required: true, maxLength: 255 }],
    labelSql: 't.bezeichnung',
    orderBy: 't.bezeichnung',
  },
  {
    name: 'modell',
    label: 'Modell',
    plural: 'Modelle',
    group: 'Stammdaten',
    fields: [
      { name: 'marke_id', label: 'Marke', type: 'ref', ref: 'marke', required: true },
      { name: 'bezeichnung', label: 'Bezeichnung', type: 'text', required: true, maxLength: 255 },
    ],
    labelSql: "CONCAT(COALESCE(ma.bezeichnung, ''), ' ', COALESCE(t.bezeichnung, ''))",
    labelJoin: 'LEFT JOIN `marke` ma ON ma.id = t.marke_id',
    orderBy: 't.bezeichnung',
  },
  {
    name: 'kategorie',
    label: 'Kategorie',
    plural: 'Kategorien',
    group: 'Stammdaten',
    fields: [{ name: 'bezeichnung', label: 'Bezeichnung', type: 'text', required: true, maxLength: 45 }],
    labelSql: 't.bezeichnung',
    orderBy: 't.bezeichnung',
  },
  {
    name: 'getriebe',
    label: 'Getriebe',
    plural: 'Getriebe',
    group: 'Stammdaten',
    fields: [{ name: 'bezeichnung', label: 'Bezeichnung', type: 'text', required: true, maxLength: 45 }],
    labelSql: 't.bezeichnung',
    orderBy: 't.bezeichnung',
  },
  {
    name: 'geschlecht',
    label: 'Geschlecht',
    plural: 'Geschlechter',
    group: 'Stammdaten',
    fields: [{ name: 'bezeichnung', label: 'Bezeichnung', type: 'text', required: true, maxLength: 255 }],
    labelSql: 't.bezeichnung',
    orderBy: 't.bezeichnung',
  },
];

/** @type {Map<string, Entity>} */
export const entityByName = new Map(entities.map((e) => [e.name, e]));

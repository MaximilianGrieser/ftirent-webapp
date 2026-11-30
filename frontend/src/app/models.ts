export type FieldType = 'text' | 'date' | 'datetime' | 'decimal' | 'bool' | 'ref';

export interface Field {
  name: string;
  label: string;
  type: FieldType;
  required?: boolean;
  maxLength?: number;
  ref?: string;
}

export interface EntityMeta {
  name: string;
  label: string;
  plural: string;
  group: string;
  fields: Field[];
}

/** _version: Kennung des Stands beim Laden; beim Speichern mitgeschickt, um Kollisionen zu erkennen */
export type Row = Record<string, string | number | null> & { id: number; deleted: number; _version: string };

export interface Option {
  id: number;
  label: string;
  deleted: number;
}

export interface Stats {
  kunden: number;
  fahrzeuge: number;
  werkstatt: number;
  aktiv: number;
  geplant: number;
  naechste: { id: number; von: string; bis: string; kunde: string; fahrzeug: string; tagespreis: number }[];
}

export interface ProtokollRow {
  id: number;
  tabelle: string;
  art: string;
  zeitpunkt: string;
  sql_user: string;
}

/** Letzte Aenderung ueber die Webapp (nur im Speicher der API, seit deren letztem Start) */
export interface LastChange {
  user: string;
  at: string;
  art: string;
}

/** Jemand anderes (oder dieselbe Person in einem anderen Tab) hat den Datensatz gerade offen */
export interface Editor {
  user: string;
  sameUser: boolean;
  since: string;
}

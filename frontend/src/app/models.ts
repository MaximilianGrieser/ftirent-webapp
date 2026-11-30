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

export type Row = Record<string, string | number | null> & { id: number; deleted: number };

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

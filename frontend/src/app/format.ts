// Anzeige im deutschen Format. Die API liefert Datumswerte als Text ("2026-12-01" bzw. "2026-12-01 10:00:00").

const euro = new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR' });

export function formatDate(v: unknown): string {
  if (typeof v !== 'string' || v.length < 10) return '';
  const [y, m, d] = v.slice(0, 10).split('-');
  return `${d}.${m}.${y}`;
}

export function formatDateTime(v: unknown): string {
  if (typeof v !== 'string' || v.length < 16) return formatDate(v);
  return `${formatDate(v)} ${v.slice(11, 16)}`;
}

export function formatEuro(v: unknown): string {
  const n = Number(v);
  return v === null || v === undefined || v === '' || Number.isNaN(n) ? '' : euro.format(n);
}

/** "2026-12-01 10:00:00" -> "2026-12-01T10:00" fuer <input type="datetime-local"> */
export function toDateTimeLocal(v: unknown): string {
  return typeof v === 'string' && v.length >= 16 ? `${v.slice(0, 10)}T${v.slice(11, 16)}` : '';
}

/** Lokale Zeit als "YYYY-MM-DD HH:MM:SS" (wie von MySQL geliefert), fuer Vergleiche */
export function nowSql(): string {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
}

/** Abgerechnete Tage einer Vermietung: angefangene 24 Stunden zaehlen voll, mindestens 1 */
export function rentalDays(von: string, bis: string): number {
  const ms = new Date(bis.replace(' ', 'T')).getTime() - new Date(von.replace(' ', 'T')).getTime();
  return Math.max(1, Math.ceil(ms / 86_400_000));
}

export function rentalStatus(von: string, bis: string, now = nowSql()): 'geplant' | 'laufend' | 'beendet' {
  if (now < von) return 'geplant';
  if (now > bis) return 'beendet';
  return 'laufend';
}

import { formatDate, formatDateTime, rentalDays, rentalStatus, toDateTimeLocal } from './format';

describe('format', () => {
  it('zeigt Datum und Uhrzeit im deutschen Format', () => {
    expect(formatDate('2026-12-01')).toBe('01.12.2026');
    expect(formatDateTime('2026-12-01 09:05:00')).toBe('01.12.2026 09:05');
    expect(toDateTimeLocal('2026-12-01 09:05:00')).toBe('2026-12-01T09:05');
  });

  it('rechnet angefangene Tage voll, mindestens einen', () => {
    expect(rentalDays('2026-12-01 10:00:00', '2026-12-01 12:00:00')).toBe(1);
    expect(rentalDays('2026-12-01 10:00:00', '2026-12-03 10:00:00')).toBe(2);
    expect(rentalDays('2026-12-01T10:00', '2026-12-03T10:01')).toBe(3);
  });

  it('bestimmt den Status einer Vermietung', () => {
    const now = '2026-12-02 00:00:00';
    expect(rentalStatus('2026-12-03 00:00:00', '2026-12-04 00:00:00', now)).toBe('geplant');
    expect(rentalStatus('2026-12-01 00:00:00', '2026-12-04 00:00:00', now)).toBe('laufend');
    expect(rentalStatus('2026-11-01 00:00:00', '2026-11-04 00:00:00', now)).toBe('beendet');
  });
});

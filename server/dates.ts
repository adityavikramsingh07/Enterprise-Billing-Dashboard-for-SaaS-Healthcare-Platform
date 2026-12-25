// Dates are stored as YYYY-MM-DD text, in the clinic's local time.

export function toIsoDate(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

export function today(): string {
  return toIsoDate(new Date());
}

export function addDays(isoDate: string, days: number): string {
  const [year, month, day] = isoDate.split('-').map(Number);
  return toIsoDate(new Date(year, month - 1, day + days));
}

/** The last `count` months, oldest first, for example ["2026-01", "2026-02"]. */
export function lastMonths(count: number, from = today()): string[] {
  const [year, month] = from.split('-').map(Number);
  return Array.from({ length: count }, (_, i) => toIsoDate(new Date(year, month - count + i, 1)).slice(0, 7));
}

export function isIsoDate(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  return addDays(value, 0) === value; // refuses dates such as 2026-02-31
}

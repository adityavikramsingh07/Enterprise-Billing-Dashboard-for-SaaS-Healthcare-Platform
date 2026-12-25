/** Today's date as YYYY-MM-DD in local time. */
export function today(): string {
  return addDays(null, 0);
}

export function addDays(isoDate: string | null, days: number): string {
  const date = isoDate ? new Date(`${isoDate}T00:00:00`) : new Date();
  date.setDate(date.getDate() + days);
  const month = String(date.getMonth() + 1).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${String(date.getDate()).padStart(2, '0')}`;
}

export function formatDate(isoDate: string): string {
  return new Date(`${isoDate}T00:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

export function formatMonth(month: string): string {
  return new Date(`${month}-01T00:00:00`).toLocaleDateString('en-GB', { month: 'short', year: '2-digit' });
}

export function formatMoney(cents: number, currency: string): string {
  const locale = currency === 'INR' ? 'en-IN' : 'en-US';
  return new Intl.NumberFormat(locale, { style: 'currency', currency }).format(cents / 100);
}

/** Turns "12.50" into 1250 cents. Returns null for anything that is not an amount. */
export function parseMoney(text: string): number | null {
  const clean = text.trim().replaceAll(',', '');
  return /^\d+(\.\d{1,2})?$/.test(clean) ? Math.round(Number(clean) * 100) : null;
}

export function moneyInput(cents: number): string {
  return (cents / 100).toFixed(2);
}

/** Saves rows as a CSV file. */
export function downloadCsv(fileName: string, rows: (string | number)[][]): void {
  const cell = (value: string | number) => {
    // A leading = + - or @ in text would run as a formula in Excel.
    const text = typeof value === 'string' && /^[=+\-@]/.test(value) ? `'${value}` : String(value);
    return `"${text.replaceAll('"', '""')}"`;
  };
  const csv = rows.map((row) => row.map(cell).join(',')).join('\r\n');
  const url = URL.createObjectURL(new Blob(['\uFEFF', csv], { type: 'text/csv' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.click();
  URL.revokeObjectURL(url);
}

// All amounts are whole cents. This avoids rounding errors such as 0.1 + 0.2.

export interface LineItem {
  quantity: number;
  unitPrice: number; // cents
}

export interface InvoiceTotals {
  subtotal: number;
  discount: number;
  tax: number;
  total: number;
}

/** The discount is taken off first, then tax is added to what is left. */
export function invoiceTotals(items: LineItem[], discountPercent: number, taxPercent: number): InvoiceTotals {
  const subtotal = items.reduce((sum, item) => sum + item.quantity * item.unitPrice, 0);
  const discount = Math.round((subtotal * discountPercent) / 100);
  const tax = Math.round(((subtotal - discount) * taxPercent) / 100);
  return { subtotal, discount, tax, total: subtotal - discount + tax };
}

export type InvoiceStatus = 'paid' | 'partly paid' | 'unpaid' | 'overdue';

export function invoiceStatus(total: number, paid: number, dueDate: string, today: string): InvoiceStatus {
  if (paid >= total) return 'paid';
  if (dueDate < today) return 'overdue';
  return paid > 0 ? 'partly paid' : 'unpaid';
}

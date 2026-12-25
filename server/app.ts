import express, { type NextFunction, type Request, type Response } from 'express';

import { invoiceStatus, invoiceTotals } from '../shared/money.ts';
import type { Appointment, Doctor, InventoryItem, Invoice, InvoiceItem, Notice, Payment } from '../shared/types.ts';
import { addDays, isIsoDate, lastMonths, today } from './dates.ts';
import { type Db, resetDb, transaction } from './db.ts';
import { ApiError, parseId, type Rules, validate, type Values } from './validate.ts';

const PAYMENT_METHODS = ['Card', 'Cash', 'Bank transfer', 'Insurance'] as const;
const APPOINTMENT_STATUSES = ['scheduled', 'completed', 'cancelled', 'no-show'] as const;
const CURRENCIES = ['USD', 'INR', 'EUR', 'GBP'] as const;
const MAX_CENTS = 100_000_000;

const name = { label: 'Name', type: 'text', required: true } as const;
const email = { label: 'Email', type: 'email' } as const;
const phone = { label: 'Phone', type: 'text', max: 40 } as const;

/** Simple lists that share the same create, change and delete code. */
const RESOURCES: Record<string, { one: string; order: string; rules: Rules }> = {
  patients: {
    one: 'patient',
    order: 'name',
    rules: { name, email, phone, dateOfBirth: { label: 'Date of birth', type: 'date' } },
  },
  doctors: {
    one: 'doctor',
    order: 'name',
    rules: {
      name,
      specialization: { label: 'Specialization', type: 'text', required: true },
      email,
      phone,
      experience: { label: 'Experience', type: 'integer', min: 0, max: 70 },
      consultationFee: { label: 'Consultation fee', type: 'integer', min: 0, max: MAX_CENTS },
      education: { label: 'Education', type: 'text' },
      languages: { label: 'Languages', type: 'text' },
      availability: { label: 'Working days', type: 'text' },
    },
  },
  staff: {
    one: 'staff member',
    order: 'name',
    rules: { name, role: { label: 'Role', type: 'text', required: true }, email, phone },
  },
  treatments: {
    one: 'treatment',
    order: 'name',
    rules: {
      name,
      category: { label: 'Category', type: 'text', required: true },
      duration: { label: 'Duration', type: 'integer', min: 5, max: 600 },
      price: { label: 'Price', type: 'integer', min: 0, max: MAX_CENTS },
      description: { label: 'Description', type: 'text', max: 500 },
    },
  },
  inventory: {
    one: 'item',
    order: 'name',
    rules: {
      name,
      category: { label: 'Category', type: 'text', required: true },
      stock: { label: 'Stock', type: 'integer', min: 0, max: 1_000_000 },
      reorderLevel: { label: 'Reorder level', type: 'integer', min: 0, max: 1_000_000 },
      expiryDate: { label: 'Expiry date', type: 'date' },
    },
  },
  appointments: {
    one: 'appointment',
    order: 'date DESC, time DESC',
    rules: {
      patientId: { label: 'Patient', type: 'integer', min: 1, max: Number.MAX_SAFE_INTEGER },
      doctorId: { label: 'Doctor', type: 'integer', min: 1, max: Number.MAX_SAFE_INTEGER },
      date: { label: 'Date', type: 'date' },
      time: { label: 'Time', type: 'time' },
      duration: { label: 'Duration', type: 'integer', min: 5, max: 600 },
      type: { label: 'Type', type: 'text', required: true },
      status: { label: 'Status', type: 'choice', choices: APPOINTMENT_STATUSES },
      notes: { label: 'Notes', type: 'text', max: 1000 },
    },
  },
};

const SETTINGS_RULES: Rules = {
  clinicName: { label: 'Clinic name', type: 'text', required: true },
  address: { label: 'Address', type: 'text', max: 300 },
  phone,
  email,
  currency: { label: 'Currency', type: 'choice', choices: CURRENCIES },
  taxPercent: { label: 'Tax', type: 'percent' },
  paymentDays: { label: 'Payment time', type: 'integer', min: 0, max: 365 },
  weekdayHours: { label: 'Monday to Friday', type: 'text' },
  saturdayHours: { label: 'Saturday', type: 'text' },
  sundayHours: { label: 'Sunday', type: 'text' },
};

const INVOICE_RULES: Rules = {
  patientId: { label: 'Patient', type: 'integer', min: 1, max: Number.MAX_SAFE_INTEGER },
  issuedOn: { label: 'Invoice date', type: 'date' },
  dueOn: { label: 'Due date', type: 'date' },
  discountPercent: { label: 'Discount', type: 'percent' },
  taxPercent: { label: 'Tax', type: 'percent' },
  notes: { label: 'Notes', type: 'text', max: 1000 },
};

const ITEM_RULES: Rules = {
  description: { label: 'Description', type: 'text', required: true },
  quantity: { label: 'Quantity', type: 'integer', min: 1, max: 1000 },
  unitPrice: { label: 'Price', type: 'integer', min: 0, max: MAX_CENTS },
};

const PAYMENT_RULES: Rules = {
  amount: { label: 'Amount', type: 'integer', min: 1, max: MAX_CENTS },
  method: { label: 'Payment method', type: 'choice', choices: PAYMENT_METHODS },
  paidOn: { label: 'Payment date', type: 'date' },
};

const APPOINTMENT_SQL = `
  SELECT a.*, p.name AS patientName, d.name AS doctorName
  FROM appointments a JOIN patients p ON p.id = a.patientId JOIN doctors d ON d.id = a.doctorId`;

const INVOICE_SQL = `
  SELECT i.*, p.name AS patientName, d.name AS doctorName,
    COALESCE((SELECT SUM(amount) FROM payments WHERE invoiceId = i.id), 0) AS paid
  FROM invoices i JOIN patients p ON p.id = i.patientId LEFT JOIN doctors d ON d.id = i.doctorId`;

type Row = Record<string, unknown>;

function toInvoice(row: Row): Invoice {
  const invoice = row as unknown as Invoice;
  return {
    ...invoice,
    number: `INV-${String(invoice.id).padStart(4, '0')}`,
    balance: invoice.total - invoice.paid,
    status: invoiceStatus(invoice.total, invoice.paid, invoice.dueOn, today()),
  };
}

function toStockItem(row: Row): InventoryItem {
  const item = row as unknown as InventoryItem;
  let status: InventoryItem['status'] = 'in stock';
  if (item.stock === 0) status = 'out of stock';
  else if (item.expiryDate < today()) status = 'expired';
  else if (item.stock <= item.reorderLevel) status = 'low';
  return { ...item, status };
}

export function createApp(db: Db) {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '100kb' }));

  // Browsers need permission before another website can send JSON here, and this server never
  // gives it. So asking for JSON stops other websites from changing the data.
  app.use('/api', (req, _res, next) => {
    const isJson = (req.headers['content-type'] ?? '').startsWith('application/json');
    if (req.method !== 'GET' && !isJson) {
      throw new ApiError(415, 'Send the request as JSON.');
    }
    next();
  });

  // ---------- shared reads ----------

  const all = (sql: string, ...values: (string | number)[]) => db.prepare(sql).all(...values) as Row[];
  const get = (sql: string, ...values: (string | number)[]) => db.prepare(sql).get(...values) as Row | undefined;

  const listInvoices = () => all(`${INVOICE_SQL} ORDER BY i.issuedOn DESC, i.id DESC`).map(toInvoice);

  function findInvoice(id: number) {
    const row = get(`${INVOICE_SQL} WHERE i.id = ?`, id);
    if (!row) throw new ApiError(404, 'This invoice was not found.');
    return {
      ...toInvoice(row),
      items: all('SELECT id, treatmentId, description, quantity, unitPrice FROM invoice_items WHERE invoiceId = ? ORDER BY id', id) as unknown as InvoiceItem[],
      payments: all('SELECT id, amount, method, paidOn FROM payments WHERE invoiceId = ? ORDER BY paidOn, id', id) as unknown as Payment[],
    };
  }

  function listResource(resource: string): unknown[] {
    if (resource === 'appointments') return all(`${APPOINTMENT_SQL} ORDER BY a.date DESC, a.time DESC`);
    const rows = all(`SELECT * FROM ${resource} ORDER BY ${RESOURCES[resource].order}`);
    return resource === 'inventory' ? rows.map(toStockItem) : rows;
  }

  function findRow(resource: string, id: number): unknown {
    const row = resource === 'appointments'
      ? get(`${APPOINTMENT_SQL} WHERE a.id = ?`, id)
      : get(`SELECT * FROM ${resource} WHERE id = ?`, id);
    if (!row) throw new ApiError(404, `This ${RESOURCES[resource].one} was not found.`);
    return resource === 'inventory' ? toStockItem(row) : row;
  }

  /** A doctor cannot have two booked appointments at the same time. */
  function checkFreeSlot(values: Values, ownId = 0) {
    if (values.status !== 'scheduled') return;
    const minutes = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3));
    const start = minutes(String(values.time));
    const end = start + Number(values.duration);
    const others = all(
      `${APPOINTMENT_SQL} WHERE a.doctorId = ? AND a.date = ? AND a.status = 'scheduled' AND a.id <> ?`,
      values.doctorId, values.date, ownId,
    ) as unknown as Appointment[];
    const clash = others.find((other) => {
      const otherStart = minutes(other.time);
      return start < otherStart + other.duration && otherStart < end;
    });
    if (clash) {
      throw new ApiError(409, `${clash.doctorName} already has an appointment at ${clash.time} on this day (${clash.duration} minutes).`);
    }
  }

  // ---------- dashboard, reports, notifications ----------

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.get('/api/summary', (_req, res) => {
    const invoices = listInvoices();
    const months = lastMonths(6);
    const received = new Map(
      all('SELECT substr(paidOn, 1, 7) AS month, SUM(amount) AS amount FROM payments GROUP BY month')
        .map((row) => [String(row.month), Number(row.amount)]),
    );
    res.json({
      received: received.get(months.at(-1)!) ?? 0,
      billed: invoices.filter((i) => i.issuedOn.startsWith(months.at(-1)!)).reduce((sum, i) => sum + i.total, 0),
      outstanding: invoices.reduce((sum, i) => sum + i.balance, 0),
      overdueCount: invoices.filter((i) => i.status === 'overdue').length,
      patients: Number(get('SELECT COUNT(*) AS count FROM patients')!.count),
      appointmentsToday: all(`${APPOINTMENT_SQL} WHERE a.date = ? ORDER BY a.time`, today()),
      lowStock: (listResource('inventory') as InventoryItem[]).filter((item) => item.status !== 'in stock').length,
      months: months.map((month) => ({ month, received: received.get(month) ?? 0 })),
      recentInvoices: invoices.slice(0, 5),
    });
  });

  app.get('/api/reports', (req, res) => {
    const from = req.query.from ?? addDays(today(), -90);
    const to = req.query.to ?? today();
    if (!isIsoDate(from) || !isIsoDate(to)) throw new ApiError(400, 'Choose two real dates.');
    if (from > to) throw new ApiError(400, 'The first date must be before the last date.');
    const invoices = listInvoices().filter((i) => i.issuedOn >= from && i.issuedOn <= to);
    const doctors = new Map<string, { name: string; invoices: number; amount: number }>();
    for (const invoice of invoices) {
      const key = invoice.doctorName ?? 'No doctor';
      const entry = doctors.get(key) ?? { name: key, invoices: 0, amount: 0 };
      entry.invoices += 1;
      entry.amount += invoice.total;
      doctors.set(key, entry);
    }
    const byMethod = all(
      `SELECT method AS name, COUNT(*) AS payments, SUM(amount) AS amount
       FROM payments WHERE paidOn BETWEEN ? AND ? GROUP BY method ORDER BY amount DESC`, from, to,
    );
    res.json({
      from,
      to,
      billed: invoices.reduce((sum, i) => sum + i.total, 0),
      received: byMethod.reduce((sum, row) => sum + Number(row.amount), 0),
      outstanding: invoices.reduce((sum, i) => sum + i.balance, 0),
      invoices: invoices.length,
      byTreatment: all(
        `SELECT it.description AS name, SUM(it.quantity) AS quantity, SUM(it.quantity * it.unitPrice) AS amount
         FROM invoice_items it JOIN invoices i ON i.id = it.invoiceId
         WHERE i.issuedOn BETWEEN ? AND ? GROUP BY it.description ORDER BY amount DESC`, from, to,
      ),
      byDoctor: [...doctors.values()].sort((a, b) => b.amount - a.amount),
      byMethod,
      appointments: APPOINTMENT_STATUSES.map((status) => ({
        status,
        count: Number(get('SELECT COUNT(*) AS count FROM appointments WHERE status = ? AND date BETWEEN ? AND ?', status, from, to)!.count),
      })),
    });
  });

  app.get('/api/notifications', (_req, res) => {
    const notices: Notice[] = [];
    for (const invoice of listInvoices().filter((i) => i.status === 'overdue')) {
      notices.push({
        id: `invoice-${invoice.id}`, level: 'critical', title: `${invoice.number} is overdue`,
        detail: `${invoice.patientName} should have paid by ${invoice.dueOn}.`, link: `/billing/${invoice.id}`,
      });
    }
    const soon = addDays(today(), 30);
    for (const item of listResource('inventory') as InventoryItem[]) {
      if (item.status !== 'in stock') {
        const text = { low: 'is running low', 'out of stock': 'is out of stock', expired: 'has expired' }[item.status];
        notices.push({
          id: `stock-${item.id}`, level: item.status === 'low' ? 'warning' : 'critical', title: `${item.name} ${text}`,
          detail: `${item.stock} left, reorder at ${item.reorderLevel}. Expiry date ${item.expiryDate}.`, link: '/inventory',
        });
      } else if (item.expiryDate <= soon) {
        notices.push({
          id: `expiry-${item.id}`, level: 'warning', title: `${item.name} expires soon`,
          detail: `Expiry date ${item.expiryDate}.`, link: '/inventory',
        });
      }
    }
    const tomorrow = addDays(today(), 1);
    const booked = all(`${APPOINTMENT_SQL} WHERE a.date IN (?, ?) AND a.status = 'scheduled' ORDER BY a.date, a.time`, today(), tomorrow) as unknown as Appointment[];
    for (const visit of booked) {
      notices.push({
        id: `visit-${visit.id}`, level: 'info',
        title: `${visit.patientName}: ${visit.type}`,
        detail: `${visit.date === tomorrow ? 'Tomorrow' : 'Today'} at ${visit.time} with ${visit.doctorName}.`, link: '/appointments',
      });
    }
    const order = { critical: 0, warning: 1, info: 2 };
    res.json(notices.sort((a, b) => order[a.level] - order[b.level]));
  });

  // ---------- settings ----------

  const readSettings = () => get(`SELECT ${Object.keys(SETTINGS_RULES).join(', ')} FROM settings WHERE id = 1`);

  app.get('/api/settings', (_req, res) => {
    res.json(readSettings());
  });

  app.put('/api/settings', (req, res) => {
    const values = validate(SETTINGS_RULES, req.body);
    const names = Object.keys(values);
    db.prepare(`UPDATE settings SET ${names.map((n) => `${n} = ?`).join(', ')} WHERE id = 1`).run(...Object.values(values));
    res.json(readSettings());
  });

  app.post('/api/demo/reset', (_req, res) => {
    resetDb(db);
    res.json({ ok: true });
  });

  // ---------- invoices and payments ----------

  app.get('/api/invoices', (_req, res) => {
    res.json(listInvoices());
  });

  app.get('/api/invoices/:id', (req, res) => {
    res.json(findInvoice(parseId(req.params.id)));
  });

  app.post('/api/invoices', (req, res) => {
    const values = validate(INVOICE_RULES, req.body);
    if (values.dueOn < values.issuedOn) throw new ApiError(400, 'The due date cannot be before the invoice date.');
    findRow('patients', Number(values.patientId));
    const doctorId = req.body.doctorId == null ? null : parseId(String(req.body.doctorId));
    if (doctorId !== null) findRow('doctors', doctorId);
    const rawItems: unknown = req.body.items;
    if (!Array.isArray(rawItems) || rawItems.length === 0) throw new ApiError(400, 'Add at least one line to the invoice.');
    if (rawItems.length > 100) throw new ApiError(400, 'An invoice can have at most 100 lines.');
    const items = rawItems.map((raw) => {
      const checked = validate(ITEM_RULES, raw);
      const treatmentId = raw.treatmentId == null ? null : parseId(String(raw.treatmentId));
      if (treatmentId !== null) findRow('treatments', treatmentId);
      return {
        treatmentId,
        description: String(checked.description),
        quantity: Number(checked.quantity),
        unitPrice: Number(checked.unitPrice),
      };
    });
    // The totals are always worked out here. Totals sent by the browser are ignored.
    const totals = invoiceTotals(items, Number(values.discountPercent), Number(values.taxPercent));
    if (totals.total < 1) throw new ApiError(400, 'The invoice total must be more than zero.');
    const id = transaction(db, () => {
      const { lastInsertRowid } = db.prepare(
        `INSERT INTO invoices (patientId, doctorId, issuedOn, dueOn, discountPercent, taxPercent, subtotal, discount, tax, total, notes)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      ).run(
        values.patientId, doctorId, values.issuedOn, values.dueOn, values.discountPercent, values.taxPercent,
        totals.subtotal, totals.discount, totals.tax, totals.total, values.notes,
      );
      const addItem = db.prepare(
        'INSERT INTO invoice_items (invoiceId, treatmentId, description, quantity, unitPrice) VALUES (?, ?, ?, ?, ?)',
      );
      for (const item of items) addItem.run(lastInsertRowid, item.treatmentId, item.description, item.quantity, item.unitPrice);
      return Number(lastInsertRowid);
    });
    res.status(201).json(findInvoice(id));
  });

  app.post('/api/invoices/:id/payments', (req, res) => {
    const invoice = findInvoice(parseId(req.params.id));
    const values = validate(PAYMENT_RULES, req.body);
    if (invoice.balance === 0) throw new ApiError(409, 'This invoice is already paid.');
    if (Number(values.amount) > invoice.balance) throw new ApiError(400, 'The payment is more than the amount still open.');
    if (values.paidOn > today()) throw new ApiError(400, 'The payment date cannot be in the future.');
    db.prepare('INSERT INTO payments (invoiceId, amount, method, paidOn) VALUES (?, ?, ?, ?)')
      .run(invoice.id, values.amount, values.method, values.paidOn);
    res.status(201).json(findInvoice(invoice.id));
  });

  app.delete('/api/invoices/:id', (req, res) => {
    const invoice = findInvoice(parseId(req.params.id));
    if (invoice.payments.length > 0) throw new ApiError(409, 'This invoice has payments, so it cannot be deleted.');
    db.prepare('DELETE FROM invoices WHERE id = ?').run(invoice.id);
    res.status(204).end();
  });

  // ---------- doctor profile and stock ----------

  app.get('/api/doctors/:id/profile', (req, res) => {
    const id = parseId(req.params.id);
    const doctor = findRow('doctors', id) as Doctor;
    const invoices = listInvoices().filter((invoice) => invoice.doctorId === id);
    const seen = get(
      `SELECT COUNT(DISTINCT patientId) AS patients, COUNT(*) AS completed
       FROM appointments WHERE doctorId = ? AND status = 'completed'`, id,
    )!;
    res.json({
      doctor,
      patients: seen.patients,
      completed: seen.completed,
      billed: invoices.reduce((sum, i) => sum + i.total, 0),
      received: invoices.reduce((sum, i) => sum + i.paid, 0),
      upcoming: all(`${APPOINTMENT_SQL} WHERE a.doctorId = ? AND a.date >= ? AND a.status = 'scheduled' ORDER BY a.date, a.time`, id, today()),
      recentInvoices: invoices.slice(0, 8),
    });
  });

  app.post('/api/inventory/:id/adjust', (req, res) => {
    const id = parseId(req.params.id);
    const item = findRow('inventory', id) as InventoryItem;
    const { change } = validate(
      { change: { label: 'Change', type: 'integer', min: -1_000_000, max: 1_000_000 } }, req.body,
    );
    const stock = item.stock + Number(change);
    if (stock < 0) throw new ApiError(400, `There are only ${item.stock} left.`);
    db.prepare('UPDATE inventory SET stock = ? WHERE id = ?').run(stock, id);
    res.json(findRow('inventory', id));
  });

  // ---------- patients, doctors, staff, treatments, inventory, appointments ----------

  app.param('resource', (_req, _res, next, resource: string) => {
    if (!Object.hasOwn(RESOURCES, resource)) throw new ApiError(404, 'This address does not exist.');
    next();
  });

  function checkAppointment(resource: string, values: Values, ownId = 0) {
    if (resource !== 'appointments') return;
    findRow('patients', Number(values.patientId));
    findRow('doctors', Number(values.doctorId));
    checkFreeSlot(values, ownId);
  }

  app.get('/api/:resource', (req, res) => {
    res.json(listResource(req.params.resource));
  });

  app.post('/api/:resource', (req, res) => {
    const { resource } = req.params;
    const values = validate(RESOURCES[resource].rules, req.body);
    checkAppointment(resource, values);
    const names = Object.keys(values);
    const { lastInsertRowid } = db
      .prepare(`INSERT INTO ${resource} (${names.join(', ')}) VALUES (${names.map(() => '?').join(', ')})`)
      .run(...Object.values(values));
    res.status(201).json(findRow(resource, Number(lastInsertRowid)));
  });

  app.put('/api/:resource/:id', (req, res) => {
    const { resource } = req.params;
    const id = parseId(req.params.id);
    findRow(resource, id);
    const values = validate(RESOURCES[resource].rules, req.body);
    checkAppointment(resource, values, id);
    const names = Object.keys(values);
    db.prepare(`UPDATE ${resource} SET ${names.map((n) => `${n} = ?`).join(', ')} WHERE id = ?`)
      .run(...Object.values(values), id);
    res.json(findRow(resource, id));
  });

  app.delete('/api/:resource/:id', (req, res) => {
    const { resource } = req.params;
    const id = parseId(req.params.id);
    findRow(resource, id);
    try {
      db.prepare(`DELETE FROM ${resource} WHERE id = ?`).run(id);
    } catch (error) {
      if (error instanceof Error && error.message.includes('FOREIGN KEY')) {
        throw new ApiError(409, `This ${RESOURCES[resource].one} is used in an appointment or invoice, so it cannot be deleted.`);
      }
      throw error;
    }
    res.status(204).end();
  });

  app.use('/api', () => {
    throw new ApiError(404, 'This address does not exist.');
  });

  // Express knows an error handler by its four parameters.
  app.use('/api', (error: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (error instanceof ApiError) {
      res.status(error.status).json({ error: error.message });
    } else if (error instanceof SyntaxError && 'body' in error) {
      res.status(400).json({ error: 'The request is not valid JSON.' });
    } else {
      console.error(error);
      res.status(500).json({ error: 'Something went wrong on the server.' });
    }
  });

  return app;
}

import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import { after, before, beforeEach, describe, it } from 'node:test';

import { invoiceStatus, invoiceTotals } from '../shared/money.ts';
import { createApp } from './app.ts';
import { addDays, isIsoDate, lastMonths, today } from './dates.ts';
import { openDb, resetDb } from './db.ts';

const db = openDb(':memory:');
const server = createApp(db).listen(0, '127.0.0.1');
let base = '';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function call(method: string, path: string, body?: unknown): Promise<{ status: number; data: any }> {
  const response = await fetch(base + path, {
    method,
    headers: method === 'GET' ? {} : { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await response.text();
  return { status: response.status, data: text ? JSON.parse(text) : null };
}

before(async () => {
  if (!server.listening) await new Promise((done) => server.once('listening', done));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
beforeEach(() => resetDb(db));
after(() => server.close());

const newInvoice = (changes = {}) => ({
  patientId: 1,
  doctorId: 1,
  issuedOn: today(),
  dueOn: addDays(today(), 15),
  discountPercent: 10,
  taxPercent: 5,
  notes: '',
  items: [
    { treatmentId: 2, description: 'Teeth Cleaning', quantity: 2, unitPrice: 9000 },
    { treatmentId: null, description: 'Toothbrush', quantity: 1, unitPrice: 333 },
  ],
  ...changes,
});

describe('money', () => {
  it('takes the discount off before it adds tax, in whole cents', () => {
    assert.deepEqual(
      invoiceTotals([{ quantity: 2, unitPrice: 9000 }, { quantity: 1, unitPrice: 333 }], 10, 5),
      { subtotal: 18333, discount: 1833, tax: 825, total: 17325 },
    );
  });

  it('gives the right status', () => {
    assert.equal(invoiceStatus(100, 100, '2026-01-01', '2026-06-01'), 'paid');
    assert.equal(invoiceStatus(100, 50, '2026-01-01', '2026-06-01'), 'overdue');
    assert.equal(invoiceStatus(100, 50, '2026-06-01', '2026-06-01'), 'partly paid');
    assert.equal(invoiceStatus(100, 0, '2026-07-01', '2026-06-01'), 'unpaid');
  });
});

describe('dates', () => {
  it('handles month ends and refuses dates that do not exist', () => {
    assert.equal(addDays('2026-12-31', 1), '2027-01-01');
    assert.deepEqual(lastMonths(3, '2026-01-31'), ['2025-11', '2025-12', '2026-01']);
    assert.equal(isIsoDate('2026-02-31'), false);
    assert.equal(isIsoDate('2028-02-29'), true);
  });
});

describe('invoices', () => {
  it('works out the total itself and ignores a total sent by the browser', async () => {
    const { status, data } = await call('POST', '/api/invoices', newInvoice({ total: 1, paid: 99999 }));
    assert.equal(status, 201);
    assert.equal(data.total, 17325);
    assert.equal(data.balance, 17325);
    assert.equal(data.status, 'unpaid');
    assert.equal(data.items.length, 2);
    assert.match(data.number, /^INV-\d{4}$/);
  });

  it('goes from unpaid to partly paid to paid', async () => {
    const { data: invoice } = await call('POST', '/api/invoices', newInvoice());
    const pay = (amount: number) =>
      call('POST', `/api/invoices/${invoice.id}/payments`, { amount, method: 'Card', paidOn: today() });
    assert.equal((await pay(7325)).data.status, 'partly paid');
    assert.equal((await pay(10001)).status, 400);
    const last = await pay(10000);
    assert.equal(last.data.status, 'paid');
    assert.equal(last.data.balance, 0);
    assert.equal((await pay(1)).status, 409);
  });

  it('can be deleted only while nothing is paid', async () => {
    const { data: invoice } = await call('POST', '/api/invoices', newInvoice());
    const { data: other } = await call('POST', '/api/invoices', newInvoice());
    await call('POST', `/api/invoices/${invoice.id}/payments`, { amount: 100, method: 'Cash', paidOn: today() });
    assert.equal((await call('DELETE', `/api/invoices/${invoice.id}`)).status, 409);
    assert.equal((await call('DELETE', `/api/invoices/${other.id}`)).status, 204);
    assert.equal((await call('GET', `/api/invoices/${other.id}`)).status, 404);
  });

  it('refuses bad input', async () => {
    const bad = [
      { items: [] }, { patientId: 9999 }, { dueOn: addDays(today(), -1) }, { discountPercent: 101 },
      { items: [{ description: 'x', quantity: 1.5, unitPrice: 100 }] },
      { items: [{ description: 'x', quantity: 1, unitPrice: -5 }] },
    ];
    for (const changes of bad) {
      const { status, data } = await call('POST', '/api/invoices', newInvoice(changes));
      assert.ok(status === 400 || status === 404, JSON.stringify(changes));
      assert.equal(typeof data.error, 'string');
    }
  });
});

describe('appointments', () => {
  const visit = (changes = {}) => ({
    patientId: 1, doctorId: 2, date: addDays(today(), 60), time: '10:00', duration: 30,
    type: 'Check-up', status: 'scheduled', notes: '', ...changes,
  });

  it('does not book one doctor twice at the same time', async () => {
    const first = await call('POST', '/api/appointments', visit());
    assert.equal(first.status, 201);
    assert.equal(first.data.doctorName, 'Dr. Sarah Johnson');
    assert.equal((await call('POST', '/api/appointments', visit({ time: '10:15' }))).status, 409);
    assert.equal((await call('POST', '/api/appointments', visit({ time: '10:30' }))).status, 201);
    assert.equal((await call('POST', '/api/appointments', visit({ doctorId: 3 }))).status, 201);
    // Changing an appointment must not clash with itself.
    assert.equal((await call('PUT', `/api/appointments/${first.data.id}`, visit({ notes: 'Bring X-ray' }))).status, 200);
  });
});

describe('lists', () => {
  it('creates, changes and deletes a patient', async () => {
    const patient = { name: ' Nina Test ', email: 'nina@mail.example', phone: '1', dateOfBirth: '1999-01-01' };
    const { data } = await call('POST', '/api/patients', patient);
    assert.equal(data.name, 'Nina Test');
    const changed = await call('PUT', `/api/patients/${data.id}`, { ...patient, phone: '2' });
    assert.equal(changed.data.phone, '2');
    assert.equal((await call('DELETE', `/api/patients/${data.id}`)).status, 204);
    assert.equal((await call('POST', '/api/patients', { ...patient, email: 'wrong' })).status, 400);
  });

  it('keeps a patient who has invoices', async () => {
    await call('POST', '/api/invoices', newInvoice());
    const { status, data } = await call('DELETE', '/api/patients/1');
    assert.equal(status, 409);
    assert.match(data.error, /cannot be deleted/);
  });

  it('never lets stock go below zero', async () => {
    const { data: items } = await call('GET', '/api/inventory');
    const gloves = items.find((item: { name: string }) => item.name === 'Gloves (box)');
    assert.equal(gloves.status, 'low');
    assert.equal((await call('POST', `/api/inventory/${gloves.id}/adjust`, { change: -19 })).status, 400);
    const empty = await call('POST', `/api/inventory/${gloves.id}/adjust`, { change: -18 });
    assert.equal(empty.data.status, 'out of stock');
  });

  it('answers unknown addresses with 404', async () => {
    for (const path of ['/api/secrets', '/api/constructor', '/api/patients/1/x', '/api/invoices/9999']) {
      assert.equal((await call('GET', path)).status, 404, path);
    }
  });
});

describe('overview', () => {
  it('has figures that agree with each other', async () => {
    const [{ data: summary }, { data: invoices }, { data: notices }] = await Promise.all(
      ['/api/summary', '/api/invoices', '/api/notifications'].map((path) => call('GET', path)),
    );
    const open = invoices.reduce((sum: number, i: { balance: number }) => sum + i.balance, 0);
    const overdue = invoices.filter((i: { status: string }) => i.status === 'overdue').length;
    assert.equal(summary.outstanding, open);
    assert.equal(summary.overdueCount, overdue);
    assert.equal(notices.filter((n: { id: string }) => n.id.startsWith('invoice-')).length, overdue);
    assert.equal(summary.months.length, 6);
    assert.equal(summary.months.at(-1).received, summary.received);
  });

  it('reports only on the chosen dates', async () => {
    const day = addDays(today(), 200);
    await call('POST', '/api/invoices', newInvoice({ issuedOn: day, dueOn: day }));
    const { data } = await call('GET', `/api/reports?from=${day}&to=${day}`);
    assert.equal(data.invoices, 1);
    assert.equal(data.billed, 17325);
    assert.deepEqual(data.byDoctor, [{ name: 'Dr. John Smith', invoices: 1, amount: 17325 }]);
    assert.equal((await call('GET', '/api/reports?from=2026-02-31&to=2026-03-01')).status, 400);
    assert.equal((await call('GET', '/api/reports?from=2026-03-02&to=2026-03-01')).status, 400);
  });

  it('saves settings', async () => {
    const { data: settings } = await call('GET', '/api/settings');
    const saved = await call('PUT', '/api/settings', { ...settings, currency: 'INR', taxPercent: 18 });
    assert.equal(saved.data.currency, 'INR');
    assert.equal(saved.data.taxPercent, 18);
    assert.equal((await call('PUT', '/api/settings', { ...settings, currency: 'XYZ' })).status, 400);
  });
});

it('refuses changes that are not sent as JSON', async () => {
  const response = await fetch(`${base}/api/demo/reset`, { method: 'POST' });
  assert.equal(response.status, 415);
});

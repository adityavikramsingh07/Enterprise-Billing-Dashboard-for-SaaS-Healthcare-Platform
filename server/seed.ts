import type { DatabaseSync } from 'node:sqlite';

import { invoiceTotals } from '../shared/money.ts';
import { addDays, today } from './dates.ts';

// Every person, address and number here is invented.

const PATIENTS = [
  ['Alice Brown', '1990-05-15'], ['Bob Wilson', '1985-09-22'], ['Sophia Martin', '1998-01-30'],
  ['Ravi Kumar', '1979-11-08'], ['Meera Nair', '1992-07-19'], ['Daniel Lee', '2001-03-03'],
  ['Fatima Khan', '1988-12-12'], ['George Miller', '1965-04-27'], ['Ananya Rao', '2010-08-05'],
  ['Carlos Diaz', '1973-02-14'], ['Hannah Scott', '1995-10-10'], ['Vikas Gupta', '1983-06-21'],
];

const DOCTORS = [
  ['Dr. John Smith', 'Orthodontist', 12, 15000, 'DDS', 'English, Spanish', 'Mon, Wed, Fri'],
  ['Dr. Sarah Johnson', 'Periodontist', 8, 17500, 'DMD', 'English, French', 'Tue, Thu, Sat'],
  ['Dr. Arjun Mehta', 'Endodontist', 10, 16000, 'MDS', 'English, Hindi', 'Mon, Tue, Thu'],
  ['Dr. Emily Clark', 'Pediatric Dentist', 6, 12000, 'DDS', 'English', 'Wed, Fri, Sat'],
] as const;

const STAFF = [
  ['Emily Davis', 'Dental Assistant'], ['Michael Chen', 'Receptionist'],
  ['Priya Sharma', 'Billing Clerk'], ['Tom Baker', 'Hygienist'],
];

const TREATMENTS = [
  ['Consultation', 'General', 20, 6000, 'First check and treatment plan'],
  ['Teeth Cleaning', 'Hygiene', 45, 9000, 'Scaling and polishing'],
  ['Filling', 'Restorative', 40, 14000, 'Tooth-coloured filling'],
  ['Root Canal', 'Endodontics', 90, 80000, 'Treatment for an infected tooth pulp'],
  ['Teeth Whitening', 'Cosmetic', 60, 35000, 'Whitening in the clinic'],
  ['Crown', 'Restorative', 60, 95000, 'Porcelain crown'],
  ['Tooth Extraction', 'Surgery', 30, 18000, 'Simple extraction'],
  ['Braces Adjustment', 'Orthodontics', 30, 11000, 'Monthly adjustment'],
] as const;

// name, category, stock, reorder level, days until it expires
const INVENTORY = [
  ['Surgical Masks', 'Protection', 420, 100, 300], ['Gloves (box)', 'Protection', 18, 25, 240],
  ['Hand Sanitizer', 'Hygiene', 0, 10, 200], ['Local Anaesthetic', 'Medicine', 60, 20, 20],
  ['Filling Material', 'Restorative', 35, 15, 400], ['Dental Floss', 'Hygiene', 150, 40, 700],
  ['X-ray Film', 'Imaging', 12, 12, 180], ['Fluoride Gel', 'Medicine', 25, 10, -12],
  ['Cotton Rolls', 'General', 500, 100, 900], ['Impression Paste', 'Restorative', 22, 10, 90],
] as const;

const METHODS = ['Card', 'Cash', 'Bank transfer', 'Insurance'];

/** Small repeatable number generator, so the sample data is the same every time. */
function makeRandom(seedValue: number): () => number {
  let state = seedValue;
  return () => {
    state = (state * 1103515245 + 12345) % 2147483648;
    return state / 2147483648;
  };
}

export function seed(db: DatabaseSync): void {
  const random = makeRandom(7);
  const pick = (count: number) => Math.floor(random() * count);
  const now = today();
  const mail = (name: string, domain: string) =>
    `${name.replace('Dr. ', '').toLowerCase().replaceAll(' ', '.')}@${domain}`;
  const phone = (n: number) => `+1 555 01${String(n).padStart(2, '0')}`;

  db.prepare('INSERT INTO settings VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)').run(
    'DentalERP Clinic', '123 Healthcare Street, Medical District', phone(0), 'contact@clinic.example',
    'USD', 5, 15, '9:00 AM - 6:00 PM', '9:00 AM - 2:00 PM', 'Closed',
  );

  const addPatient = db.prepare('INSERT INTO patients (name, email, phone, dateOfBirth) VALUES (?, ?, ?, ?)');
  PATIENTS.forEach(([name, born], i) => addPatient.run(name, mail(name, 'mail.example'), phone(i + 10), born));

  const addDoctor = db.prepare(
    `INSERT INTO doctors (name, specialization, experience, consultationFee, education, languages, availability, email, phone)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  );
  DOCTORS.forEach((doctor, i) => addDoctor.run(...doctor, mail(doctor[0], 'clinic.example'), phone(i + 40)));

  const addStaff = db.prepare('INSERT INTO staff (name, role, email, phone) VALUES (?, ?, ?, ?)');
  STAFF.forEach(([name, role], i) => addStaff.run(name, role, mail(name, 'clinic.example'), phone(i + 60)));

  const addTreatment = db.prepare(
    'INSERT INTO treatments (name, category, duration, price, description) VALUES (?, ?, ?, ?, ?)',
  );
  TREATMENTS.forEach((treatment) => addTreatment.run(...treatment));

  const addStock = db.prepare(
    'INSERT INTO inventory (name, category, stock, reorderLevel, expiryDate) VALUES (?, ?, ?, ?, ?)',
  );
  INVENTORY.forEach(([name, category, stock, level, days]) =>
    addStock.run(name, category, stock, level, addDays(now, days)));

  // Appointments from two weeks ago to one week from now. Each doctor has one patient per hour.
  const addAppointment = db.prepare(
    `INSERT INTO appointments (patientId, doctorId, date, time, duration, type, status, notes)
     VALUES (?, ?, ?, ?, ?, ?, ?, '')`,
  );
  for (let day = -14; day <= 7; day += 1) {
    for (let slot = 0; slot < 3; slot += 1) {
      const treatment = TREATMENTS[pick(TREATMENTS.length)];
      const roll = random();
      const past = roll < 0.8 ? 'completed' : roll < 0.9 ? 'cancelled' : 'no-show';
      addAppointment.run(
        pick(PATIENTS.length) + 1, ((day + 14 + slot) % DOCTORS.length) + 1, addDays(now, day),
        `${String(9 + slot * 2).padStart(2, '0')}:00`, Math.min(treatment[2], 60), treatment[0],
        day < 0 ? past : 'scheduled',
      );
    }
  }

  // Invoices over about six months. Older ones are mostly paid.
  const addInvoice = db.prepare(
    `INSERT INTO invoices (patientId, doctorId, issuedOn, dueOn, discountPercent, taxPercent, subtotal, discount, tax, total, notes)
     VALUES (?, ?, ?, ?, ?, 5, ?, ?, ?, ?, '')`,
  );
  const addItem = db.prepare(
    'INSERT INTO invoice_items (invoiceId, treatmentId, description, quantity, unitPrice) VALUES (?, ?, ?, ?, ?)',
  );
  const addPayment = db.prepare('INSERT INTO payments (invoiceId, amount, method, paidOn) VALUES (?, ?, ?, ?)');
  for (let daysAgo = 170; daysAgo >= 0; daysAgo -= 3) {
    const issuedOn = addDays(now, -daysAgo);
    const first = pick(TREATMENTS.length);
    const chosen = random() < 0.4 ? [first, (first + 1 + pick(TREATMENTS.length - 1)) % TREATMENTS.length] : [first];
    const items = chosen.map((index) => ({ index, quantity: 1 + (random() < 0.2 ? 1 : 0), unitPrice: TREATMENTS[index][3] }));
    const discountPercent = random() < 0.25 ? 10 : 0;
    const totals = invoiceTotals(items, discountPercent, 5);
    const { lastInsertRowid } = addInvoice.run(
      pick(PATIENTS.length) + 1, pick(DOCTORS.length) + 1, issuedOn, addDays(issuedOn, 15),
      discountPercent, totals.subtotal, totals.discount, totals.tax, totals.total,
    );
    const invoiceId = Number(lastInsertRowid);
    items.forEach(({ index, quantity, unitPrice }) =>
      addItem.run(invoiceId, index + 1, TREATMENTS[index][0], quantity, unitPrice));

    const roll = random();
    const chanceToPay = daysAgo > 30 ? 0.92 : 0.55;
    if (roll < chanceToPay) {
      addPayment.run(invoiceId, totals.total, METHODS[pick(4)], addDays(issuedOn, Math.min(pick(12), daysAgo)));
    } else if (roll < chanceToPay + 0.2) {
      addPayment.run(invoiceId, Math.round(totals.total / 2), METHODS[pick(4)], issuedOn);
    }
  }
}

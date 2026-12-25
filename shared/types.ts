import type { InvoiceStatus } from './money.ts';

export interface Patient {
  id: number;
  name: string;
  email: string;
  phone: string;
  dateOfBirth: string;
}

export interface Doctor {
  id: number;
  name: string;
  specialization: string;
  email: string;
  phone: string;
  experience: number;
  consultationFee: number; // cents
  education: string;
  languages: string;
  availability: string;
}

export interface StaffMember {
  id: number;
  name: string;
  role: string;
  email: string;
  phone: string;
}

export interface Treatment {
  id: number;
  name: string;
  category: string;
  duration: number; // minutes
  price: number; // cents
  description: string;
}

export type AppointmentStatus = 'scheduled' | 'completed' | 'cancelled' | 'no-show';

export interface Appointment {
  id: number;
  patientId: number;
  patientName: string;
  doctorId: number;
  doctorName: string;
  date: string;
  time: string;
  duration: number;
  type: string;
  status: AppointmentStatus;
  notes: string;
}

export type StockStatus = 'in stock' | 'low' | 'out of stock' | 'expired';

export interface InventoryItem {
  id: number;
  name: string;
  category: string;
  stock: number;
  reorderLevel: number;
  expiryDate: string;
  status: StockStatus;
}

export interface InvoiceItem {
  id: number;
  treatmentId: number | null;
  description: string;
  quantity: number;
  unitPrice: number;
}

export interface Payment {
  id: number;
  amount: number;
  method: string;
  paidOn: string;
}

export interface Invoice {
  id: number;
  number: string;
  patientId: number;
  patientName: string;
  doctorId: number | null;
  doctorName: string | null;
  issuedOn: string;
  dueOn: string;
  discountPercent: number;
  taxPercent: number;
  subtotal: number;
  discount: number;
  tax: number;
  total: number;
  paid: number;
  balance: number;
  status: InvoiceStatus;
  notes: string;
}

export interface InvoiceDetail extends Invoice {
  items: InvoiceItem[];
  payments: Payment[];
}

export interface Summary {
  received: number;
  billed: number;
  outstanding: number;
  overdueCount: number;
  patients: number;
  appointmentsToday: Appointment[];
  lowStock: number;
  months: { month: string; received: number }[];
  recentInvoices: Invoice[];
}

export interface Report {
  from: string;
  to: string;
  billed: number;
  received: number;
  outstanding: number;
  invoices: number;
  byTreatment: { name: string; quantity: number; amount: number }[];
  byDoctor: { name: string; invoices: number; amount: number }[];
  byMethod: { name: string; payments: number; amount: number }[];
  appointments: { status: AppointmentStatus; count: number }[];
}

export interface Notice {
  id: string;
  level: 'critical' | 'warning' | 'info';
  title: string;
  detail: string;
  link: string;
}

export interface Settings {
  clinicName: string;
  address: string;
  phone: string;
  email: string;
  currency: string;
  taxPercent: number;
  paymentDays: number;
  weekdayHours: string;
  saturdayHours: string;
  sundayHours: string;
}

export interface DoctorProfile {
  doctor: Doctor;
  patients: number;
  completed: number;
  billed: number;
  received: number;
  upcoming: Appointment[];
  recentInvoices: Invoice[];
}

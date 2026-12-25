import type { Appointment, Doctor, Patient } from '../../shared/types';
import { useApi } from '../api';
import ResourcePage, { type Column, type Field } from '../components/ResourcePage';
import { Loading, PageHeader, StatusChip } from '../components/ui';
import { formatDate, today } from '../format';

const columns: Column<Appointment>[] = [
  { label: 'Date', render: (visit) => formatDate(visit.date) },
  { label: 'Time', render: (visit) => visit.time },
  { label: 'Patient', render: (visit) => visit.patientName },
  { label: 'Doctor', render: (visit) => visit.doctorName },
  { label: 'Type', render: (visit) => visit.type },
  { label: 'Duration', render: (visit) => `${visit.duration} min` },
  { label: 'Status', render: (visit) => <StatusChip status={visit.status} /> },
];

export default function Appointments() {
  const patients = useApi<Patient[]>('/patients');
  const doctors = useApi<Doctor[]>('/doctors');

  if (!patients.data || !doctors.data) {
    return (
      <>
        <PageHeader title="Appointments" />
        <Loading
          error={patients.error ?? doctors.error}
          reload={() => {
            patients.reload();
            doctors.reload();
          }}
        />
      </>
    );
  }

  const options = (rows: { id: number; name: string }[]) => rows.map(({ id, name }) => ({ value: id, label: name }));
  const fields: Field[] = [
    { name: 'patientId', label: 'Patient', type: 'select', required: true, options: options(patients.data) },
    { name: 'doctorId', label: 'Doctor', type: 'select', required: true, options: options(doctors.data) },
    { name: 'date', label: 'Date', type: 'date', required: true, initial: today() },
    { name: 'time', label: 'Time', type: 'time', required: true, initial: '09:00' },
    { name: 'type', label: 'Type', required: true, initial: 'Check-up' },
    { name: 'duration', label: 'Duration (minutes)', type: 'number', required: true, initial: 30 },
    {
      name: 'status', label: 'Status', type: 'select', required: true, wide: true, initial: 'scheduled',
      options: ['scheduled', 'completed', 'cancelled', 'no-show'].map((value) => ({ value, label: value })),
    },
    { name: 'notes', label: 'Notes', type: 'multiline' },
  ];

  return (
    <ResourcePage<Appointment>
      resource="appointments"
      title="Appointments"
      one="appointment"
      columns={columns}
      fields={fields}
      searchText={(visit) => `${visit.patientName} ${visit.doctorName} ${visit.type} ${visit.status} ${visit.date} ${formatDate(visit.date)}`}
      rowName={(visit) => `appointment of ${visit.patientName} on ${formatDate(visit.date)}`}
    />
  );
}

import type { Patient } from '../../shared/types';
import ResourcePage, { type Column, type Field } from '../components/ResourcePage';
import { formatDate } from '../format';

const columns: Column<Patient>[] = [
  { label: 'Name', render: (patient) => patient.name },
  { label: 'Email', render: (patient) => patient.email },
  { label: 'Phone', render: (patient) => patient.phone },
  { label: 'Date of birth', render: (patient) => formatDate(patient.dateOfBirth) },
];

const fields: Field[] = [
  { name: 'name', label: 'Full name', required: true },
  { name: 'dateOfBirth', label: 'Date of birth', type: 'date', required: true },
  { name: 'email', label: 'Email', type: 'email' },
  { name: 'phone', label: 'Phone' },
];

export default function Patients() {
  return (
    <ResourcePage<Patient>
      resource="patients"
      title="Patients"
      one="patient"
      columns={columns}
      fields={fields}
      searchText={(patient) => `${patient.name} ${patient.email} ${patient.phone}`}
      rowName={(patient) => patient.name}
    />
  );
}

import { Link as MuiLink } from '@mui/material';
import { Link } from 'react-router-dom';

import type { Doctor } from '../../shared/types';
import ResourcePage, { type Field } from '../components/ResourcePage';
import { useMoney } from '../settings';

const fields: Field[] = [
  { name: 'name', label: 'Full name', required: true, initial: 'Dr. ' },
  { name: 'specialization', label: 'Specialization', required: true },
  { name: 'email', label: 'Email', type: 'email' },
  { name: 'phone', label: 'Phone' },
  { name: 'experience', label: 'Experience (years)', type: 'number', required: true, initial: 0 },
  { name: 'consultationFee', label: 'Consultation fee', type: 'money', required: true },
  { name: 'education', label: 'Education' },
  { name: 'languages', label: 'Languages' },
  { name: 'availability', label: 'Working days', wide: true, helperText: 'For example Mon, Wed, Fri' },
];

export default function Doctors() {
  const money = useMoney();
  return (
    <ResourcePage<Doctor>
      resource="doctors"
      title="Doctors"
      one="doctor"
      columns={[
        {
          label: 'Name',
          render: (doctor) => (
            <MuiLink component={Link} to={`/doctors/${doctor.id}`} sx={{ fontWeight: 600 }}>{doctor.name}</MuiLink>
          ),
        },
        { label: 'Specialization', render: (doctor) => doctor.specialization },
        { label: 'Working days', render: (doctor) => doctor.availability },
        { label: 'Experience', render: (doctor) => `${doctor.experience} years` },
        { label: 'Fee', render: (doctor) => money(doctor.consultationFee) },
        { label: 'Phone', render: (doctor) => doctor.phone },
      ]}
      fields={fields}
      searchText={(doctor) => `${doctor.name} ${doctor.specialization} ${doctor.availability} ${doctor.languages}`}
      rowName={(doctor) => doctor.name}
    />
  );
}

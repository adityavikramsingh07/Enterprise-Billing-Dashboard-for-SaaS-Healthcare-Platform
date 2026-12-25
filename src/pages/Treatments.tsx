import type { Treatment } from '../../shared/types';
import ResourcePage, { type Field } from '../components/ResourcePage';
import { useMoney } from '../settings';

const fields: Field[] = [
  { name: 'name', label: 'Name', required: true },
  { name: 'category', label: 'Category', required: true },
  { name: 'duration', label: 'Duration (minutes)', type: 'number', required: true, initial: 30 },
  { name: 'price', label: 'Price', type: 'money', required: true },
  { name: 'description', label: 'Description', type: 'multiline' },
];

export default function Treatments() {
  const money = useMoney();
  return (
    <ResourcePage<Treatment>
      resource="treatments"
      title="Treatments"
      one="treatment"
      columns={[
        { label: 'Name', render: (treatment) => treatment.name },
        { label: 'Category', render: (treatment) => treatment.category },
        { label: 'Duration', render: (treatment) => `${treatment.duration} min` },
        { label: 'Price', render: (treatment) => money(treatment.price) },
        { label: 'Description', render: (treatment) => treatment.description },
      ]}
      fields={fields}
      searchText={(treatment) => `${treatment.name} ${treatment.category} ${treatment.description}`}
      rowName={(treatment) => treatment.name}
    />
  );
}

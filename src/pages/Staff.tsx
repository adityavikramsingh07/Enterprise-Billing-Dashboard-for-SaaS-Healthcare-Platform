import type { StaffMember } from '../../shared/types';
import ResourcePage, { type Column, type Field } from '../components/ResourcePage';

const columns: Column<StaffMember>[] = [
  { label: 'Name', render: (member) => member.name },
  { label: 'Role', render: (member) => member.role },
  { label: 'Email', render: (member) => member.email },
  { label: 'Phone', render: (member) => member.phone },
];

const fields: Field[] = [
  { name: 'name', label: 'Full name', required: true },
  { name: 'role', label: 'Role', required: true },
  { name: 'email', label: 'Email', type: 'email' },
  { name: 'phone', label: 'Phone' },
];

export default function Staff() {
  return (
    <ResourcePage<StaffMember>
      resource="staff"
      title="Staff"
      one="staff member"
      columns={columns}
      fields={fields}
      searchText={(member) => `${member.name} ${member.role} ${member.email}`}
      rowName={(member) => member.name}
    />
  );
}

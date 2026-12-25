import { Alert, IconButton, Snackbar, Tooltip } from '@mui/material';
import { Minus, Plus } from 'lucide-react';
import { useState } from 'react';

import type { InventoryItem } from '../../shared/types';
import { request } from '../api';
import ResourcePage, { type Column, type Field } from '../components/ResourcePage';
import { StatusChip } from '../components/ui';
import { formatDate } from '../format';

const columns: Column<InventoryItem>[] = [
  { label: 'Name', render: (item) => item.name },
  { label: 'Category', render: (item) => item.category },
  { label: 'Stock', render: (item) => item.stock },
  { label: 'Reorder at', render: (item) => item.reorderLevel },
  { label: 'Expires', render: (item) => formatDate(item.expiryDate) },
  { label: 'Status', render: (item) => <StatusChip status={item.status} /> },
];

const fields: Field[] = [
  { name: 'name', label: 'Name', required: true },
  { name: 'category', label: 'Category', required: true },
  { name: 'stock', label: 'Stock', type: 'number', required: true, initial: 0 },
  { name: 'reorderLevel', label: 'Reorder at', type: 'number', required: true, initial: 10 },
  { name: 'expiryDate', label: 'Expiry date', type: 'date', required: true },
];

export default function Inventory() {
  const [error, setError] = useState('');

  const adjust = async (item: InventoryItem, change: number, reload: () => void) => {
    try {
      await request('POST', `/inventory/${item.id}/adjust`, { change });
      reload();
    } catch (problem) {
      setError((problem as Error).message);
    }
  };

  return (
    <>
      <ResourcePage<InventoryItem>
        resource="inventory"
        title="Inventory"
        one="item"
        columns={columns}
        fields={fields}
        searchText={(item) => `${item.name} ${item.category} ${item.status}`}
        rowName={(item) => item.name}
        rowActions={(item, reload) => (
          <>
            <Tooltip title="Use one">
              <span>
                <IconButton
                  size="small"
                  aria-label={`Use one ${item.name}`}
                  disabled={item.stock === 0}
                  onClick={() => adjust(item, -1, reload)}
                >
                  <Minus size={17} />
                </IconButton>
              </span>
            </Tooltip>
            <Tooltip title="Add one">
              <IconButton size="small" aria-label={`Add one ${item.name}`} onClick={() => adjust(item, 1, reload)}>
                <Plus size={17} />
              </IconButton>
            </Tooltip>
          </>
        )}
      />
      <Snackbar open={error !== ''} autoHideDuration={6000} onClose={() => setError('')}>
        <Alert severity="error" onClose={() => setError('')}>{error}</Alert>
      </Snackbar>
    </>
  );
}

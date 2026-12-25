import { Button, InputAdornment, MenuItem, Paper, TablePagination, TextField } from '@mui/material';
import { Download, Plus, Search } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';

import type { Invoice } from '../../shared/types';
import { useApi } from '../api';
import InvoiceTable from '../components/InvoiceTable';
import { Loading, PageHeader } from '../components/ui';
import { downloadCsv, moneyInput, today } from '../format';

const STATUSES = ['all', 'unpaid', 'partly paid', 'overdue', 'paid'];

export default function Billing() {
  const { data, error, reload } = useApi<Invoice[]>('/invoices');
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('all');
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(10);

  const text = search.trim().toLowerCase();
  const rows = data?.filter((invoice) =>
    (status === 'all' || invoice.status === status)
    && `${invoice.number} ${invoice.patientName} ${invoice.doctorName ?? ''}`.toLowerCase().includes(text)) ?? [];
  const currentPage = Math.min(page, Math.max(0, Math.ceil(rows.length / pageSize) - 1));

  const save = () => downloadCsv(`invoices-${today()}.csv`, [
    ['Invoice', 'Patient', 'Doctor', 'Date', 'Due', 'Total', 'Paid', 'Open', 'Status'],
    ...rows.map((i) => [
      i.number, i.patientName, i.doctorName ?? '', i.issuedOn, i.dueOn,
      moneyInput(i.total), moneyInput(i.paid), moneyInput(i.balance), i.status,
    ]),
  ]);

  return (
    <>
      <PageHeader title="Billing">
        <Button variant="outlined" startIcon={<Download size={18} />} disabled={rows.length === 0} onClick={save}>
          Save as CSV
        </Button>
        <Button component={Link} to="/billing/new" variant="contained" startIcon={<Plus size={18} />}>New invoice</Button>
      </PageHeader>
      {!data ? <Loading error={error} reload={reload} /> : (
        <Paper>
          <Paper square elevation={0} sx={{ border: 0, p: 2, display: 'flex', flexWrap: 'wrap', gap: 1.5, bgcolor: 'transparent' }}>
            <TextField
              size="small"
              placeholder="Search invoice, patient or doctor"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              sx={{ flexGrow: 1, maxWidth: 380 }}
              slotProps={{
                htmlInput: { 'aria-label': 'Search invoices' },
                input: { startAdornment: <InputAdornment position="start"><Search size={18} /></InputAdornment> },
              }}
            />
            <TextField
              select
              size="small"
              label="Status"
              value={status}
              onChange={(event) => setStatus(event.target.value)}
              sx={{ minWidth: 140 }}
            >
              {STATUSES.map((value) => <MenuItem key={value} value={value}>{value}</MenuItem>)}
            </TextField>
          </Paper>
          <InvoiceTable
            invoices={rows.slice(currentPage * pageSize, (currentPage + 1) * pageSize)}
            empty={data.length ? 'No invoice matches.' : 'No invoices yet.'}
          />
          <TablePagination
            component="div"
            count={rows.length}
            page={currentPage}
            rowsPerPage={pageSize}
            rowsPerPageOptions={[10, 25, 50]}
            onPageChange={(_event, next) => setPage(next)}
            onRowsPerPageChange={(event) => {
              setPageSize(Number(event.target.value));
              setPage(0);
            }}
          />
        </Paper>
      )}
    </>
  );
}

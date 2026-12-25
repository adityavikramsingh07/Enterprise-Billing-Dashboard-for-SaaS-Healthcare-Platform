import { Button, Grid, Paper, TextField, Typography } from '@mui/material';
import { Download } from 'lucide-react';
import { useState } from 'react';

import type { Report } from '../../shared/types';
import { useApi } from '../api';
import { BarList, Loading, PageHeader, StatCard } from '../components/ui';
import { addDays, downloadCsv, moneyInput, today } from '../format';
import { useMoney } from '../settings';

export default function Reports() {
  const money = useMoney();
  const [from, setFrom] = useState(() => addDays(today(), -90));
  const [to, setTo] = useState(today);
  const { data, error, reload } = useApi<Report>(`/reports?from=${from}&to=${to}`);

  const save = (report: Report) => downloadCsv(`report-${report.from}-to-${report.to}.csv`, [
    ['Report', `${report.from} to ${report.to}`, ''],
    ['Billed', moneyInput(report.billed), ''],
    ['Received', moneyInput(report.received), ''],
    ['Still open', moneyInput(report.outstanding), ''],
    ['Treatment', 'Amount before discount and tax', 'Quantity'],
    ...report.byTreatment.map((row) => [row.name, moneyInput(row.amount), row.quantity]),
    ['Doctor', 'Billed', 'Invoices'],
    ...report.byDoctor.map((row) => [row.name, moneyInput(row.amount), row.invoices]),
    ['Paid by', 'Received', 'Payments'],
    ...report.byMethod.map((row) => [row.name, moneyInput(row.amount), row.payments]),
  ]);

  return (
    <>
      <PageHeader title="Reports">
        <TextField
          size="small" type="date" label="From" value={from} sx={{ bgcolor: 'white' }}
          onChange={(event) => event.target.value && setFrom(event.target.value)}
          slotProps={{ inputLabel: { shrink: true } }}
        />
        <TextField
          size="small" type="date" label="To" value={to} sx={{ bgcolor: 'white' }}
          onChange={(event) => event.target.value && setTo(event.target.value)}
          slotProps={{ inputLabel: { shrink: true } }}
        />
        <Button variant="outlined" startIcon={<Download size={18} />} disabled={!data || !!error} onClick={() => data && save(data)}>
          Save as CSV
        </Button>
      </PageHeader>

      {!data || error ? <Loading error={error} reload={reload} /> : (
        <Grid container spacing={2.5}>
          <Grid size={{ xs: 6, lg: 3 }}><StatCard label="Billed" value={money(data.billed)} note={`${data.invoices} invoices`} /></Grid>
          <Grid size={{ xs: 6, lg: 3 }}><StatCard label="Received" value={money(data.received)} note="Payments in these dates" /></Grid>
          <Grid size={{ xs: 6, lg: 3 }}><StatCard label="Still open" value={money(data.outstanding)} note="From these invoices" /></Grid>
          <Grid size={{ xs: 6, lg: 3 }}>
            <StatCard
              label="Visits completed"
              value={data.appointments.find((row) => row.status === 'completed')?.count ?? 0}
              note={`${data.appointments.find((row) => row.status === 'no-show')?.count ?? 0} did not come`}
            />
          </Grid>
          <Grid size={{ xs: 12, lg: 6 }}>
            <Paper sx={{ p: 2.5, height: '100%' }}>
              <Typography variant="h6" component="h2">Billed by treatment</Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>Before discount and tax</Typography>
              <BarList
                empty="No invoices in these dates."
                rows={data.byTreatment.map((row) => ({ name: row.name, value: row.amount, label: money(row.amount), note: `${row.quantity} times` }))}
              />
            </Paper>
          </Grid>
          <Grid size={{ xs: 12, lg: 6 }} sx={{ display: 'grid', gap: 2.5, alignContent: 'start' }}>
            <Paper sx={{ p: 2.5 }}>
              <Typography variant="h6" component="h2" sx={{ mb: 2 }}>Billed by doctor</Typography>
              <BarList
                empty="No invoices in these dates."
                rows={data.byDoctor.map((row) => ({ name: row.name, value: row.amount, label: money(row.amount), note: `${row.invoices} invoices` }))}
              />
            </Paper>
            <Paper sx={{ p: 2.5 }}>
              <Typography variant="h6" component="h2" sx={{ mb: 2 }}>Received by payment type</Typography>
              <BarList
                empty="No payments in these dates."
                rows={data.byMethod.map((row) => ({ name: row.name, value: row.amount, label: money(row.amount), note: `${row.payments} payments` }))}
              />
            </Paper>
          </Grid>
        </Grid>
      )}
    </>
  );
}

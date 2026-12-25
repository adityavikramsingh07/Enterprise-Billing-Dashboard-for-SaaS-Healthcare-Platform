import { Box, Button, Grid, Link as MuiLink, Paper, Typography } from '@mui/material';
import { Plus } from 'lucide-react';
import { Link } from 'react-router-dom';

import type { Summary } from '../../shared/types';
import { useApi } from '../api';
import InvoiceTable from '../components/InvoiceTable';
import MonthlyChart from '../components/MonthlyChart';
import { Loading, PageHeader, StatCard, StatusChip } from '../components/ui';
import { useMoney } from '../settings';

export default function Dashboard() {
  const money = useMoney();
  const { data, error, reload } = useApi<Summary>('/summary');

  return (
    <>
      <PageHeader title="Dashboard">
        <Button component={Link} to="/billing/new" variant="contained" startIcon={<Plus size={18} />}>New invoice</Button>
      </PageHeader>
      {!data ? <Loading error={error} reload={reload} /> : (
        <Grid container spacing={2.5}>
          <Grid size={{ xs: 12, sm: 6, lg: 3 }}>
            <StatCard label="Received this month" value={money(data.received)} note={`${money(data.billed)} billed`} />
          </Grid>
          <Grid size={{ xs: 12, sm: 6, lg: 3 }}>
            <StatCard label="Still to be paid" value={money(data.outstanding)} note={`${data.overdueCount} invoices overdue`} />
          </Grid>
          <Grid size={{ xs: 12, sm: 6, lg: 3 }}>
            <StatCard label="Appointments today" value={data.appointmentsToday.length} note={`${data.patients} patients in total`} />
          </Grid>
          <Grid size={{ xs: 12, sm: 6, lg: 3 }}>
            <StatCard label="Stock to check" value={data.lowStock} note={<MuiLink component={Link} to="/inventory">Open inventory</MuiLink>} />
          </Grid>

          <Grid size={{ xs: 12, lg: 7 }}>
            <Paper sx={{ p: 2.5, height: '100%' }}>
              <Typography variant="h6" component="h2" sx={{ mb: 2 }}>Money received per month</Typography>
              <MonthlyChart months={data.months} />
            </Paper>
          </Grid>
          <Grid size={{ xs: 12, lg: 5 }}>
            <Paper sx={{ p: 2.5, height: '100%' }}>
              <Typography variant="h6" component="h2" sx={{ mb: 1 }}>Today</Typography>
              {data.appointmentsToday.length === 0 && (
                <Typography color="text.secondary">No appointments today.</Typography>
              )}
              {data.appointmentsToday.map((visit) => (
                <Box
                  key={visit.id}
                  sx={{ display: 'flex', alignItems: 'center', gap: 2, py: 1.5, borderTop: '1px solid #eceef4' }}
                >
                  <Typography sx={{ fontWeight: 600, fontVariantNumeric: 'tabular-nums' }}>{visit.time}</Typography>
                  <Box sx={{ flexGrow: 1, minWidth: 0 }}>
                    <Typography>{visit.patientName}</Typography>
                    <Typography variant="body2" color="text.secondary">{visit.type}, {visit.doctorName}</Typography>
                  </Box>
                  <StatusChip status={visit.status} />
                </Box>
              ))}
            </Paper>
          </Grid>

          <Grid size={12}>
            <Paper>
              <Typography variant="h6" component="h2" sx={{ p: 2.5, pb: 1.5 }}>Latest invoices</Typography>
              <InvoiceTable invoices={data.recentInvoices} empty="No invoices yet." />
            </Paper>
          </Grid>
        </Grid>
      )}
    </>
  );
}

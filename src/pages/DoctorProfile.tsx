import { Avatar, Box, Grid, Paper, Typography } from '@mui/material';
import { useParams } from 'react-router-dom';

import type { DoctorProfile as Profile } from '../../shared/types';
import { useApi } from '../api';
import InvoiceTable from '../components/InvoiceTable';
import { Loading, PageHeader, StatCard } from '../components/ui';
import { formatDate } from '../format';
import { useMoney } from '../settings';

export default function DoctorProfile() {
  const { id } = useParams();
  const money = useMoney();
  const { data, error, reload } = useApi<Profile>(`/doctors/${id}/profile`);
  if (!data) {
    return (
      <>
        <PageHeader title="Doctor" />
        <Loading error={error} reload={reload} />
      </>
    );
  }

  const { doctor } = data;
  const initials = doctor.name.replace('Dr. ', '').split(' ').map((part) => part[0]).slice(0, 2).join('');
  const facts = [
    ['Email', doctor.email], ['Phone', doctor.phone], ['Working days', doctor.availability],
    ['Experience', `${doctor.experience} years`], ['Education', doctor.education], ['Languages', doctor.languages],
    ['Consultation fee', money(doctor.consultationFee)],
  ].filter(([, value]) => value);

  return (
    <>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mb: 3 }}>
        <Avatar sx={{ width: 64, height: 64, bgcolor: 'primary.main' }}>{initials}</Avatar>
        <Box>
          <Typography variant="h4" component="h1">{doctor.name}</Typography>
          <Typography color="text.secondary">{doctor.specialization}</Typography>
        </Box>
      </Box>
      <Grid container spacing={2.5}>
        <Grid size={{ xs: 6, lg: 3 }}><StatCard label="Patients seen" value={data.patients} /></Grid>
        <Grid size={{ xs: 6, lg: 3 }}><StatCard label="Visits completed" value={data.completed} /></Grid>
        <Grid size={{ xs: 6, lg: 3 }}><StatCard label="Billed" value={money(data.billed)} /></Grid>
        <Grid size={{ xs: 6, lg: 3 }}><StatCard label="Received" value={money(data.received)} /></Grid>
        <Grid size={{ xs: 12, md: 5 }}>
          <Paper sx={{ p: 2.5, height: '100%' }}>
            <Typography variant="h6" component="h2" sx={{ mb: 1 }}>Details</Typography>
            <Box component="dl" sx={{ m: 0, display: 'grid', gridTemplateColumns: 'max-content 1fr', columnGap: 3, rowGap: 1 }}>
              {facts.map(([label, value]) => [
                <Typography key={`${label}-name`} component="dt" variant="body2" color="text.secondary">{label}</Typography>,
                <Typography key={label} component="dd" variant="body2" sx={{ m: 0, overflowWrap: 'anywhere' }}>{value}</Typography>,
              ])}
            </Box>
          </Paper>
        </Grid>
        <Grid size={{ xs: 12, md: 7 }}>
          <Paper sx={{ p: 2.5, height: '100%' }}>
            <Typography variant="h6" component="h2" sx={{ mb: 1 }}>Next appointments</Typography>
            {data.upcoming.length === 0 && <Typography color="text.secondary">Nothing booked.</Typography>}
            {data.upcoming.map((visit) => (
              <Box key={visit.id} sx={{ display: 'flex', justifyContent: 'space-between', gap: 2, py: 1.25, borderTop: '1px solid #eceef4' }}>
                <Typography variant="body2">{visit.patientName}, {visit.type}</Typography>
                <Typography variant="body2" color="text.secondary" sx={{ whiteSpace: 'nowrap' }}>
                  {formatDate(visit.date)}, {visit.time}
                </Typography>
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
    </>
  );
}

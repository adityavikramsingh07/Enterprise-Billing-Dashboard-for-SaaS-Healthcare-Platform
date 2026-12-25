import { Alert, Box, Button, Grid, MenuItem, Paper, TextField, Typography } from '@mui/material';
import { type FormEvent, useState } from 'react';

import type { Settings as SettingsData } from '../../shared/types';
import { request } from '../api';
import { ConfirmDialog, PageHeader } from '../components/ui';
import { useSettings } from '../settings';

type TextName = Exclude<keyof SettingsData, 'taxPercent' | 'paymentDays'>;

export default function Settings() {
  const { settings, reload } = useSettings();
  const [form, setForm] = useState({ ...settings, taxPercent: String(settings.taxPercent), paymentDays: String(settings.paymentDays) });
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [resetting, setResetting] = useState(false);

  const save = async (event: FormEvent) => {
    event.preventDefault();
    try {
      await request('PUT', '/settings', { ...form, taxPercent: Number(form.taxPercent), paymentDays: Number(form.paymentDays) });
      reload();
      setMessage({ ok: true, text: 'Saved.' });
    } catch (problem) {
      setMessage({ ok: false, text: (problem as Error).message });
    }
  };

  const change = (name: keyof typeof form) => (event: { target: { value: string } }) => {
    setForm({ ...form, [name]: event.target.value });
    setMessage(null);
  };
  const text = (name: TextName, label: string, size: number, required = false) => (
    <Grid size={{ xs: 12, sm: size }}>
      <TextField fullWidth label={label} required={required} value={form[name]} onChange={change(name)} />
    </Grid>
  );

  return (
    <Box component="form" onSubmit={save} sx={{ maxWidth: 900 }}>
      <PageHeader title="Settings" />
      <Paper sx={{ p: 2.5, mb: 2.5 }}>
        <Typography variant="h6" component="h2" sx={{ mb: 2 }}>Clinic</Typography>
        <Grid container spacing={2}>
          {text('clinicName', 'Clinic name', 12, true)}
          {text('address', 'Address', 12)}
          {text('phone', 'Phone', 6)}
          {text('email', 'Email', 6)}
        </Grid>
      </Paper>
      <Paper sx={{ p: 2.5, mb: 2.5 }}>
        <Typography variant="h6" component="h2" sx={{ mb: 2 }}>Invoices</Typography>
        <Grid container spacing={2}>
          <Grid size={{ xs: 12, sm: 4 }}>
            <TextField
              select fullWidth label="Currency" value={form.currency} onChange={change('currency')}
              helperText="Changes the sign only. Amounts are not converted."
            >
              {['USD', 'INR', 'EUR', 'GBP'].map((value) => <MenuItem key={value} value={value}>{value}</MenuItem>)}
            </TextField>
          </Grid>
          <Grid size={{ xs: 6, sm: 4 }}>
            <TextField
              fullWidth required type="number" label="Tax %" value={form.taxPercent} onChange={change('taxPercent')}
              helperText="Used for new invoices" slotProps={{ htmlInput: { min: 0, max: 100, step: 'any' } }}
            />
          </Grid>
          <Grid size={{ xs: 6, sm: 4 }}>
            <TextField
              fullWidth required type="number" label="Days to pay" value={form.paymentDays} onChange={change('paymentDays')}
              helperText="Sets the due date" slotProps={{ htmlInput: { min: 0, max: 365 } }}
            />
          </Grid>
        </Grid>
      </Paper>
      <Paper sx={{ p: 2.5, mb: 2.5 }}>
        <Typography variant="h6" component="h2" sx={{ mb: 2 }}>Opening hours</Typography>
        <Grid container spacing={2}>
          {text('weekdayHours', 'Monday to Friday', 4)}
          {text('saturdayHours', 'Saturday', 4)}
          {text('sundayHours', 'Sunday', 4)}
        </Grid>
      </Paper>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 2, alignItems: 'center', justifyContent: 'space-between' }}>
        <Button color="error" onClick={() => setResetting(true)}>Reset sample data</Button>
        <Box sx={{ display: 'flex', gap: 2, alignItems: 'center' }}>
          {message && <Alert severity={message.ok ? 'success' : 'error'} sx={{ py: 0 }}>{message.text}</Alert>}
          <Button type="submit" variant="contained">Save changes</Button>
        </Box>
      </Box>
      {resetting && (
        <ConfirmDialog
          title="Reset sample data?"
          text="Everything you added or changed is removed, and the sample data comes back."
          action="Reset"
          onConfirm={async () => {
            await request('POST', '/demo/reset');
            window.location.assign('/');
          }}
          onClose={() => setResetting(false)}
        />
      )}
    </Box>
  );
}

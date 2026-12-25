import { Alert, Autocomplete, Box, Button, Divider, Grid, IconButton, MenuItem, Paper, TextField, Typography } from '@mui/material';
import { Plus, X } from 'lucide-react';
import { type FormEvent, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';

import { invoiceTotals } from '../../shared/money';
import type { Doctor, InvoiceDetail, Patient, Treatment } from '../../shared/types';
import { request, useApi } from '../api';
import { Loading, PageHeader } from '../components/ui';
import { addDays, moneyInput, parseMoney, today } from '../format';
import { useMoney, useSettings } from '../settings';

interface Line {
  key: number;
  treatmentId: number | null;
  description: string;
  quantity: string;
  price: string;
}

const emptyLine = (key: number): Line => ({ key, treatmentId: null, description: '', quantity: '1', price: '' });

export default function NewInvoice() {
  const money = useMoney();
  const navigate = useNavigate();
  const { settings } = useSettings();
  const patients = useApi<Patient[]>('/patients');
  const doctors = useApi<Doctor[]>('/doctors');
  const treatments = useApi<Treatment[]>('/treatments');

  const [patient, setPatient] = useState<Patient | null>(null);
  const [doctorId, setDoctorId] = useState('');
  const [issuedOn, setIssuedOn] = useState(today);
  const [dueOn, setDueOn] = useState(() => addDays(today(), settings.paymentDays));
  const [discount, setDiscount] = useState('0');
  const [tax, setTax] = useState(String(settings.taxPercent));
  const [notes, setNotes] = useState('');
  const [lines, setLines] = useState<Line[]>([emptyLine(0)]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (!patients.data || !doctors.data || !treatments.data) {
    return (
      <>
        <PageHeader title="New invoice" />
        <Loading
          error={patients.error ?? doctors.error ?? treatments.error}
          reload={() => [patients, doctors, treatments].forEach((list) => list.reload())}
        />
      </>
    );
  }

  const changeLine = (key: number, change: Partial<Line>) =>
    setLines(lines.map((line) => (line.key === key ? { ...line, ...change } : line)));

  const items = lines.map((line) => ({
    treatmentId: line.treatmentId,
    description: line.description,
    quantity: Number(line.quantity),
    unitPrice: parseMoney(line.price) ?? 0,
  }));
  const totals = invoiceTotals(items, Number(discount) || 0, Number(tax) || 0);

  const save = async (event: FormEvent) => {
    event.preventDefault();
    if (!patient) {
      setError('Choose a patient.');
      return;
    }
    if (lines.some((line) => parseMoney(line.price) === null)) {
      setError('Every line needs a price such as 120 or 120.50.');
      return;
    }
    setBusy(true);
    try {
      const invoice = await request<InvoiceDetail>('POST', '/invoices', {
        patientId: patient.id,
        doctorId: doctorId ? Number(doctorId) : null,
        issuedOn,
        dueOn,
        discountPercent: Number(discount),
        taxPercent: Number(tax),
        notes,
        items,
      });
      navigate(`/billing/${invoice.id}`);
    } catch (problem) {
      setError((problem as Error).message);
      setBusy(false);
    }
  };

  return (
    <Box component="form" onSubmit={save} sx={{ maxWidth: 1000 }}>
      <PageHeader title="New invoice" />
      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
      <Paper sx={{ p: 2.5, mb: 2.5 }}>
        <Grid container spacing={2}>
          <Grid size={{ xs: 12, sm: 6 }}>
            <Autocomplete
              options={patients.data}
              value={patient}
              onChange={(_event, value) => setPatient(value)}
              getOptionLabel={(option) => option.name}
              getOptionKey={(option) => option.id}
              isOptionEqualToValue={(option, value) => option.id === value.id}
              renderInput={(params) => <TextField {...params} label="Patient" required />}
            />
          </Grid>
          <Grid size={{ xs: 12, sm: 6 }}>
            <TextField select fullWidth label="Doctor" value={doctorId} onChange={(event) => setDoctorId(event.target.value)}>
              <MenuItem value="">No doctor</MenuItem>
              {doctors.data.map((doctor) => <MenuItem key={doctor.id} value={String(doctor.id)}>{doctor.name}</MenuItem>)}
            </TextField>
          </Grid>
          <Grid size={{ xs: 6 }}>
            <TextField
              fullWidth required type="date" label="Invoice date" value={issuedOn}
              onChange={(event) => setIssuedOn(event.target.value)}
              slotProps={{ inputLabel: { shrink: true } }}
            />
          </Grid>
          <Grid size={{ xs: 6 }}>
            <TextField
              fullWidth required type="date" label="Due date" value={dueOn}
              onChange={(event) => setDueOn(event.target.value)}
              slotProps={{ inputLabel: { shrink: true } }}
            />
          </Grid>
        </Grid>
      </Paper>

      <Paper sx={{ p: 2.5, mb: 2.5 }}>
        <Typography variant="h6" component="h2" sx={{ mb: 2 }}>Lines</Typography>
        {lines.map((line, index) => (
          <Grid container spacing={1.5} key={line.key} sx={{ mb: 2, alignItems: 'center' }}>
            <Grid size={{ xs: 12, sm: 6 }}>
              <Autocomplete
                freeSolo
                options={treatments.data!}
                getOptionLabel={(option) => (typeof option === 'string' ? option : option.name)}
                getOptionKey={(option) => (typeof option === 'string' ? option : option.id)}
                inputValue={line.description}
                onInputChange={(_event, value, reason) => {
                  if (reason !== 'input' && reason !== 'clear') return;
                  changeLine(line.key, { description: value, treatmentId: null });
                }}
                onChange={(_event, value) => {
                  if (value && typeof value !== 'string') {
                    changeLine(line.key, { treatmentId: value.id, description: value.name, price: moneyInput(value.price) });
                  }
                }}
                renderInput={(params) => (
                  <TextField {...params} required size="small" label={`Line ${index + 1}`} placeholder="Choose a treatment or type" />
                )}
              />
            </Grid>
            <Grid size={{ xs: 3, sm: 1.5 }}>
              <TextField
                required fullWidth size="small" type="number" label="Quantity" value={line.quantity}
                onChange={(event) => changeLine(line.key, { quantity: event.target.value })}
                slotProps={{ htmlInput: { min: 1, max: 1000 } }}
              />
            </Grid>
            <Grid size={{ xs: 4, sm: 2 }}>
              <TextField
                required fullWidth size="small" label="Price" value={line.price}
                onChange={(event) => changeLine(line.key, { price: event.target.value })}
                slotProps={{ htmlInput: { inputMode: 'decimal' } }}
              />
            </Grid>
            <Grid size={{ xs: 3, sm: 1.75 }} sx={{ textAlign: 'right' }}>
              <Typography sx={{ fontVariantNumeric: 'tabular-nums' }}>
                {money(items[index].quantity * items[index].unitPrice)}
              </Typography>
            </Grid>
            <Grid size={{ xs: 2, sm: 0.75 }}>
              <IconButton
                aria-label={`Remove line ${index + 1}`}
                disabled={lines.length === 1}
                onClick={() => setLines(lines.filter((other) => other.key !== line.key))}
              >
                <X size={18} />
              </IconButton>
            </Grid>
          </Grid>
        ))}
        <Button startIcon={<Plus size={18} />} onClick={() => setLines([...lines, emptyLine(Math.max(...lines.map((l) => l.key)) + 1)])}>
          Add line
        </Button>

        <Divider sx={{ my: 2.5 }} />
        <Grid container spacing={2}>
          <Grid size={{ xs: 12, sm: 7 }}>
            <Box sx={{ display: 'flex', gap: 2, mb: 2 }}>
              <TextField
                size="small" type="number" label="Discount %" value={discount}
                onChange={(event) => setDiscount(event.target.value)}
                slotProps={{ htmlInput: { min: 0, max: 100, step: 'any' } }}
              />
              <TextField
                size="small" type="number" label="Tax %" value={tax}
                onChange={(event) => setTax(event.target.value)}
                slotProps={{ htmlInput: { min: 0, max: 100, step: 'any' } }}
              />
            </Box>
            <TextField
              fullWidth multiline minRows={2} label="Notes" value={notes}
              onChange={(event) => setNotes(event.target.value)}
            />
          </Grid>
          <Grid size={{ xs: 12, sm: 5 }}>
            {[
              ['Subtotal', money(totals.subtotal)],
              ['Discount', money(-totals.discount || 0)],
              ['Tax', money(totals.tax)],
            ].map(([label, value]) => (
              <Box key={label} sx={{ display: 'flex', justifyContent: 'space-between', py: 0.5 }}>
                <Typography color="text.secondary">{label}</Typography>
                <Typography>{value}</Typography>
              </Box>
            ))}
            <Box sx={{ display: 'flex', justifyContent: 'space-between', pt: 1, mt: 1, borderTop: '1px solid #d5d9e4' }}>
              <Typography sx={{ fontWeight: 700 }}>Total</Typography>
              <Typography sx={{ fontWeight: 700 }}>{money(totals.total)}</Typography>
            </Box>
          </Grid>
        </Grid>
      </Paper>
      <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1 }}>
        <Button component={Link} to="/billing">Cancel</Button>
        <Button type="submit" variant="contained" disabled={busy}>Create invoice</Button>
      </Box>
    </Box>
  );
}

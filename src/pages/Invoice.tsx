import {
  Alert, Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, MenuItem, Paper, Table, TableBody,
  TableCell, TableContainer, TableHead, TableRow, TextField, Typography,
} from '@mui/material';
import { CreditCard, Printer, Trash2 } from 'lucide-react';
import { type FormEvent, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';

import type { InvoiceDetail } from '../../shared/types';
import { request, useApi } from '../api';
import { ConfirmDialog, Loading, PageHeader, StatusChip } from '../components/ui';
import { formatDate, moneyInput, parseMoney, today } from '../format';
import { useMoney, useSettings } from '../settings';

function PaymentDialog({ invoice, onClose, onSaved }: { invoice: InvoiceDetail; onClose: () => void; onSaved: () => void }) {
  const [amount, setAmount] = useState(moneyInput(invoice.balance));
  const [method, setMethod] = useState('Card');
  const [paidOn, setPaidOn] = useState(today);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const save = async (event: FormEvent) => {
    event.preventDefault();
    const cents = parseMoney(amount);
    if (cents === null) {
      setError('Enter an amount such as 120 or 120.50.');
      return;
    }
    setBusy(true);
    try {
      await request('POST', `/invoices/${invoice.id}/payments`, { amount: cents, method, paidOn });
      onSaved();
      onClose();
    } catch (problem) {
      setError((problem as Error).message);
      setBusy(false);
    }
  };

  return (
    <Dialog open onClose={onClose} maxWidth="xs" fullWidth slotProps={{ paper: { component: 'form', onSubmit: save } }}>
      <DialogTitle>Record payment</DialogTitle>
      <DialogContent sx={{ display: 'grid', gap: 2, '&&': { pt: 1 } }}>
        {error && <Alert severity="error">{error}</Alert>}
        <TextField
          autoFocus required label="Amount" value={amount}
          onChange={(event) => setAmount(event.target.value)}
          slotProps={{ htmlInput: { inputMode: 'decimal' } }}
        />
        <TextField select label="Paid by" value={method} onChange={(event) => setMethod(event.target.value)}>
          {['Card', 'Cash', 'Bank transfer', 'Insurance'].map((value) => <MenuItem key={value} value={value}>{value}</MenuItem>)}
        </TextField>
        <TextField
          required type="date" label="Date" value={paidOn}
          onChange={(event) => setPaidOn(event.target.value)}
          slotProps={{ inputLabel: { shrink: true } }}
        />
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button onClick={onClose}>Cancel</Button>
        <Button type="submit" variant="contained" disabled={busy}>Save payment</Button>
      </DialogActions>
    </Dialog>
  );
}

export default function Invoice() {
  const { id } = useParams();
  const money = useMoney();
  const navigate = useNavigate();
  const { settings } = useSettings();
  const { data: invoice, error, reload } = useApi<InvoiceDetail>(`/invoices/${id}`);
  const [dialog, setDialog] = useState<'pay' | 'delete' | null>(null);

  if (!invoice) {
    return (
      <>
        <PageHeader title="Invoice" />
        <Loading error={error} reload={reload} />
      </>
    );
  }

  const sums: [string, number][] = [['Subtotal', invoice.subtotal]];
  if (invoice.discount) sums.push([`Discount ${invoice.discountPercent}%`, -invoice.discount]);
  if (invoice.tax) sums.push([`Tax ${invoice.taxPercent}%`, invoice.tax]);

  return (
    <Box sx={{ maxWidth: 900 }}>
      <PageHeader title={invoice.number}>
        {invoice.payments.length === 0 && (
          <Button color="error" startIcon={<Trash2 size={18} />} onClick={() => setDialog('delete')}>Delete</Button>
        )}
        <Button variant="outlined" startIcon={<Printer size={18} />} onClick={() => window.print()}>Print</Button>
        {invoice.balance > 0 && (
          <Button variant="contained" startIcon={<CreditCard size={18} />} onClick={() => setDialog('pay')}>Record payment</Button>
        )}
      </PageHeader>

      <Paper sx={{ p: { xs: 2, sm: 4 } }}>
        <Box sx={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: 3, mb: 4 }}>
          <Box>
            <Typography variant="h6" component="p">{settings.clinicName}</Typography>
            <Typography variant="body2" color="text.secondary">{settings.address}</Typography>
            <Typography variant="body2" color="text.secondary">{[settings.phone, settings.email].filter(Boolean).join(' · ')}</Typography>
          </Box>
          <Box sx={{ textAlign: { sm: 'right' } }}>
            <Typography variant="h6" component="p">Invoice {invoice.number}</Typography>
            <Typography variant="body2" color="text.secondary">Date: {formatDate(invoice.issuedOn)}</Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>Due: {formatDate(invoice.dueOn)}</Typography>
            <StatusChip status={invoice.status} />
          </Box>
        </Box>
        <Typography variant="body2" color="text.secondary">Billed to</Typography>
        <Typography sx={{ fontWeight: 600 }}>{invoice.patientName}</Typography>
        {invoice.doctorName && <Typography variant="body2" color="text.secondary">Treated by {invoice.doctorName}</Typography>}

        <TableContainer sx={{ mt: 3 }}>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Description</TableCell>
                <TableCell align="right">Quantity</TableCell>
                <TableCell align="right">Price</TableCell>
                <TableCell align="right">Amount</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {invoice.items.map((item) => (
                <TableRow key={item.id}>
                  <TableCell>{item.description}</TableCell>
                  <TableCell align="right">{item.quantity}</TableCell>
                  <TableCell align="right">{money(item.unitPrice)}</TableCell>
                  <TableCell align="right">{money(item.quantity * item.unitPrice)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>

        <Box sx={{ ml: 'auto', mt: 2, maxWidth: 300 }}>
          {[...sums, ['Total', invoice.total], ['Paid', invoice.paid], ['Still open', invoice.balance]].map(([label, value]) => {
            const strong = label === 'Total' || label === 'Still open';
            return (
              <Box key={label} sx={{ display: 'flex', justifyContent: 'space-between', py: 0.5 }}>
                <Typography sx={{ fontWeight: strong ? 700 : 400 }}>{label}</Typography>
                <Typography sx={{ fontWeight: strong ? 700 : 400 }}>{money(Number(value))}</Typography>
              </Box>
            );
          })}
        </Box>
        {invoice.notes && <Typography variant="body2" sx={{ mt: 3, whiteSpace: 'pre-wrap' }}>{invoice.notes}</Typography>}

        {invoice.payments.length > 0 && (
          <Box sx={{ mt: 4 }}>
            <Typography variant="h6" component="h2" sx={{ mb: 1 }}>Payments</Typography>
            {invoice.payments.map((payment) => (
              <Box key={payment.id} sx={{ display: 'flex', justifyContent: 'space-between', py: 1, borderTop: '1px solid #eceef4' }}>
                <Typography variant="body2">{formatDate(payment.paidOn)} · {payment.method}</Typography>
                <Typography variant="body2">{money(payment.amount)}</Typography>
              </Box>
            ))}
          </Box>
        )}
      </Paper>

      {dialog === 'pay' && <PaymentDialog invoice={invoice} onClose={() => setDialog(null)} onSaved={reload} />}
      {dialog === 'delete' && (
        <ConfirmDialog
          title={`Delete ${invoice.number}?`}
          text="The invoice and its lines are removed. This cannot be undone."
          action="Delete"
          onConfirm={async () => {
            await request('DELETE', `/invoices/${invoice.id}`);
            navigate('/billing');
          }}
          onClose={() => setDialog(null)}
        />
      )}
    </Box>
  );
}

// Small building blocks used on several pages.
import {
  Alert, Box, Button, Chip, Dialog, DialogActions, DialogContent, DialogContentText, DialogTitle, Paper,
  Skeleton, Typography,
} from '@mui/material';
import { type ReactNode, useState } from 'react';

const STATUS_COLORS: Record<string, 'success' | 'warning' | 'error' | 'info' | 'default'> = {
  paid: 'success', completed: 'success', 'in stock': 'success',
  'partly paid': 'warning', low: 'warning', 'no-show': 'warning',
  overdue: 'error', expired: 'error', 'out of stock': 'error',
  scheduled: 'info', unpaid: 'info',
  cancelled: 'default',
};

export function StatusChip({ status }: { status: string }) {
  return <Chip size="small" variant="outlined" color={STATUS_COLORS[status] ?? 'default'} label={status} />;
}

export function PageHeader({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <Box
      className="no-print"
      sx={{ display: 'flex', flexWrap: 'wrap', gap: 1.5, alignItems: 'center', justifyContent: 'space-between', mb: 3 }}
    >
      <Typography variant="h4" component="h1">{title}</Typography>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>{children}</Box>
    </Box>
  );
}

/** Shows the loading state or the error until the data is there. */
export function Loading({ error, reload }: { error?: string; reload: () => void }) {
  if (error) {
    return <Alert severity="error" action={<Button color="inherit" onClick={reload}>Try again</Button>}>{error}</Alert>;
  }
  return (
    <Box aria-label="Loading">
      <Skeleton variant="rounded" height={96} sx={{ mb: 2 }} />
      <Skeleton variant="rounded" height={280} />
    </Box>
  );
}

export function StatCard({ label, value, note }: { label: string; value: string | number; note?: ReactNode }) {
  return (
    <Paper sx={{ p: 2.5, height: '100%' }}>
      <Typography variant="body2" color="text.secondary">{label}</Typography>
      <Typography sx={{ fontSize: '1.6rem', fontWeight: 700, lineHeight: 1.4 }}>{value}</Typography>
      {note && <Typography variant="body2" color="text.secondary">{note}</Typography>}
    </Paper>
  );
}

interface ConfirmProps {
  title: string;
  text: string;
  action: string;
  onConfirm: () => Promise<void>;
  onClose: () => void;
}

/** Asks before something is deleted, and shows the server's answer if it refuses. */
export function ConfirmDialog({ title, text, action, onConfirm, onClose }: ConfirmProps) {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const confirm = async () => {
    setBusy(true);
    try {
      await onConfirm();
      onClose();
    } catch (problem) {
      setError((problem as Error).message);
      setBusy(false);
    }
  };
  return (
    <Dialog open onClose={onClose} maxWidth="xs" fullWidth>
      <DialogTitle>{title}</DialogTitle>
      <DialogContent>
        {error ? <Alert severity="error">{error}</Alert> : <DialogContentText>{text}</DialogContentText>}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>{error ? 'Close' : 'Cancel'}</Button>
        {!error && <Button color="error" variant="contained" disabled={busy} onClick={confirm}>{action}</Button>}
      </DialogActions>
    </Dialog>
  );
}

/** A list of horizontal bars. Every bar has its name and value beside it as text. */
export function BarList({ rows, empty }: { rows: { name: string; value: number; label: string; note?: string }[]; empty: string }) {
  const max = Math.max(...rows.map((row) => row.value), 1);
  if (rows.length === 0) return <Typography color="text.secondary">{empty}</Typography>;
  return (
    <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0, display: 'grid', gap: 1.5 }}>
      {rows.map((row) => (
        <Box component="li" key={row.name}>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', gap: 2, mb: 0.5 }}>
            <Typography variant="body2">
              {row.name}
              {row.note && <Box component="span" sx={{ color: 'text.secondary' }}> · {row.note}</Box>}
            </Typography>
            <Typography variant="body2" sx={{ fontWeight: 600, fontVariantNumeric: 'tabular-nums' }}>{row.label}</Typography>
          </Box>
          <Box
            aria-hidden
            sx={{ height: 10, minWidth: 2, width: `${(row.value / max) * 100}%`, bgcolor: '#257de0', borderRadius: '0 4px 4px 0' }}
          />
        </Box>
      ))}
    </Box>
  );
}

import { Link as MuiLink, Table, TableBody, TableCell, TableContainer, TableHead, TableRow } from '@mui/material';
import { Link } from 'react-router-dom';

import type { Invoice } from '../../shared/types';
import { formatDate } from '../format';
import { useMoney } from '../settings';
import { StatusChip } from './ui';

export default function InvoiceTable({ invoices, empty }: { invoices: Invoice[]; empty: string }) {
  const money = useMoney();
  return (
    <TableContainer>
      <Table>
        <TableHead>
          <TableRow>
            <TableCell>Invoice</TableCell>
            <TableCell>Patient</TableCell>
            <TableCell>Date</TableCell>
            <TableCell>Due</TableCell>
            <TableCell align="right">Total</TableCell>
            <TableCell align="right">Open</TableCell>
            <TableCell>Status</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {invoices.map((invoice) => (
            <TableRow key={invoice.id} hover>
              <TableCell>
                <MuiLink component={Link} to={`/billing/${invoice.id}`} sx={{ fontWeight: 600, whiteSpace: 'nowrap' }}>{invoice.number}</MuiLink>
              </TableCell>
              <TableCell>{invoice.patientName}</TableCell>
              <TableCell sx={{ whiteSpace: 'nowrap' }}>{formatDate(invoice.issuedOn)}</TableCell>
              <TableCell sx={{ whiteSpace: 'nowrap' }}>{formatDate(invoice.dueOn)}</TableCell>
              <TableCell align="right">{money(invoice.total)}</TableCell>
              <TableCell align="right">{money(invoice.balance)}</TableCell>
              <TableCell><StatusChip status={invoice.status} /></TableCell>
            </TableRow>
          ))}
          {invoices.length === 0 && (
            <TableRow>
              <TableCell colSpan={7} align="center" sx={{ py: 5, color: 'text.secondary' }}>{empty}</TableCell>
            </TableRow>
          )}
        </TableBody>
      </Table>
    </TableContainer>
  );
}

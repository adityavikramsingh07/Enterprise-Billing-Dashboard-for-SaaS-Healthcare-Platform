// One page for every simple list: search, add, edit and delete.
import {
  Alert, Button, Dialog, DialogActions, DialogContent, DialogTitle, Grid, IconButton, InputAdornment, MenuItem,
  Paper, Table, TableBody, TableCell, TableContainer, TableHead, TablePagination, TableRow, TextField, Tooltip,
} from '@mui/material';
import { Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { type FormEvent, type ReactNode, useState } from 'react';

import { request, useApi } from '../api';
import { moneyInput, parseMoney } from '../format';
import { ConfirmDialog, Loading, PageHeader } from './ui';

export interface Column<T> {
  label: string;
  render: (row: T) => ReactNode;
}

export interface Field {
  name: string;
  label: string;
  type?: 'text' | 'email' | 'number' | 'money' | 'date' | 'time' | 'select' | 'multiline';
  options?: { value: string | number; label: string }[];
  required?: boolean;
  wide?: boolean;
  helperText?: string;
  initial?: string | number;
}

interface Props<T> {
  resource: string;
  title: string;
  one: string;
  columns: Column<T>[];
  fields: Field[];
  /** The text that the search box looks through. */
  searchText: (row: T) => string;
  /** How a row is named in "Delete …?". */
  rowName: (row: T) => string;
  rowActions?: (row: T, reload: () => void) => ReactNode;
}

type Row = { id: number };
type Form = Record<string, string>;

function toForm(fields: Field[], row?: Row): Form {
  const values = row as unknown as Record<string, string | number> | undefined;
  return Object.fromEntries(fields.map((field) => {
    const value = values?.[field.name];
    if (value === undefined) return [field.name, String(field.initial ?? '')];
    return [field.name, field.type === 'money' ? moneyInput(Number(value)) : String(value)];
  }));
}

function fromForm(fields: Field[], form: Form): Record<string, string | number> {
  return Object.fromEntries(fields.map((field) => {
    const text = form[field.name];
    if (field.type === 'money') {
      const cents = parseMoney(text);
      if (cents === null) throw new Error(`${field.label} must be an amount such as 120 or 120.50.`);
      return [field.name, cents];
    }
    const isNumber = field.type === 'number' || (field.type === 'select' && typeof field.options?.[0]?.value === 'number');
    return [field.name, isNumber ? Number(text) : text];
  }));
}

interface EditorProps {
  resource: string;
  one: string;
  fields: Field[];
  row?: Row;
  onSaved: () => void;
  onClose: () => void;
}

function Editor({ resource, one, fields, row, onSaved, onClose }: EditorProps) {
  const [form, setForm] = useState(() => toForm(fields, row));
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const save = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    try {
      const body = fromForm(fields, form);
      if (row) await request('PUT', `/${resource}/${row.id}`, body);
      else await request('POST', `/${resource}`, body);
      onSaved();
      onClose();
    } catch (problem) {
      setError((problem as Error).message);
      setBusy(false);
    }
  };

  return (
    <Dialog open onClose={onClose} maxWidth="sm" fullWidth slotProps={{ paper: { component: 'form', onSubmit: save } }}>
      <DialogTitle>{row ? `Edit ${one}` : `New ${one}`}</DialogTitle>
      <DialogContent>
        {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
        <Grid container spacing={2} sx={{ pt: 1 }}>
          {fields.map((field) => {
            const type = field.type ?? 'text';
            return (
              <Grid key={field.name} size={{ xs: 12, sm: field.wide || type === 'multiline' ? 12 : 6 }}>
                <TextField
                  fullWidth
                  label={field.label}
                  required={field.required}
                  helperText={field.helperText}
                  value={form[field.name]}
                  onChange={(event) => setForm({ ...form, [field.name]: event.target.value })}
                  select={type === 'select'}
                  multiline={type === 'multiline'}
                  minRows={type === 'multiline' ? 2 : undefined}
                  type={['email', 'number', 'date', 'time'].includes(type) ? type : 'text'}
                  slotProps={{
                    htmlInput: type === 'money' ? { inputMode: 'decimal' } : undefined,
                    inputLabel: type === 'date' || type === 'time' ? { shrink: true } : undefined,
                  }}
                >
                  {field.options?.map((option) => (
                    <MenuItem key={option.value} value={String(option.value)}>{option.label}</MenuItem>
                  ))}
                </TextField>
              </Grid>
            );
          })}
        </Grid>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button onClick={onClose}>Cancel</Button>
        <Button type="submit" variant="contained" disabled={busy}>Save</Button>
      </DialogActions>
    </Dialog>
  );
}

export default function ResourcePage<T extends Row>(props: Props<T>) {
  const { resource, title, one, columns, fields, searchText, rowName, rowActions } = props;
  const { data, error, reload } = useApi<T[]>(`/${resource}`);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(10);
  const [editing, setEditing] = useState<T | 'new' | null>(null);
  const [deleting, setDeleting] = useState<T | null>(null);

  const words = search.toLowerCase().split(' ').filter(Boolean);
  const rows = data?.filter((row) => words.every((word) => searchText(row).toLowerCase().includes(word))) ?? [];
  const lastPage = Math.max(0, Math.ceil(rows.length / pageSize) - 1);
  const currentPage = Math.min(page, lastPage);

  return (
    <>
      <PageHeader title={title}>
        <TextField
          size="small"
          placeholder="Search"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          sx={{ bgcolor: 'white' }}
          slotProps={{
            htmlInput: { 'aria-label': `Search ${title.toLowerCase()}` },
            input: { startAdornment: <InputAdornment position="start"><Search size={18} /></InputAdornment> },
          }}
        />
        <Button variant="contained" startIcon={<Plus size={18} />} onClick={() => setEditing('new')}>
          New {one}
        </Button>
      </PageHeader>

      {!data ? <Loading error={error} reload={reload} /> : (
        <Paper>
          <TableContainer>
            <Table>
              <TableHead>
                <TableRow>
                  {columns.map((column) => <TableCell key={column.label}>{column.label}</TableCell>)}
                  <TableCell align="right">Actions</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {rows.slice(currentPage * pageSize, (currentPage + 1) * pageSize).map((row) => (
                  <TableRow key={row.id} hover>
                    {columns.map((column) => <TableCell key={column.label}>{column.render(row)}</TableCell>)}
                    <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>
                      {rowActions?.(row, reload)}
                      <Tooltip title="Edit">
                        <IconButton size="small" aria-label={`Edit ${rowName(row)}`} onClick={() => setEditing(row)}>
                          <Pencil size={17} />
                        </IconButton>
                      </Tooltip>
                      <Tooltip title="Delete">
                        <IconButton size="small" color="error" aria-label={`Delete ${rowName(row)}`} onClick={() => setDeleting(row)}>
                          <Trash2 size={17} />
                        </IconButton>
                      </Tooltip>
                    </TableCell>
                  </TableRow>
                ))}
                {rows.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={columns.length + 1} align="center" sx={{ py: 5, color: 'text.secondary' }}>
                      {search ? 'Nothing matches your search.' : 'Nothing here yet.'}
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </TableContainer>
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

      {editing && (
        <Editor
          resource={resource}
          one={one}
          fields={fields}
          row={editing === 'new' ? undefined : editing}
          onSaved={reload}
          onClose={() => setEditing(null)}
        />
      )}
      {deleting && (
        <ConfirmDialog
          title={`Delete ${rowName(deleting)}?`}
          text="This cannot be undone."
          action="Delete"
          onConfirm={async () => {
            await request('DELETE', `/${resource}/${deleting.id}`);
            reload();
          }}
          onClose={() => setDeleting(null)}
        />
      )}
    </>
  );
}

import { Alert, Box, Button, CircularProgress, createTheme, CssBaseline, ThemeProvider } from '@mui/material';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';

import type { Settings as SettingsData } from '../shared/types';
import { useApi } from './api';
import Layout from './components/Layout';
import Appointments from './pages/Appointments';
import Billing from './pages/Billing';
import Dashboard from './pages/Dashboard';
import DoctorProfile from './pages/DoctorProfile';
import Doctors from './pages/Doctors';
import Inventory from './pages/Inventory';
import Invoice from './pages/Invoice';
import NewInvoice from './pages/NewInvoice';
import Notifications from './pages/Notifications';
import Patients from './pages/Patients';
import Reports from './pages/Reports';
import Settings from './pages/Settings';
import Staff from './pages/Staff';
import Treatments from './pages/Treatments';
import { SettingsContext } from './settings';

const theme = createTheme({
  palette: {
    primary: { main: '#1a237e' },
    secondary: { main: '#0d47a1' },
    background: { default: '#f5f6fa' },
  },
  shape: { borderRadius: 10 },
  typography: {
    h4: { fontWeight: 700, fontSize: '1.65rem' },
    h6: { fontWeight: 600, fontSize: '1.05rem' },
  },
  components: {
    MuiButton: { styleOverrides: { root: { textTransform: 'none' } }, defaultProps: { disableElevation: true } },
    MuiPaper: { defaultProps: { elevation: 0 }, styleOverrides: { root: { border: '1px solid #e3e6ef' } } },
    MuiTableCell: { styleOverrides: { head: { fontWeight: 600, color: '#4a5168', backgroundColor: '#fafbfe' } } },
  },
});

function Content() {
  const { data: settings, error, reload } = useApi<SettingsData>('/settings');
  if (!settings) {
    return (
      <Box sx={{ display: 'grid', placeItems: 'center', minHeight: '100vh', p: 3 }}>
        {error ? (
          <Alert severity="error" action={<Button color="inherit" onClick={reload}>Try again</Button>}>{error}</Alert>
        ) : (
          <CircularProgress aria-label="Loading" />
        )}
      </Box>
    );
  }
  return (
    <SettingsContext.Provider value={{ settings, reload }}>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<Dashboard />} />
          <Route path="billing" element={<Billing />} />
          <Route path="billing/new" element={<NewInvoice />} />
          <Route path="billing/:id" element={<Invoice />} />
          <Route path="patients" element={<Patients />} />
          <Route path="appointments" element={<Appointments />} />
          <Route path="doctors" element={<Doctors />} />
          <Route path="doctors/:id" element={<DoctorProfile />} />
          <Route path="staff" element={<Staff />} />
          <Route path="treatments" element={<Treatments />} />
          <Route path="inventory" element={<Inventory />} />
          <Route path="reports" element={<Reports />} />
          <Route path="notifications" element={<Notifications />} />
          <Route path="settings" element={<Settings />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </SettingsContext.Provider>
  );
}

export default function App() {
  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <BrowserRouter>
        <Content />
      </BrowserRouter>
    </ThemeProvider>
  );
}

import { Box, Button, Paper, ToggleButton, ToggleButtonGroup, Typography } from '@mui/material';
import { AlertTriangle, CalendarClock, CircleAlert } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';

import type { Notice } from '../../shared/types';
import { useApi } from '../api';
import { Loading, PageHeader } from '../components/ui';

const LEVELS = {
  critical: { Icon: CircleAlert, color: '#c62828', label: 'Urgent' },
  warning: { Icon: AlertTriangle, color: '#9a6700', label: 'Soon' },
  info: { Icon: CalendarClock, color: '#1a237e', label: 'Visits' },
};

export default function Notifications() {
  const { data, error, reload } = useApi<Notice[]>('/notifications');
  const [filter, setFilter] = useState<'all' | Notice['level']>('all');
  const rows = data?.filter((notice) => filter === 'all' || notice.level === filter) ?? [];

  return (
    <>
      <PageHeader title="Notifications">
        <ToggleButtonGroup
          exclusive
          size="small"
          value={filter}
          onChange={(_event, value) => value && setFilter(value)}
          aria-label="Show"
          sx={{ bgcolor: 'white' }}
        >
          <ToggleButton value="all" sx={{ textTransform: 'none', px: 2 }}>All</ToggleButton>
          {(Object.keys(LEVELS) as Notice['level'][]).map((level) => (
            <ToggleButton key={level} value={level} sx={{ textTransform: 'none', px: 2 }}>{LEVELS[level].label}</ToggleButton>
          ))}
        </ToggleButtonGroup>
      </PageHeader>
      {!data ? <Loading error={error} reload={reload} /> : (
        <Paper sx={{ px: 2.5 }}>
          {rows.length === 0 && <Typography color="text.secondary" sx={{ py: 5, textAlign: 'center' }}>Nothing to do here.</Typography>}
          {rows.map((notice, index) => {
            const { Icon, color, label } = LEVELS[notice.level];
            return (
              <Box
                key={notice.id}
                sx={{ display: 'flex', alignItems: 'center', gap: 2, py: 1.75, borderTop: index ? '1px solid #eceef4' : 0 }}
              >
                <Icon size={20} color={color} aria-label={label} style={{ flexShrink: 0 }} />
                <Box sx={{ flexGrow: 1, minWidth: 0 }}>
                  <Typography sx={{ fontWeight: 600 }}>{notice.title}</Typography>
                  <Typography variant="body2" color="text.secondary">{notice.detail}</Typography>
                </Box>
                <Button component={Link} to={notice.link} size="small">Open</Button>
              </Box>
            );
          })}
        </Paper>
      )}
    </>
  );
}

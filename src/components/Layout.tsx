import {
  Badge, Box, Drawer, IconButton, List, ListItem, ListItemButton, ListItemIcon, ListItemText, Typography,
} from '@mui/material';
import {
  Bell, Calendar, ClipboardList, FileText, LayoutDashboard, Menu, Package, Receipt, Settings, Stethoscope,
  UserRound, Users,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, Outlet, useLocation } from 'react-router-dom';

import type { Notice } from '../../shared/types';
import { useApi } from '../api';
import { useSettings } from '../settings';

const WIDTH = 236;

const MENU = [
  { text: 'Dashboard', Icon: LayoutDashboard, path: '/' },
  { text: 'Billing', Icon: Receipt, path: '/billing' },
  { text: 'Appointments', Icon: Calendar, path: '/appointments' },
  { text: 'Patients', Icon: UserRound, path: '/patients' },
  { text: 'Doctors', Icon: Stethoscope, path: '/doctors' },
  { text: 'Staff', Icon: Users, path: '/staff' },
  { text: 'Treatments', Icon: ClipboardList, path: '/treatments' },
  { text: 'Inventory', Icon: Package, path: '/inventory' },
  { text: 'Reports', Icon: FileText, path: '/reports' },
  { text: 'Notifications', Icon: Bell, path: '/notifications' },
  { text: 'Settings', Icon: Settings, path: '/settings' },
];

function MenuList({ onOpen }: { onOpen: () => void }) {
  const { pathname } = useLocation();
  const { settings } = useSettings();
  const { data: notices, reload } = useApi<Notice[]>('/notifications');
  useEffect(reload, [pathname, reload]);
  const urgent = notices?.filter((notice) => notice.level !== 'info').length ?? 0;

  return (
    <Box component="nav" aria-label="Main menu" sx={{ height: '100%', bgcolor: 'primary.main', color: 'white', overflowY: 'auto' }}>
      <Typography sx={{ px: 2.5, py: 2.5, fontWeight: 700, fontSize: '1.15rem', overflowWrap: 'anywhere' }}>
        {settings.clinicName}
      </Typography>
      <List sx={{ px: 1 }}>
        {MENU.map(({ text, Icon, path }) => {
          const selected = path === '/' ? pathname === '/' : pathname.startsWith(path);
          return (
            <ListItem key={path} disablePadding>
              <ListItemButton
                component={Link}
                to={path}
                onClick={onOpen}
                selected={selected}
                aria-current={selected ? 'page' : undefined}
                sx={{
                  borderRadius: 2,
                  mb: 0.25,
                  '&:hover': { bgcolor: 'rgba(255,255,255,0.1)' },
                  '&.Mui-selected, &.Mui-selected:hover': { bgcolor: 'rgba(255,255,255,0.18)' },
                }}
              >
                <ListItemIcon sx={{ color: 'inherit', minWidth: 36 }}>
                  <Badge color="error" badgeContent={path === '/notifications' ? urgent : 0}>
                    <Icon size={20} />
                  </Badge>
                </ListItemIcon>
                <ListItemText primary={text} />
              </ListItemButton>
            </ListItem>
          );
        })}
      </List>
    </Box>
  );
}

export default function Layout() {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  const paper = { width: WIDTH, border: 0, borderRadius: 0 };

  return (
    <Box sx={{ display: 'flex' }}>
      <Drawer
        className="no-print"
        variant="permanent"
        sx={{ display: { xs: 'none', md: 'block' }, width: WIDTH, flexShrink: 0, '& .MuiDrawer-paper': paper }}
      >
        <MenuList onOpen={close} />
      </Drawer>
      <Drawer
        className="no-print"
        open={open}
        onClose={close}
        sx={{ display: { md: 'none' }, '& .MuiDrawer-paper': paper }}
      >
        <MenuList onOpen={close} />
      </Drawer>
      <Box component="main" sx={{ flexGrow: 1, minWidth: 0, minHeight: '100vh', p: { xs: 2, md: 4 } }}>
        <IconButton
          className="no-print"
          aria-label="Open menu"
          onClick={() => setOpen(true)}
          sx={{ display: { md: 'none' }, ml: -1, mb: 1 }}
        >
          <Menu />
        </IconButton>
        <Outlet />
      </Box>
    </Box>
  );
}

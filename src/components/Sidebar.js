import {
  AccountTree, Analytics, Assessment, BarChart, FlagOutlined, Functions, KeyboardArrowDown, Logout, Menu as MenuIcon, Search,
  ShieldOutlined,
} from '@mui/icons-material';
import { Avatar, Box, ButtonBase, Collapse, Drawer, IconButton, Stack, Tooltip, Typography } from '@mui/material';
import { useEffect, useState } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { PAGES, SECTIONS } from '../guard/CommandPalette';
import { useOverview } from '../guard/queries';
import { useGuardStore } from '../guard/store';
import { CountBadge, Kbd } from '../guard/ui';
import { clearAuthToken } from '../services/api';
import { fd } from '../theme';

const LEGACY = [
  { path: '/dashboard', label: 'Dashboard', icon: Assessment },
  { path: '/validation-results', label: 'Validation results', icon: AccountTree },
  { path: '/workflows', label: 'Workflows', icon: Functions },
  { path: '/rpc-validation', label: 'RPC validation', icon: Analytics },
  { path: '/visualization', label: 'Visualization', icon: BarChart },
];

const itemSx = {
  display: 'flex', alignItems: 'center', gap: 1.25, height: 34, px: 1.25, borderRadius: '8px', width: '100%',
  justifyContent: 'flex-start', color: fd.sidebarFg, fontSize: 13.5, fontWeight: 500, textDecoration: 'none',
  '&:hover': { bgcolor: fd.muted },
  '&.active': { bgcolor: fd.card, color: fd.fg, fontWeight: 600, boxShadow: `0 0 0 1px ${fd.borderSoft}` },
  '& svg': { fontSize: 17, color: fd.mutedFg },
  '&.active svg': { color: fd.primary },
};

function Item({ page: { path, label, icon: Icon }, badges = [] }) {
  const guarded = (e) => {
    const s = useGuardStore.getState();
    if (!s.leaveGuard) return;
    e.preventDefault();
    s.requestNav(path);
  };
  return (
    <ButtonBase component={NavLink} to={path} sx={itemSx} onClick={guarded}>
      <Icon />
      <Box component="span" sx={{ flex: 1, textAlign: 'left' }}>{label}</Box>
      {badges.map((b) => <CountBadge key={b.label} {...b} />)}
    </ButtonBase>
  );
}

const Heading = ({ children }) => (
  <Typography variant="overline" sx={{ px: 1.25, pt: 2, pb: 0.5, display: 'block', color: fd.subtle }}>{children}</Typography>
);

const LEGACY_KEY = 'sidebar_legacy_open';

function LegacyGroup() {
  const { pathname } = useLocation();
  const here = LEGACY.some((p) => pathname.startsWith(p.path));
  const [open, setOpen] = useState(() => {
    try { return localStorage.getItem(LEGACY_KEY) === '1'; } catch (_) { return false; }
  });
  const shown = open || here;
  const toggle = () => {
    const next = !shown;
    setOpen(next);
    try { localStorage.setItem(LEGACY_KEY, next ? '1' : '0'); } catch (_) { /* storage blocked */ }
  };
  return (
    <Box>
      <ButtonBase onClick={toggle} aria-expanded={shown} disabled={here}
        sx={{ width: '100%', justifyContent: 'flex-start', gap: 0.5, borderRadius: '6px', mt: 1.5, px: 1.25, py: 0.5,
          '&:hover': { bgcolor: fd.muted }, '&.Mui-disabled': { color: 'inherit' } }}>
        <Typography variant="overline" sx={{ color: fd.subtle, flex: 1, textAlign: 'left' }}>Legacy validators</Typography>
        <KeyboardArrowDown sx={{ fontSize: 16, color: fd.subtle, transition: 'rotate 150ms ease-out',
          rotate: shown ? '0deg' : '-90deg' }} />
      </ButtonBase>
      <Collapse in={shown}>
        <Stack spacing={0.25}>{LEGACY.map((p) => <Item key={p.path} page={p} />)}</Stack>
      </Collapse>
    </Box>
  );
}

export default function Sidebar() {
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();
  useEffect(() => setOpen(false), [pathname]);
  return (
    <>
      <Nav sx={{ display: { xs: 'none', md: 'flex' } }} />
      <Stack direction="row" alignItems="center" spacing={1} sx={{ display: { xs: 'flex', md: 'none' }, position: 'fixed',
        top: 0, left: 0, right: 0, height: 52, zIndex: 1100, px: 1, bgcolor: fd.sidebar,
        borderBottom: `1px solid ${fd.borderSoft}` }}>
        <IconButton aria-label="Open menu" onClick={() => setOpen(true)}><MenuIcon /></IconButton>
        <Typography sx={{ fontWeight: 700, fontSize: 14.5 }}>Sectors Guard</Typography>
      </Stack>
      <Drawer open={open} onClose={() => setOpen(false)} sx={{ display: { md: 'none' } }}>
        <Nav sx={{ display: 'flex', borderRight: 0 }} />
      </Drawer>
    </>
  );
}

function Nav({ sx }) {
  const navigate = useNavigate();
  const { data } = useOverview();
  const actor = useGuardStore((s) => s.actor);
  const changeActor = useGuardStore((s) => s.changeActor);
  const setPalette = useGuardStore((s) => s.setPalette);
  const badges = {
    '/findings': [
      { count: data?.kpis.attention, tone: data?.kpis.attention_fail ? 'danger' : 'muted', label: 'Findings need attention' },
      { count: data?.reported?.new, tone: 'strong', icon: FlagOutlined, label: 'New reported issues' },
    ],
    '/exceptions': [{ count: data?.exceptions.active, label: 'Active exceptions' }],
  };
  return (
    <Box component="nav" sx={{ width: 240, flexShrink: 0, height: '100vh', position: 'sticky', top: 0, display: 'flex',
      flexDirection: 'column', bgcolor: fd.sidebar, borderRight: `1px solid ${fd.borderSoft}`, px: 1.5, py: 2, ...sx }}>
      <Stack direction="row" spacing={1.25} alignItems="center" sx={{ px: 1, pb: 2 }}>
        <Box sx={{ width: 30, height: 30, borderRadius: '8px', bgcolor: fd.primary, display: 'grid', placeItems: 'center' }}>
          <ShieldOutlined sx={{ fontSize: 18, color: '#fff' }} />
        </Box>
        <Box>
          <Typography sx={{ fontWeight: 700, fontSize: 14.5, lineHeight: 1.2 }}>Sectors Guard</Typography>
          <Typography variant="caption" sx={{ color: fd.subtle }}>IDX data quality</Typography>
        </Box>
      </Stack>
      <ButtonBase onClick={() => setPalette(true)} sx={{ ...itemSx, bgcolor: fd.card, border: `1px solid ${fd.borderSoft}`,
        color: fd.subtle, fontWeight: 400 }}>
        <Search /><Box component="span" sx={{ flex: 1, textAlign: 'left' }}>Search</Box><Kbd>Ctrl K</Kbd>
      </ButtonBase>
      <Box sx={{ flex: 1, overflow: 'auto', mt: 0.5 }}>
        {SECTIONS.map((s) => (
          <Box key={s}>
            <Heading>{s}</Heading>
            <Stack spacing={0.25}>
              {PAGES.filter((p) => p.section === s).map((p) => <Item key={p.path} page={p} badges={badges[p.path]} />)}
            </Stack>
          </Box>
        ))}
        <LegacyGroup />
      </Box>
      <Stack spacing={0.25} sx={{ pt: 1, borderTop: `1px solid ${fd.borderSoft}` }}>
        {PAGES.filter((p) => p.setup).map((p) => <Item key={p.path} page={p} />)}
        <Tooltip title="Change your name" placement="right">
          <ButtonBase onClick={() => changeActor().catch(() => {})} sx={{ ...itemSx, height: 48 }}>
            <Avatar sx={{ width: 26, height: 26, fontSize: 12, bgcolor: fd.accent, color: fd.primary, fontWeight: 700 }}>
              {(actor || '?').slice(0, 1).toUpperCase()}
            </Avatar>
            <Box sx={{ textAlign: 'left', minWidth: 0 }}>
              <Typography variant="caption" sx={{ color: fd.subtle, display: 'block', lineHeight: 1.2 }}>Acting as</Typography>
              <Typography variant="body2" noWrap sx={{ fontWeight: 600 }}>{actor || 'Set your name'}</Typography>
            </Box>
          </ButtonBase>
        </Tooltip>
        <ButtonBase sx={itemSx} onClick={() => { clearAuthToken(); navigate('/access', { replace: true }); }}>
          <Logout /><span>Log out</span>
        </ButtonBase>
      </Stack>
    </Box>
  );
}

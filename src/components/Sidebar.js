import {
  AccountTree, Analytics, Assessment, BarChart, Email, Functions, Logout, Search, ShieldOutlined,
} from '@mui/icons-material';
import { Avatar, Box, ButtonBase, Stack, Tooltip, Typography } from '@mui/material';
import { NavLink, useNavigate } from 'react-router-dom';
import { PAGES } from '../guard/CommandPalette';
import { useInboxCounts, useOverview } from '../guard/queries';
import { useGuardStore } from '../guard/store';
import { Kbd } from '../guard/ui';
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

function Item({ path, label, icon: Icon, count, tone }) {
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
      {count > 0 && (
        <Box component="span" sx={{ px: 0.75, minWidth: 20, height: 18, borderRadius: '9px', fontSize: 11, fontWeight: 700,
          display: 'grid', placeItems: 'center', bgcolor: tone === 'danger' ? fd.danger : fd.muted,
          color: tone === 'danger' ? '#fff' : fd.mutedFg }}>{count > 999 ? '999+' : count}</Box>
      )}
    </ButtonBase>
  );
}

const Heading = ({ children }) => (
  <Typography variant="overline" sx={{ px: 1.25, pt: 2, pb: 0.5, display: 'block', color: fd.subtle }}>{children}</Typography>
);

export default function Sidebar() {
  const navigate = useNavigate();
  const { data } = useOverview();
  const inbox = useInboxCounts();
  const actor = useGuardStore((s) => s.actor);
  const changeActor = useGuardStore((s) => s.changeActor);
  const setPalette = useGuardStore((s) => s.setPalette);
  const counts = { '/findings': [data?.kpis.attention, data?.kpis.attention_fail ? 'danger' : 'muted'],
    '/exceptions': [data?.exceptions.active, 'muted'], '/inbox': [inbox.data?.counts.new, 'danger'] };
  return (
    <Box component="nav" sx={{ width: 240, flexShrink: 0, height: '100vh', position: 'sticky', top: 0, display: 'flex',
      flexDirection: 'column', bgcolor: fd.sidebar, borderRight: `1px solid ${fd.borderSoft}`, px: 1.5, py: 2 }}>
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
        <Heading>Monitor</Heading>
        <Stack spacing={0.25}>
          {PAGES.map((p) => <Item key={p.path} {...p} count={counts[p.path]?.[0]} tone={counts[p.path]?.[1]} />)}
        </Stack>
        <Heading>Legacy validators</Heading>
        <Stack spacing={0.25}>{LEGACY.map((p) => <Item key={p.path} {...p} />)}</Stack>
      </Box>
      <Stack spacing={0.25} sx={{ pt: 1, borderTop: `1px solid ${fd.borderSoft}` }}>
        <Item path="/table-configuration" label="Email recipients" icon={Email} />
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

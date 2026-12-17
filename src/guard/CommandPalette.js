import {
  AutoAwesome, Cable, Dns, FactCheckOutlined, FlagOutlined, GitHub, History, Keyboard, PlaylistAddCheck, Person, ReportGmailerrorred, Shield, Timeline,
  Tune,
} from '@mui/icons-material';
import { Box, Dialog, DialogContent, DialogTitle, GlobalStyles, Stack, Typography } from '@mui/material';
import { Command } from 'cmdk';
import { useState } from 'react';
import { useQuery } from 'react-query';
import { guardAPI } from '../services/api';
import { fd } from '../theme';
import { findingPath, keyLabel, REPORTED, REPORTED_PATH } from './format';
import { useDebounced, useManifest } from './queries';
import { useGuardStore } from './store';
import { GroupIcon, Kbd, ReportedBadge, StatusBadge } from './ui';
import useGo from './useGo';

export const PAGES = [
  { path: '/overview', label: 'Overview', key: 'o', icon: Dns, section: 'Monitor' },
  { path: '/findings', label: 'Findings', key: 'f', icon: PlaylistAddCheck, section: 'Monitor' },
  { path: '/actions', label: 'GitHub Actions', key: 'w', icon: GitHub, section: 'Monitor' },
  { path: '/checks', label: 'Checks', key: 'c', icon: Tune, section: 'Rules' },
  { path: '/exceptions', label: 'Exceptions', key: 'e', icon: Shield, section: 'Rules' },
  { path: '/runs', label: 'Runs', key: 'r', icon: History, section: 'History' },
  { path: '/activity', label: 'Activity', key: 'a', icon: Timeline, section: 'History' },
  { path: '/corrections', label: 'Corrections', key: 't', icon: FactCheckOutlined, section: 'History' },
  { path: '/claude', label: 'Claude (MCP)', key: 'm', icon: AutoAwesome, setup: true },
  { path: '/integrations', label: 'Integrations', key: 'n', icon: Cable, setup: true },
];

export const SECTIONS = [...new Set(PAGES.filter((p) => p.section).map((p) => p.section))];

export const GO = [...PAGES.slice(0, 2), { path: REPORTED_PATH, label: 'Reported issues', key: 'i', icon: FlagOutlined },
  ...PAGES.slice(2)];

const css = {
  '[cmdk-overlay]': { position: 'fixed', inset: 0, background: 'rgba(35,31,26,0.28)', zIndex: 1400 },
  '[cmdk-dialog]': { position: 'fixed', top: '14vh', left: '50%', transform: 'translateX(-50%)', zIndex: 1401,
    width: 'min(620px, calc(100vw - 32px))', background: fd.card, borderRadius: 12, boxShadow: fd.shadow,
    border: `1px solid ${fd.borderSoft}`, overflow: 'hidden', fontFamily: fd.font },
  '[cmdk-input]': { width: '100%', border: 'none', outline: 'none', padding: '16px 18px', fontSize: 15,
    fontFamily: fd.font, color: fd.fg, borderBottom: `1px solid ${fd.borderSoft}`, background: 'transparent' },
  '[cmdk-list]': { maxHeight: 400, overflow: 'auto', padding: 6 },
  '[cmdk-group-heading]': { padding: '8px 10px 4px', fontSize: 11, fontWeight: 700, letterSpacing: 0.4,
    textTransform: 'uppercase', color: fd.subtle },
  '[cmdk-item]': { display: 'flex', alignItems: 'center', gap: 10, padding: '8px 10px', borderRadius: 8,
    fontSize: 13.5, color: fd.fg, cursor: 'pointer' },
  '[cmdk-item][data-selected="true"]': { background: fd.accent },
  '[cmdk-empty]': { padding: 24, textAlign: 'center', fontSize: 13, color: fd.mutedFg },
};

const icon = (I) => <I sx={{ fontSize: 17, color: fd.mutedFg }} />;

export default function CommandPalette() {
  const open = useGuardStore((s) => s.palette);
  const setOpen = useGuardStore((s) => s.setPalette);
  const changeActor = useGuardStore((s) => s.changeActor);
  const setShortcuts = useGuardStore((s) => s.setShortcuts);
  const setReporting = useGuardStore((s) => s.setReporting);
  const navigate = useGo();
  const [search, setSearch] = useState('');
  const q = useDebounced(search.trim());
  const manifest = useManifest();
  const found = useQuery(['guard', 'palette', q], () => guardAPI.findings({ q, view: 'open', source: 'all', limit: 8 }),
    { enabled: open && q.length > 1, keepPreviousData: true });

  const go = (to) => {
    setOpen(false);
    setSearch('');
    if (typeof to === 'function') to(); else navigate(to);
  };

  return (
    <>
      <GlobalStyles styles={css} />
      <Command.Dialog open={open} onOpenChange={(v) => { setOpen(v); if (!v) setSearch(''); }} label="Command menu">
        <Command.Input value={search} onValueChange={setSearch} placeholder="Search findings, pages, targets…" />
        <Command.List>
          <Command.Empty>{found.isFetching ? 'Searching…' : 'Nothing found'}</Command.Empty>
          {q.length > 1 && found.data?.findings?.length > 0 && (
            <Command.Group heading="Findings">
              {found.data.findings.map((f) => (
                <Command.Item key={f.fingerprint} value={`${f.fingerprint} ${f.message} ${search}`}
                  onSelect={() => go(findingPath(f.fingerprint, f.check_name))}>
                  <StatusBadge status={f.severity} />
                  <Box sx={{ minWidth: 0, flex: 1 }}>
                    <Typography variant="body2" noWrap>{f.message}</Typography>
                    <Typography variant="caption" color="text.secondary" noWrap>
                      {`${f.target} / ${f.check_name} · ${keyLabel(f)}`}
                    </Typography>
                  </Box>
                  {f.check_name === REPORTED && <ReportedBadge />}
                </Command.Item>
              ))}
            </Command.Group>
          )}
          <Command.Group heading="Go to">
            {GO.map((p) => (
              <Command.Item key={p.path} value={`go ${p.label}`} onSelect={() => go(p.path)}>
                {icon(p.icon)}<Box sx={{ flex: 1 }}>{p.label}</Box><Kbd>{`G ${p.key.toUpperCase()}`}</Kbd>
              </Command.Item>
            ))}
          </Command.Group>
          <Command.Group heading="Targets">
            {(manifest.data?.targets || []).map((t) => (
              <Command.Item key={t.name} value={`target ${t.name}`} onSelect={() => go(`/checks?target=${t.name}`)}>
                <GroupIcon target={t.name} size={17} /><Box sx={{ flex: 1, fontFamily: fd.mono, fontSize: 13 }}>{t.name}</Box>
                <Typography variant="caption" color="text.secondary">{`${t.checks.length} checks`}</Typography>
              </Command.Item>
            ))}
          </Command.Group>
          <Command.Group heading="Do">
            <Command.Item value="report an issue problem bug" onSelect={() => go(() => setReporting({ target: 'general' }))}>
              {icon(ReportGmailerrorred)}<Box sx={{ flex: 1 }}>Report an issue</Box><Kbd>I</Kbd>
            </Command.Item>
          </Command.Group>
          <Command.Group heading="You">
            <Command.Item value="change your name" onSelect={() => go(() => changeActor().catch(() => {}))}>
              {icon(Person)}Change your name
            </Command.Item>
            <Command.Item value="keyboard shortcuts" onSelect={() => go(() => setShortcuts(true))}>
              {icon(Keyboard)}Keyboard shortcuts
            </Command.Item>
          </Command.Group>
        </Command.List>
      </Command.Dialog>
      <ShortcutsDialog />
    </>
  );
}

const SHORTCUTS = [
  ['Anywhere', [['Ctrl K', 'Command menu'], ['?', 'This list'], ['I', 'Report an issue'], ...GO.map((p) => [`G ${p.key.toUpperCase()}`, p.label])]],
  ['Findings', [['/', 'Search'], ['J / K', 'Next / previous row'], ['X', 'Select row'], ['Enter', 'Open'],
    ['A', 'Acknowledge'], ['S', 'Snooze'], ['Esc', 'Clear selection / close']]],
];

function ShortcutsDialog() {
  const open = useGuardStore((s) => s.shortcuts);
  const setOpen = useGuardStore((s) => s.setShortcuts);
  return (
    <Dialog open={open} onClose={() => setOpen(false)} maxWidth="xs" fullWidth>
      <DialogTitle sx={{ fontSize: 16, fontWeight: 600 }}>Keyboard shortcuts</DialogTitle>
      <DialogContent>
        {SHORTCUTS.map(([group, rows]) => (
          <Box key={group} sx={{ mb: 2 }}>
            <Typography variant="overline" color="text.secondary">{group}</Typography>
            {rows.map(([k, label]) => (
              <Stack key={k} direction="row" justifyContent="space-between" sx={{ py: 0.5 }}>
                <Typography variant="body2">{label}</Typography><Kbd>{k}</Kbd>
              </Stack>
            ))}
          </Box>
        ))}
      </DialogContent>
    </Dialog>
  );
}

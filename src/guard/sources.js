import {
  AccountTreeOutlined, EditNoteOutlined, GitHub, Http, ScheduleOutlined, StorageOutlined, SyncOutlined, TouchAppOutlined,
} from '@mui/icons-material';
import { Box, ButtonBase, Divider, Link, Stack, Tooltip, Typography } from '@mui/material';
import { useState } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import { fd, tone } from '../theme';
import { Mono, Panel, Pill } from './ui';

export const KIND = {
  pipeline: ['Pipeline', 'primary', SyncOutlined, 'Written by a job in the org'],
  database: ['Database view', 'info', StorageOutlined, 'Computed in the database from other tables'],
  manual: ['Manual', 'warn', EditNoteOutlined, 'Entered by hand, or no writer found in the org\'s code'],
};

export const TRIGGER = {
  github: ['GitHub Actions', GitHub, 'Runs on a GitHub Actions schedule, watched on the GitHub Actions page'],
  'cron-job.org': ['cron-job.org', ScheduleOutlined, 'Started from cron-job.org: Guard cannot see a missed run'],
  dagu: ['Dagu', AccountTreeOutlined, 'Scheduled in Dagu: Guard cannot see a missed run'],
  api: ['API', Http, 'Writes when something calls its API'],
  unscheduled: ['No schedule', TouchAppOutlined, 'No schedule found: someone runs it by hand'],
};

export const sourcesPath = (q) => `/sources?q=${encodeURIComponent(q)}`;

export function KindPill({ kind }) {
  const [label, name, Icon, why] = KIND[kind] || KIND.manual;
  return <Tooltip title={why}><Box component="span"><Pill name={name} icon={Icon}>{label}</Pill></Box></Tooltip>;
}

export function Writer({ w }) {
  const [label, Icon, why] = TRIGGER[w.trigger] || TRIGGER.unscheduled;
  const watched = w.trigger === 'github';
  return (
    <Stack direction="row" spacing={0.75} alignItems="center" sx={{ minWidth: 0 }}>
      <Link href={w.url} target="_blank" rel="noreferrer" underline="hover" title={w.repo}
        sx={{ fontFamily: fd.mono, fontSize: 12.5, fontWeight: 600, color: fd.fg, overflow: 'hidden',
          textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
        {w.repo}
      </Link>
      <Tooltip title={why}>
        <Box component="span" sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.4, flexShrink: 0, fontSize: 11.5,
          fontWeight: 600, color: watched ? fd.subtle : tone('warn').fg }}>
          <Icon sx={{ fontSize: 13 }} />{label}
        </Box>
      </Tooltip>
    </Stack>
  );
}

const TableChip = ({ table }) => (
  <Link component={RouterLink} to={sourcesPath(table)} underline="hover"
    sx={{ fontFamily: fd.mono, fontSize: 12, color: fd.mutedFg, px: 0.6, py: 0.1, borderRadius: '5px',
      bgcolor: fd.bg, border: `1px solid ${fd.borderSoft}`, whiteSpace: 'nowrap' }}>
    {table}
  </Link>
);

const Label = ({ children }) => (
  <Typography component="span" variant="caption" sx={{ color: fd.subtle, fontWeight: 600, flexShrink: 0 }}>{children}</Typography>
);

const SHOW = 3;

export function Origin({ s }) {
  const [all, setAll] = useState(false);
  return (
    <Stack spacing={0.75} sx={{ minWidth: 0 }}>
      {s.kind === 'database' && (
        <Stack direction="row" sx={{ gap: 0.5, flexWrap: 'wrap', alignItems: 'center' }}>
          <Label>View over</Label>
          {s.upstream.length ? s.upstream.map((t) => <TableChip key={t} table={t} />)
            : <Typography component="span" variant="caption" sx={{ color: fd.mutedFg }}>other tables</Typography>}
          {s.defined_in && (
            <Link href={s.defined_in} target="_blank" rel="noreferrer" underline="hover"
              sx={{ fontSize: 12, color: fd.mutedFg }}>in supabase-backend</Link>
          )}
        </Stack>
      )}
      {s.writers.length > 0 && (
        <Stack spacing={0.4} sx={{ minWidth: 0, alignItems: 'flex-start' }}>
          {s.kind === 'database' && <Label>Fed by</Label>}
          {(all ? s.writers : s.writers.slice(0, SHOW)).map((w) => <Writer key={w.repo} w={w} />)}
          {s.writers.length > SHOW && (
            <ButtonBase onClick={() => setAll(!all)}
              sx={{ fontSize: 12, fontWeight: 600, color: fd.primary, borderRadius: '4px', px: 0.25 }}>
              {all ? 'Show fewer' : `+${s.writers.length - SHOW} more`}
            </ButtonBase>
          )}
        </Stack>
      )}
      {s.manual_inputs.length > 0 && (
        <Stack direction="row" sx={{ gap: 0.5, flexWrap: 'wrap', alignItems: 'center' }}>
          <Label>Plus manual input</Label>
          {s.manual_inputs.map((t) => <TableChip key={t} table={t} />)}
        </Stack>
      )}
      {s.kind === 'manual' && !s.writers.length && (
        <Typography variant="body2" sx={{ color: tone('warn').fg, fontSize: 12.5 }}>No job writes this table</Typography>
      )}
    </Stack>
  );
}

export function SourceList({ sources }) {
  if (!sources?.length) return null;
  return (
    <Box>
      <Typography variant="overline" color="text.secondary">Where the data comes from</Typography>
      <Divider sx={{ mb: 1.5 }} />
      <Stack spacing={1.25}>
        {sources.map((s) => (
          <Box key={s.table} sx={{ p: 1.5, borderRadius: '10px', border: `1px solid ${fd.borderSoft}`, bgcolor: fd.bg }}>
            <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 1 }}>
              <Mono sx={{ fontWeight: 600, fontSize: 13, flex: 1, minWidth: 0, overflowWrap: 'anywhere' }}>{s.table}</Mono>
              <KindPill kind={s.kind} />
            </Stack>
            <Origin s={s} />
            {s.note && <Typography variant="caption" sx={{ display: 'block', mt: 1, color: fd.mutedFg }}>{s.note}</Typography>}
          </Box>
        ))}
      </Stack>
    </Box>
  );
}

export function OffGithub({ writers, title = 'Not watched by the GitHub Actions check' }) {
  if (!writers?.length) return null;
  return (
    <Panel>
      <Box sx={{ px: 2, pt: 1.5, pb: 1 }}>
        <Typography variant="subtitle1">{`${title} · ${writers.length}`}</Typography>
        <Typography variant="body2" sx={{ color: fd.mutedFg }}>
          These jobs run outside GitHub schedules, so if one stops it only shows up later as stale data.
        </Typography>
      </Box>
      {writers.map((w) => (
        <Box key={w.repo} sx={{ display: 'grid', alignItems: 'center', columnGap: 2, rowGap: 0.75, px: 2, py: 1.1,
          gridTemplateColumns: { xs: '1fr', md: 'minmax(0, 1fr) minmax(0, 2fr)' }, borderTop: `1px solid ${fd.borderSoft}` }}>
          <Writer w={w} />
          <Stack direction="row" sx={{ gap: 0.5, flexWrap: 'wrap' }}>{w.tables.map((t) => <TableChip key={t} table={t} />)}</Stack>
        </Box>
      ))}
    </Panel>
  );
}

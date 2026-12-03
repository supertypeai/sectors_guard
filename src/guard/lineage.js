import { CodeOutlined, EditNoteOutlined, StorageOutlined } from '@mui/icons-material';
import { Box, Link, Stack, Tooltip, Typography } from '@mui/material';
import { fd } from '../theme';
import { Mono, Pill } from './ui';

export const ORG = 'supertypeai';
export const GITHUB = 'GitHub Actions';
const KIND = {
  'DB view': ['muted', StorageOutlined, 'A view or materialized view in the database, defined in supabase-backend'],
  'DB function': ['muted', StorageOutlined, 'A database function or pg_cron job, defined in supabase-backend'],
  manual: ['muted', EditNoteOutlined, 'Filled in by hand; no pipeline writes it'],
  'cron-job.org': ['warn', null, 'Triggered from cron-job.org, so GitHub has no schedule to check'],
  Dagu: ['warn', null, 'Runs on Dagu, outside GitHub Actions'],
  'API on Fly': ['warn', null, 'Written by an API on Fly when articles are submitted'],
  'no schedule found': ['warn', null, 'No cron in GitHub, Dagu or cron-job.org; it may only run when started by hand'],
};

export const repoUrl = (repo) => `https://github.com/${ORG}/${repo}`;
export const onGitHub = (w) => w.runs_on === GITHUB || w.runs_on === 'cron-job.org';
export const workflowUrl = (w, file) => (onGitHub(w) ? `${repoUrl(w.repo)}/actions/workflows/${file}`
  : `${repoUrl(w.repo)}/blob/HEAD/.dagu/workflows/${file}`);

export function RunsOn({ value }) {
  if (!value || value === GITHUB) return null;
  const [t, icon, why] = KIND[value] || ['muted', null, value];
  return <Tooltip title={why}><span><Pill name={t} icon={icon} dot={false}>{value}</Pill></span></Tooltip>;
}

export function TableList({ tables, prefix = 'Writes' }) {
  if (!tables?.length) return null;
  return (
    <Typography variant="body2" sx={{ fontSize: 12.5, color: fd.mutedFg, mt: 0.25 }}>
      {`${prefix} `}
      {tables.map((t, i) => (
        <Box component="span" key={t}>
          {i > 0 && ', '}
          <Mono sx={{ color: fd.fg }}>{t}</Mono>
        </Box>
      ))}
    </Typography>
  );
}

function WriterLine({ w }) {
  if (w.runs_on === 'manual') {
    return <Stack direction="row" spacing={1} alignItems="center"><RunsOn value="manual" /><Typography variant="body2">Manual input, no pipeline</Typography></Stack>;
  }
  return (
    <Stack direction="row" spacing={1} alignItems="center" useFlexGap flexWrap="wrap">
      <CodeOutlined sx={{ fontSize: 16, color: fd.primary }} />
      <Link href={repoUrl(w.repo)} target="_blank" rel="noreferrer" underline="hover"
        sx={{ fontFamily: fd.mono, fontSize: 13, fontWeight: 600, color: fd.fg }}>{w.repo}</Link>
      {w.workflows.map((f) => (
        <Link key={f} href={workflowUrl(w, f)} target="_blank" rel="noreferrer" underline="hover"
          sx={{ fontFamily: fd.mono, fontSize: 12.5, color: fd.mutedFg }}>{f}</Link>
      ))}
      <RunsOn value={w.runs_on} />
    </Stack>
  );
}

export function FixIn({ source }) {
  const writers = source?.writers || [];
  if (!writers.length) return null;
  return (
    <Box sx={{ p: 2, borderRadius: '12px', border: `1px solid ${fd.borderSoft}`, bgcolor: fd.bg }}>
      <Typography variant="subtitle2" sx={{ mb: 1 }}>
        {writers.length > 1 ? 'Fix it where the data is written: one of these' : 'Fix it where the data is written'}
      </Typography>
      <Stack spacing={1}>{writers.map((w) => <WriterLine key={w.label} w={w} />)}</Stack>
    </Box>
  );
}

export function FixInChip({ source }) {
  const writers = source?.writers || [];
  if (!writers.length) return null;
  const [first] = writers;
  const name = first.runs_on === 'manual' ? 'manual input' : first.repo;
  return (
    <Tooltip title={source.fix_in}>
      <Box component="span" sx={{ display: { xs: 'none', lg: 'inline-flex' }, alignItems: 'center', gap: 0.5, px: 0.8,
        height: 22, borderRadius: '6px', fontSize: 12, color: fd.mutedFg, whiteSpace: 'nowrap', flexShrink: 0,
        boxShadow: `inset 0 0 0 1px ${fd.border}`, maxWidth: 280, overflow: 'hidden' }}>
        <CodeOutlined sx={{ fontSize: 14, color: fd.primary }} />
        <Mono sx={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{name}</Mono>
        {writers.length > 1 && <Box component="span" sx={{ color: fd.subtle }}>{`+${writers.length - 1}`}</Box>}
      </Box>
    </Tooltip>
  );
}

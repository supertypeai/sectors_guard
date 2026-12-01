import {
  CancelOutlined, CheckCircleOutline, HelpOutline, KeyboardArrowDown, KeyboardArrowRight, OpenInNew,
  PauseCircleOutline, ScheduleOutlined,
} from '@mui/icons-material';
import { Box, Button, ButtonBase, Link, Stack, Tooltip, Typography } from '@mui/material';
import { useMemo, useState } from 'react';
import { useQuery } from 'react-query';
import { Link as RouterLink } from 'react-router-dom';
import { describeCron } from '../../guard/cron';
import { findingPath, plural, relTime } from '../../guard/format';
import { useSearchText } from '../../guard/queries';
import useUrlParams from '../../guard/useUrlParams';
import {
  EmptyState, ErrorState, FilterMenu, Mono, NoMatches, PageHeader, Panel, Pill, RelTime, RowsSkeleton, SearchField,
  Segmented,
} from '../../guard/ui';
import { guardAPI } from '../../services/api';
import { fd, tone } from '../../theme';

const STATUS = {
  failed: ['Failing', 'danger', CancelOutlined],
  missed: ['Missed run', 'warn', ScheduleOutlined],
  not_found: ['Not found', 'destructive', HelpOutline],
  disabled: ['Disabled', 'muted', PauseCircleOutline],
  ok: ['Healthy', 'success', CheckCircleOutline],
};
const ORDER = Object.keys(STATUS);
const ORIGIN = {
  both: ['Both', 'In the workflows sheet and found in the org'],
  discovered: ['Found', 'Found in the org but not listed in the workflows sheet'],
  sheet: ['Sheet', 'Listed in the workflows sheet but not found in the org'],
};
const NOTE = {
  failed: 'Latest run failed',
  missed: 'No run since its last scheduled time',
  not_found: 'Workflow not found, or the repo is not readable with the token',
  disabled: 'Workflow is turned off in GitHub',
};
const RESULT = {
  success: 'Passed', failure: 'Failed', cancelled: 'Cancelled', skipped: 'Skipped', timed_out: 'Timed out',
  startup_failure: 'Failed to start', action_required: 'Waiting for approval', neutral: 'Neutral',
};
const DEFAULTS = { scope: 'ingestion', status: [], origin: [], schedule: 'all', q: '' };
const SCOPES = [['ingestion', 'Ingestion'], ['other', 'Other'], ['all', 'All']];

const statusOf = (w) => w.problems[0]?.[0] || 'ok';

function RunCell({ run }) {
  if (!run) return <Typography variant="body2" sx={{ color: fd.subtle }}>No recent runs</Typography>;
  const done = run.status === 'completed';
  const label = done ? RESULT[run.conclusion] || run.conclusion : run.status === 'queued' ? 'Queued' : 'Running';
  const color = !done ? fd.info : run.conclusion === 'success' ? fd.successInk
    : ['failure', 'timed_out', 'startup_failure'].includes(run.conclusion) ? fd.danger : fd.mutedFg;
  return (
    <Link href={run.html_url} target="_blank" rel="noreferrer" underline="hover"
      sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.5, fontSize: 13, color: fd.fg }}>
      <Box component="span" sx={{ color, fontWeight: 600 }}>{label}</Box>
      <RelTime ts={run.created_at} sx={{ color: fd.mutedFg }} />
      <OpenInNew sx={{ fontSize: 13, color: fd.subtle }} />
    </Link>
  );
}

function Schedule({ crons }) {
  if (!crons.length) return <Typography variant="body2" sx={{ color: fd.subtle }}>No schedule</Typography>;
  const [first, ...rest] = crons.map(describeCron);
  return (
    <Tooltip title={crons.join(' · ')}>
      <Typography variant="body2" sx={{ color: fd.mutedFg }}>
        {first}{rest.length > 0 && <Box component="span" sx={{ color: fd.subtle }}>{` +${rest.length} more`}</Box>}
      </Typography>
    </Tooltip>
  );
}

function Row({ w, org }) {
  const status = statusOf(w);
  const [label, name, Icon] = STATUS[status];
  const [origin, why] = ORIGIN[w.origin];
  return (
    <Box sx={{ display: 'grid', alignItems: 'center', columnGap: 2, rowGap: 0.5, px: 2, py: 1.25,
      gridTemplateColumns: { xs: '1fr', md: '128px minmax(0, 2fr) minmax(0, 1.3fr) minmax(0, 1.3fr) 132px' },
      borderBottom: `1px solid ${fd.borderSoft}`, '&:last-of-type': { borderBottom: 0 } }}>
      <Box sx={{ display: { xs: 'none', md: 'block' } }}><Pill name={name} icon={Icon}>{label}</Pill></Box>
      <Box sx={{ minWidth: 0 }}>
        <Box sx={{ display: { md: 'none' }, mb: 0.5 }}><Pill name={name} icon={Icon}>{label}</Pill></Box>
        <Stack direction="row" spacing={0.75} alignItems="center" sx={{ minWidth: 0 }}>
          <Mono title={w.file} sx={{ fontSize: 13, fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {w.file}
          </Mono>
          <Tooltip title={why}>
            <Box component="span" sx={{ px: 0.6, height: 18, display: 'inline-flex', alignItems: 'center', flexShrink: 0,
              borderRadius: '5px', fontSize: 11, fontWeight: 600, color: w.origin === 'discovered' ? fd.primary : fd.mutedFg,
              boxShadow: `inset 0 0 0 1px ${w.origin === 'discovered' ? fd.primary : fd.border}` }}>{origin}</Box>
          </Tooltip>
          {!w.ingestion && (
            <Tooltip title="Not a data ingestion workflow, so it never creates a finding or email">
              <Box component="span" sx={{ fontSize: 11, color: fd.subtle, whiteSpace: 'nowrap' }}>Not alerting</Box>
            </Tooltip>
          )}
        </Stack>
        <Link href={`https://github.com/${w.owner}/${w.repo}/actions`} target="_blank" rel="noreferrer" underline="hover"
          sx={{ fontSize: 12.5, color: fd.mutedFg }}>
          {w.owner === org ? w.repo : `${w.owner}/${w.repo}`}
        </Link>
        {status !== 'ok' && (
          <Typography variant="body2" sx={{ color: tone(name).fg, fontSize: 12.5, mt: 0.25 }}>
            {w.problems.map(([kind]) => NOTE[kind]).join(' · ')}
          </Typography>
        )}
      </Box>
      <Schedule crons={w.crons || []} />
      <Box><RunCell run={status === 'failed' ? w.result : w.last_run} /></Box>
      <Box sx={{ textAlign: { md: 'right' } }}>
        {w.finding && (
          <Link component={RouterLink} to={findingPath(w.finding.fingerprint)} underline="hover"
            sx={{ fontSize: 12.5, color: fd.primary, fontWeight: 600 }}>
            {`Open for ${relTime(w.finding.first_seen).replace(' ago', '')}`}
          </Link>
        )}
      </Box>
    </Box>
  );
}

function Summary({ counts, active, onPick }) {
  return (
    <Stack direction="row" sx={{ mb: 2, gap: 1, flexWrap: 'wrap' }}>
      {ORDER.map((s) => {
        const [label, name, Icon] = STATUS[s];
        const on = active.includes(s);
        const t = tone(name);
        return (
          <ButtonBase key={s} onClick={() => onPick(s)} aria-pressed={on}
            sx={{ gap: 1, px: 1.5, py: 1, borderRadius: '10px', bgcolor: fd.card, minWidth: 112,
              justifyContent: 'flex-start', border: `1px solid ${on ? t.fg : fd.borderSoft}`,
              opacity: counts[s] ? 1 : 0.6 }}>
            <Icon sx={{ fontSize: 18, color: t.fg }} />
            <Box sx={{ textAlign: 'left' }}>
              <Typography sx={{ fontSize: 18, fontWeight: 700, lineHeight: 1.1, fontVariantNumeric: 'tabular-nums' }}>
                {counts[s] || 0}
              </Typography>
              <Typography variant="caption" sx={{ color: fd.mutedFg }}>{label}</Typography>
            </Box>
          </ButtonBase>
        );
      })}
    </Stack>
  );
}

export default function Actions() {
  const [p, set] = useUrlParams(DEFAULTS);
  const [text, setText] = useSearchText(p.q, (q) => set({ q }, { replace: true }));
  const [showHealthy, setShowHealthy] = useState(false);
  const { data, isLoading, error, refetch } = useQuery(['guard', 'github-actions'], guardAPI.githubActions,
    { refetchInterval: 300000, staleTime: 60000 });

  const all = useMemo(() => (data?.workflows || []).filter((w) => p.scope === 'all'
    || w.ingestion === (p.scope === 'ingestion')).sort((a, b) => (
    ORDER.indexOf(statusOf(a)) - ORDER.indexOf(statusOf(b)) || a.repo.localeCompare(b.repo)
    || a.file.localeCompare(b.file))), [data, p.scope]);
  const counts = useMemo(() => all.reduce((c, w) => ({ ...c, [statusOf(w)]: (c[statusOf(w)] || 0) + 1 }), {}), [all]);
  const shown = all.filter((w) => (!p.status.length || p.status.includes(statusOf(w)))
    && (!p.origin.length || p.origin.includes(w.origin))
    && (p.schedule === 'all' || (p.schedule === 'scheduled') === ((w.crons || []).length > 0))
    && (!p.q || `${w.repo}/${w.file}`.toLowerCase().includes(p.q.toLowerCase())));
  const problems = shown.filter((w) => statusOf(w) !== 'ok');
  const healthy = shown.filter((w) => statusOf(w) === 'ok');
  const filtered = p.status.length || p.origin.length || p.schedule !== 'all' || p.q;
  const openHealthy = showHealthy || !problems.length || p.status.includes('ok');
  const pick = (s) => set({ status: p.status.length === 1 && p.status[0] === s ? [] : [s] });

  const subtitle = data?.checked_at
    ? `Workflows across ${data.org}, checked every hour · last checked ${relTime(data.checked_at)}`
    : 'Workflows across the org and the workflows sheet, checked every hour';

  return (
    <>
      <PageHeader title="GitHub Actions" subtitle={subtitle} />
      {error && <ErrorState error={error} onRetry={refetch} what="GitHub Actions" />}
      {isLoading && <Panel><RowsSkeleton /></Panel>}
      {data && !data.configured && (
        <Box sx={{ mb: 2, px: 2, py: 1.25, borderRadius: '10px', bgcolor: tone('warn').bg, color: tone('warn').fg,
          fontSize: 13.5 }}>
          Not checking GitHub yet: set <Mono sx={{ fontWeight: 600 }}>GUARD_GITHUB_TOKEN</Mono> on the backend.
        </Box>
      )}
      {data && !data.workflows.length && (
        <Panel>
          <EmptyState tone="muted" title="No workflow status yet"
            body={data.configured ? 'The hourly check fills this page after its first run.'
              : 'Workflows show up here once the token is set and the hourly check runs.'} />
        </Panel>
      )}
      {data?.workflows.length > 0 && (
        <>
          <Stack direction={{ xs: 'column', sm: 'row' }} sx={{ mb: 1.5, gap: 1, alignItems: { sm: 'center' } }}>
            <Segmented value={p.scope} onChange={(v) => set({ scope: v })} options={SCOPES} />
            <Typography variant="caption" sx={{ color: fd.subtle }}>
              {p.scope === 'other' ? 'Shown for reference; these never create findings or emails'
                : 'Ingestion: workflows in the sheet, plus scheduled data workflows found in the org'}
            </Typography>
          </Stack>
          <Summary counts={counts} active={p.status} onPick={pick} />
          <Stack direction="row" sx={{ mb: 1.5, gap: 1, flexWrap: 'wrap', alignItems: 'center' }}>
            <SearchField value={text} onChange={setText} placeholder="Search repo or workflow" width={{ xs: '100%', sm: 260 }}
              hint="" />
            <FilterMenu label="Status" value={p.status} onChange={(v) => set({ status: v })}
              options={ORDER.map((s) => ({ value: s, label: STATUS[s][0], count: counts[s] || 0 }))} />
            <FilterMenu label="Origin" value={p.origin} onChange={(v) => set({ origin: v })}
              options={Object.entries(ORIGIN).map(([v, [label, why]]) => ({ value: v, label: `${label}: ${why.toLowerCase()}` }))} />
            <Segmented value={p.schedule} onChange={(v) => set({ schedule: v })}
              options={[['all', 'All'], ['scheduled', 'Scheduled'], ['unscheduled', 'Not scheduled']]} />
          </Stack>
          {!shown.length ? (
            <Panel><NoMatches what="workflows" onClear={() => { setText(''); set({ status: [], origin: [], schedule: 'all', q: '' }); }} /></Panel>
          ) : (
            <Stack spacing={2}>
              {problems.length > 0 && (
                <Panel>
                  <Typography variant="subtitle1" sx={{ px: 2, pt: 1.5, pb: 1 }}>
                    {`Needs attention · ${problems.length}`}
                  </Typography>
                  {problems.map((w) => <Row key={`${w.owner}/${w.repo}/${w.file}`} w={w} org={data.org} />)}
                </Panel>
              )}
              {healthy.length > 0 && (
                <Panel>
                  <Button fullWidth onClick={() => setShowHealthy(!openHealthy)} disabled={!problems.length}
                    startIcon={openHealthy ? <KeyboardArrowDown /> : <KeyboardArrowRight />}
                    sx={{ justifyContent: 'flex-start', px: 2, py: 1.25, color: fd.fg, fontWeight: 600,
                      '&.Mui-disabled': { color: fd.fg } }}>
                    {`Healthy · ${plural(healthy.length, 'workflow')}`}
                  </Button>
                  {openHealthy && healthy.map((w) => <Row key={`${w.owner}/${w.repo}/${w.file}`} w={w} org={data.org} />)}
                </Panel>
              )}
            </Stack>
          )}
          {filtered && <Typography variant="caption" sx={{ display: 'block', mt: 1, color: fd.subtle }}>
            {`Showing ${shown.length} of ${plural(all.length, 'workflow')}`}
          </Typography>}
        </>
      )}
    </>
  );
}

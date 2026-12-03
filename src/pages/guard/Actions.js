import {
  CancelOutlined, CheckCircleOutline, HelpOutline, KeyboardArrowDown, KeyboardArrowRight, OpenInNew,
  PauseCircleOutline, ScheduleOutlined, VisibilityOffOutlined,
} from '@mui/icons-material';
import { Box, Button, ButtonBase, Link, Stack, Tooltip, Typography } from '@mui/material';
import { useMemo, useState } from 'react';
import { useQuery } from 'react-query';
import { Link as RouterLink } from 'react-router-dom';
import { describeCron } from '../../guard/cron';
import { findingPath, plural, relTime } from '../../guard/format';
import { onGitHub, repoUrl, RunsOn, TableList, workflowUrl } from '../../guard/lineage';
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
const RUNS_ELSEWHERE = { Dagu: 'check the Dagu log', 'API on Fly': 'check the Fly logs', 'no schedule found': 'ask its owner' };
const DEFAULTS = { status: [], origin: [], schedule: 'all', q: '' };

const statusOf = (w) => w.problems[0]?.[0] || 'ok';
const matches = (q, ...fields) => !q || fields.flat().filter(Boolean).join(' ').toLowerCase().includes(q.toLowerCase());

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

function NextRun({ ts }) {
  if (!ts) return <Box />;
  return (
    <Typography variant="body2" sx={{ color: fd.mutedFg }}>
      {'Next '}<RelTime ts={ts} sx={{ color: fd.fg, fontWeight: 600 }} />
    </Typography>
  );
}

function Row({ w, org }) {
  const status = statusOf(w);
  const [label, name, Icon] = STATUS[status];
  const [origin, why] = ORIGIN[w.origin];
  return (
    <Box sx={{ display: 'grid', alignItems: 'center', columnGap: 2, rowGap: 0.5, px: 2, py: 1.25,
      gridTemplateColumns: { xs: '1fr', md: '128px minmax(0, 2fr) minmax(0, 1.3fr) minmax(0, 0.8fr) minmax(0, 1.2fr) 132px' },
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
        </Stack>
        <Link href={`https://github.com/${w.owner}/${w.repo}/actions`} target="_blank" rel="noreferrer" underline="hover"
          sx={{ fontSize: 12.5, color: fd.mutedFg }}>
          {w.owner === org ? w.repo : `${w.owner}/${w.repo}`}
        </Link>
        <TableList tables={w.writes} />
        {status !== 'ok' && (
          <Typography variant="body2" sx={{ color: tone(name).fg, fontSize: 12.5, mt: 0.25 }}>
            {w.problems.map(([kind]) => NOTE[kind]).join(' · ')}
          </Typography>
        )}
      </Box>
      <Schedule crons={w.crons || []} />
      <NextRun ts={w.next_run} />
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

function Unscheduled({ rows }) {
  return (
    <Panel>
      <Box sx={{ px: 2, pt: 1.5, pb: 1.25, borderBottom: `1px solid ${fd.borderSoft}` }}>
        <Stack direction="row" spacing={1} alignItems="center">
          <VisibilityOffOutlined sx={{ fontSize: 18, color: fd.warnInk }} />
          <Typography variant="subtitle1">{`Not on a GitHub schedule · ${rows.length}`}</Typography>
        </Stack>
        <Typography variant="body2" sx={{ color: fd.mutedFg, mt: 0.25 }}>
          These pipelines write tables Guard checks, but run outside GitHub's scheduler. A missed run here never raises
          an alert; it only shows up later as stale data.
        </Typography>
      </Box>
      {rows.map((b) => (
        <Box key={b.label} sx={{ display: 'grid', alignItems: 'center', columnGap: 2, rowGap: 0.75, px: 2, py: 1.25,
          gridTemplateColumns: { xs: '1fr', md: '128px minmax(0, 2fr) minmax(0, 2.1fr) minmax(0, 1.2fr) 132px' },
          borderBottom: `1px solid ${fd.borderSoft}`, '&:last-of-type': { borderBottom: 0 } }}>
          <Box><RunsOn value={b.runs_on} /></Box>
          <Box sx={{ minWidth: 0 }}>
            {b.workflows.length ? (
              <Link href={workflowUrl(b, b.workflows[0])} target="_blank" rel="noreferrer" underline="hover"
                sx={{ display: 'block', fontFamily: fd.mono, fontSize: 13, fontWeight: 600, color: fd.fg }}>{b.workflows[0]}</Link>
            ) : <Mono sx={{ fontSize: 13, fontWeight: 600 }}>{b.repo}</Mono>}
            <Link href={repoUrl(b.repo)} target="_blank" rel="noreferrer" underline="hover"
              sx={{ display: 'block', fontSize: 12.5, color: fd.mutedFg }}>{b.repo}</Link>
          </Box>
          <TableList tables={b.tables} />
          <Box>
            {onGitHub(b) ? <RunCell run={b.last_run} />
              : <Typography variant="body2" sx={{ color: fd.subtle }}>{`No GitHub runs: ${RUNS_ELSEWHERE[b.runs_on]}`}</Typography>}
          </Box>
          <Box />
        </Box>
      ))}
    </Panel>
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

  const all = useMemo(() => [...(data?.workflows || [])].sort((a, b) => (
    ORDER.indexOf(statusOf(a)) - ORDER.indexOf(statusOf(b)) || a.repo.localeCompare(b.repo)
    || a.file.localeCompare(b.file))), [data]);
  const counts = useMemo(() => all.reduce((c, w) => ({ ...c, [statusOf(w)]: (c[statusOf(w)] || 0) + 1 }), {}), [all]);
  const shown = all.filter((w) => (!p.status.length || p.status.includes(statusOf(w)))
    && (!p.origin.length || p.origin.includes(w.origin))
    && (p.schedule === 'all' || (p.schedule === 'scheduled') === ((w.crons || []).length > 0))
    && matches(p.q, w.repo, w.file, w.writes));
  const blind = (data?.unscheduled || []).filter((b) => !p.status.length && !p.origin.length
    && p.schedule !== 'scheduled' && matches(p.q, b.repo, ...b.workflows, b.tables));
  const problems = shown.filter((w) => statusOf(w) !== 'ok');
  const healthy = shown.filter((w) => statusOf(w) === 'ok');
  const filtered = p.status.length || p.origin.length || p.schedule !== 'all' || p.q;
  const openHealthy = showHealthy || !problems.length || p.status.includes('ok');
  const pick = (s) => set({ status: p.status.length === 1 && p.status[0] === s ? [] : [s] });

  const subtitle = data?.checked_at
    ? `Data ingestion workflows across ${data.org}, checked every hour · last checked ${relTime(data.checked_at)}`
    : 'Data ingestion workflows from the org and the workflows sheet, checked every hour';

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
          <Summary counts={counts} active={p.status} onPick={pick} />
          <Stack direction="row" sx={{ mb: 1.5, gap: 1, flexWrap: 'wrap', alignItems: 'center' }}>
            <SearchField value={text} onChange={setText} placeholder="Search repo, workflow or table" width={{ xs: '100%', sm: 280 }}
              hint="" />
            <FilterMenu label="Status" value={p.status} onChange={(v) => set({ status: v })}
              options={ORDER.map((s) => ({ value: s, label: STATUS[s][0], count: counts[s] || 0 }))} />
            <FilterMenu label="Origin" value={p.origin} onChange={(v) => set({ origin: v })}
              options={Object.entries(ORIGIN).map(([v, [label, why]]) => ({ value: v, label: `${label}: ${why.toLowerCase()}` }))} />
            <Segmented value={p.schedule} onChange={(v) => set({ schedule: v })}
              options={[['all', 'All'], ['scheduled', 'Scheduled'], ['unscheduled', 'Not scheduled']]} />
          </Stack>
          {!shown.length && !blind.length ? (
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
              {blind.length > 0 && <Unscheduled rows={blind} />}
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

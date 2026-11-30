import { ArrowForward, AutoAwesome, CheckCircle, ErrorOutline, WarningAmber } from '@mui/icons-material';
import {
  Box, Button, ButtonBase, Skeleton, Stack, Table, TableBody, TableCell, TableHead, TableRow, Tooltip, Typography,
} from '@mui/material';
import { useEffect, useState } from 'react';
import { useQuery } from 'react-query';
import { Link as RouterLink, useNavigate } from 'react-router-dom';
import { dayLabel, plural, schedule, wib } from '../../guard/format';
import { useOverview } from '../../guard/queries';
import RunNowButton from '../../guard/RunNowButton';
import {
  ErrorState, Mono, PageHeader, Panel, RelTime, RowsSkeleton, STATES, STATUS, StatusBadge, TargetLabel, TierBadge,
} from '../../guard/ui';
import { guardAPI } from '../../services/api';
import { fd, tone } from '../../theme';

const BANNER = {
  red: { tone: 'danger', icon: ErrorOutline },
  amber: { tone: 'warn', icon: WarningAmber },
  green: { tone: 'success', icon: CheckCircle },
};

function reason(d) {
  const k = d.kpis;
  if (d.status === 'green') return ['All clear', 'No failing or warning findings need attention.'];
  const parts = [k.attention_fail && plural(k.attention_fail, 'failing finding'),
    k.attention_warn && plural(k.attention_warn, 'warning')].filter(Boolean);
  const errored = d.errored.length ? `${d.errored.join(', ')} errored on the last run` : '';
  return [d.status === 'red' ? 'Needs attention' : 'Warnings to review',
    [parts.length && `${parts.join(' and ')} need a look`, errored].filter(Boolean).join(' · ')];
}

function Banner({ data }) {
  const b = BANNER[data.status];
  const t = tone(b.tone);
  const [title, body] = reason(data);
  return (
    <Stack direction="row" alignItems="center" spacing={1.5} sx={{ p: 2, mb: 2, borderRadius: '12px', bgcolor: t.bg,
      border: `1px solid ${t.border}` }}>
      <b.icon sx={{ color: t.fg }} />
      <Box sx={{ flex: 1 }}>
        <Typography variant="subtitle1" sx={{ color: t.fg, fontWeight: 600 }}>{title}</Typography>
        <Typography variant="body2" color="text.secondary">{body}</Typography>
      </Box>
      {data.status !== 'green' && (
        <Button component={RouterLink} to="/findings" endIcon={<ArrowForward />} variant="outlined" size="small">
          Review findings
        </Button>
      )}
    </Stack>
  );
}

const VISIT = 'guard_last_visit';

function useLastVisit() {
  const [since] = useState(() => {
    try { return localStorage.getItem(VISIT); } catch (_) { return null; }
  });
  useEffect(() => {
    try { localStorage.setItem(VISIT, new Date().toISOString()); } catch (_) { /* storage unavailable */ }
  }, []);
  return since;
}

function SinceLastVisit() {
  const since = useLastVisit();
  const params = since ? { since } : { hours: 24 };
  const { data } = useQuery(['guard', 'changes', params], () => guardAPI.changes(params), { staleTime: 60000 });
  if (!data) return null;
  const claude = data.activity.filter((e) => e.via === 'mcp').length;
  const people = data.activity.length - claude;
  const runProblems = data.runs.problems.length;
  const items = [
    [data.new.count, 'new', '/findings?view=open&sort=newest', fd.fg],
    [data.regressed.count, 'regressed', '/findings?view=open', fd.danger],
    [data.resolved.count, 'resolved', '/findings?view=resolved', fd.successInk],
    [runProblems, runProblems === 1 ? 'run failed' : 'runs failed', '/runs', fd.danger],
    [people, people === 1 ? 'change by people' : 'changes by people', '/activity?via=ui', fd.fg],
    [claude, claude === 1 ? 'action by Claude' : 'actions by Claude', '/activity?via=mcp', fd.primary],
  ];
  return (
    <Panel sx={{ px: 2, py: 1.5, mb: 2.5 }}>
      <Stack direction="row" alignItems="center" spacing={2.5} flexWrap="wrap" useFlexGap>
        <Typography variant="subtitle2" sx={{ color: fd.mutedFg }}>
          {since ? <>Since your last visit · <RelTime ts={since} /></> : 'Last 24 hours'}
        </Typography>
        {items.map(([n, label, to, color]) => (
          <ButtonBase key={label} component={RouterLink} to={to} disabled={!n}
            sx={{ gap: 0.6, borderRadius: '6px', px: 0.5, '&:hover': { bgcolor: fd.bg } }}>
            <Typography sx={{ fontWeight: 700, fontSize: 15, color: n ? color : fd.subtle, fontVariantNumeric: 'tabular-nums' }}>
              {n.toLocaleString()}
            </Typography>
            <Typography variant="body2" color="text.secondary">{label}</Typography>
          </ButtonBase>
        ))}
      </Stack>
    </Panel>
  );
}

function Kpi({ label, value, sub, to, accent, icon: Icon }) {
  return (
    <ButtonBase component={RouterLink} to={to} sx={{ display: 'block', textAlign: 'left', p: 2, borderRadius: '12px',
      bgcolor: fd.card, border: `1px solid ${fd.borderSoft}`, transition: 'border-color 150ms ease-out',
      '&:hover': { borderColor: fd.border } }}>
      <Stack direction="row" spacing={0.75} alignItems="center">
        {Icon && <Icon sx={{ fontSize: 16, color: value ? accent : fd.subtle }} />}
        <Typography variant="body2" color="text.secondary">{label}</Typography>
      </Stack>
      <Typography sx={{ fontSize: 28, fontWeight: 600, lineHeight: 1.3, color: value ? accent : fd.fg,
        fontVariantNumeric: 'tabular-nums' }}>{value.toLocaleString()}</Typography>
      <Typography variant="caption" sx={{ color: fd.subtle }}>{sub}</Typography>
    </ButtonBase>
  );
}

function Targets({ targets }) {
  const navigate = useNavigate();
  return (
    <Panel>
      <Table size="small">
        <TableHead>
          <TableRow>
            <TableCell>Target</TableCell><TableCell>Last run</TableCell><TableCell>Schedule</TableCell>
            <TableCell>Needs attention</TableCell><TableCell />
          </TableRow>
        </TableHead>
        <TableBody>
          {targets.map((t) => (
            <TableRow key={t.name} hover sx={{ cursor: 'pointer' }} onClick={() => navigate(`/checks?target=${t.name}`)}>
              <TableCell sx={{ maxWidth: 300 }}>
                <Stack direction="row" spacing={1} alignItems="center">
                  <TargetLabel target={t.name} strong />
                  <TierBadge tier={t.tier} />
                </Stack>
                <Typography variant="caption" color="text.secondary" noWrap component="div" sx={{ pl: 3 }}>
                  {t.description}
                </Typography>
              </TableCell>
              <TableCell>
                {t.last_run ? (
                  <Stack direction="row" spacing={1} alignItems="center">
                    <StatusBadge status={t.last_run.status} />
                    <RelTime ts={t.last_run.started_at} sx={{ fontSize: 12.5, color: fd.mutedFg }} />
                  </Stack>
                ) : <Typography variant="caption" color="text.secondary">No run in 8 days</Typography>}
              </TableCell>
              <TableCell sx={{ fontSize: 12.5, color: fd.mutedFg, maxWidth: 170 }}>{schedule(t)}</TableCell>
              <TableCell>
                <Stack direction="row" spacing={0.75}>
                  {t.counts.FAIL > 0 && <StatusBadge status="FAIL" count={t.counts.FAIL} />}
                  {t.counts.WARN > 0 && <StatusBadge status="WARN" count={t.counts.WARN} />}
                  {!t.counts.FAIL && !t.counts.WARN && <Typography variant="caption" color="text.secondary">None</Typography>}
                </Stack>
              </TableCell>
              <TableCell align="right" onClick={(e) => e.stopPropagation()}>
                <RunNowButton target={t.name} />
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </Panel>
  );
}

function ClaudeCard() {
  const params = { via: 'mcp', limit: 5 };
  const { data } = useQuery(['guard', 'activity', params], () => guardAPI.activity(params), { staleTime: 60000 });
  return (
    <Panel sx={{ p: 2 }}>
      <Stack direction="row" alignItems="center" spacing={1}>
        <AutoAwesome sx={{ fontSize: 16, color: fd.primary }} />
        <Typography variant="subtitle1" sx={{ flex: 1 }}>Claude</Typography>
        <Button component={RouterLink} to="/claude" size="small" variant="text">Set up</Button>
      </Stack>
      {data?.events.length ? data.events.map((e) => (
        <Stack key={e.id} spacing={0.25} sx={{ py: 0.75, borderTop: `1px solid ${fd.borderSoft}` }}>
          <Typography variant="body2" noWrap>{e.summary}</Typography>
          <Typography variant="caption" color="text.secondary">{e.actor} · <RelTime ts={e.at} /></Typography>
        </Stack>
      )) : (
        <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
          No agent activity yet. Connect Claude Code to triage from your terminal.
        </Typography>
      )}
      {data?.total > 5 && (
        <Button component={RouterLink} to="/activity?via=mcp" size="small" variant="text" sx={{ mt: 0.5, px: 0 }}>
          {`All ${data.total} agent actions`}
        </Button>
      )}
    </Panel>
  );
}

function Rail({ data }) {
  return (
    <Stack spacing={2}>
      <Panel sx={{ p: 2 }}>
        <Typography variant="subtitle1" sx={{ mb: 1 }}>Next 24 h</Typography>
        {data.next.length ? data.next.slice(0, 8).map((s) => (
          <Stack key={s.at} direction="row" spacing={1.5} sx={{ py: 0.75, borderTop: `1px solid ${fd.borderSoft}` }}>
            <Tooltip title={dayLabel(s.at)}><Mono sx={{ fontSize: 12.5, color: fd.mutedFg, width: 70, flexShrink: 0 }}>
              {wib(s.at)}
            </Mono></Tooltip>
            <Stack spacing={0.5} sx={{ minWidth: 0 }}>
              {s.targets.map((name) => <TargetLabel key={name} target={name} />)}
            </Stack>
          </Stack>
        )) : <Typography variant="body2" color="text.secondary">Nothing scheduled</Typography>}
      </Panel>
      <ClaudeCard />
      <Panel sx={{ p: 2 }}>
        <Stack direction="row" alignItems="baseline">
          <Typography variant="subtitle1" sx={{ flex: 1 }}>Exceptions</Typography>
          <Button component={RouterLink} to="/exceptions" size="small" variant="text">Manage</Button>
        </Stack>
        <Typography variant="body2" sx={{ mt: 0.5 }}>{`${plural(data.exceptions.active, 'active exception')}`}</Typography>
        {data.exceptions.expiring > 0 && (
          <Typography variant="body2" sx={{ color: fd.warnInk, mt: 0.5 }}>
            {`${data.exceptions.expiring} ending within 14 days`}
          </Typography>
        )}
      </Panel>
    </Stack>
  );
}

export default function Overview() {
  const { data, isLoading, error, refetch } = useOverview();
  return (
    <>
      <PageHeader title="Overview"
        subtitle={data ? <>Checks on production data · updated <RelTime ts={data.generated_at} /></> : 'Checks on production data'} />
      {error && <ErrorState error={error} onRetry={refetch} what="the overview" />}
      {isLoading && (
        <>
          <Skeleton variant="rounded" height={72} sx={{ mb: 2 }} />
          <Panel><RowsSkeleton rows={8} /></Panel>
        </>
      )}
      {data && (
        <>
          <Banner data={data} />
          <SinceLastVisit />
          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr 1fr', lg: 'repeat(4, 1fr)' }, gap: 1.5, mb: 2.5 }}>
            <Kpi label="Failing" value={data.kpis.attention_fail} accent={fd.danger} to="/findings?severity=FAIL"
              icon={STATUS.FAIL[1]} sub={data.kpis.oldest_days ? `oldest open ${data.kpis.oldest_days} d` : 'need attention'} />
            <Kpi label="Warnings" value={data.kpis.attention_warn} accent={fd.warnInk} to="/findings?severity=WARN"
              icon={STATUS.WARN[1]} sub="need attention" />
            <Kpi label="New in 24 h" value={data.kpis.new_24h} accent={fd.fg} to="/findings?view=open&sort=newest"
              sub={`${data.kpis.regressed.toLocaleString()} regressed`} />
            <Kpi label="Acknowledged" value={data.kpis.acknowledged} accent={fd.primary} to="/findings?view=acknowledged"
              icon={STATES.acknowledged[1]} sub="known, being worked on" />
          </Box>
          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', lg: '1fr 300px' }, gap: 2, alignItems: 'start' }}>
            <Targets targets={data.targets} />
            <Rail data={data} />
          </Box>
        </>
      )}
    </>
  );
}

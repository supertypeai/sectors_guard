import {
  AutoAwesome, Cable, ChatBubbleOutline, CheckCircleOutline, DeleteOutline, Download, EditOutlined, EventRepeat, KeyboardArrowDown, Label, PlayArrow,
  Replay, ReportGmailerrorred, ShieldOutlined, SnoozeOutlined, Tune, Undo, Visibility,
} from '@mui/icons-material';
import {
  Avatar, Box, Button, Collapse, Link, Menu, MenuItem, Stack, Table, TableBody, TableCell, TableRow, Typography,
} from '@mui/material';
import { Fragment, useState } from 'react';
import { useQuery } from 'react-query';
import { Link as RouterLink } from 'react-router-dom';
import { toast } from 'sonner';
import { dayKey, dayLabel, errorText, findingPath, wib } from '../../guard/format';
import { useManifest, useSearchText } from '../../guard/queries';
import useUrlParams from '../../guard/useUrlParams';
import {
  chipSx, EmptyState, ErrorState, FilterMenu, KV, Mono, NoMatches, PageHeader, Pager, Panel, RelTime, RowsSkeleton,
  SearchField, TargetLabel, ViaBadge,
} from '../../guard/ui';
import { guardAPI } from '../../services/api';
import { fd } from '../../theme';

const DEFAULTS = { q: '', actor: [], action: [], target: [], via: [], since: '', limit: 50, offset: 0, open: '' };
const SOURCES = [{ value: 'mcp', label: 'Claude (MCP)' }, { value: 'ui', label: 'People in the app' }];

export const ACTIONS = {
  ack: ['Acknowledged', Visibility], snooze: ['Snoozed', SnoozeOutlined], resolve: ['Resolved', CheckCircleOutline],
  reopen: ['Reopened', Replay], label: ['Labelled', Label], review: ['Reviewed', AutoAwesome], setting: ['Changed a setting', Tune],
  run: ['Ran checks', PlayArrow], exception_add: ['Added an exception', ShieldOutlined],
  exception_delete: ['Deleted an exception', DeleteOutline], undo: ['Undid', Undo],
  comment: ['Commented', ChatBubbleOutline], report: ['Reported an issue', ReportGmailerrorred],
  integration: ['Changed an integration', Cable], correction: ['Edited a correction', EditOutlined],
};

const PRESETS = [['', 'All time'], ['today', 'Today'], ['7', 'Last 7 days'], ['30', 'Last 30 days']];

const sinceOf = (preset) => {
  if (!preset) return undefined;
  const days = preset === 'today' ? 0 : Number(preset);
  return `${dayKey(Date.now() - days * 86400000)}T00:00:00+07:00`;
};

const json = (v) => (v === undefined ? 'default' : JSON.stringify(v));

function Detail({ e }) {
  const d = e.detail || {};
  const fps = e.fingerprints || [];
  return (
    <Box sx={{ px: 7, py: 1.5, bgcolor: fd.bg }}>
      <KV rows={[
        e.action === 'setting' && ['Setting', <Mono key="s">{`${d.name}: ${json(d.old)} → ${json(d.new)}`}</Mono>],
        e.action === 'comment' && ['Comment', <Typography key="t" variant="body2" sx={{ whiteSpace: 'pre-wrap' }}>{d.text}</Typography>],
        e.action === 'report' && d.details && ['Details', <Typography key="t" variant="body2" sx={{ whiteSpace: 'pre-wrap' }}>{d.details}</Typography>],
        e.action === 'undo' && ['Undoes', `${ACTIONS[d.action]?.[0] || d.action} · event #${d.undoes}`],
        d.via && ['Source', d.via === 'mcp' ? 'Claude over MCP' : 'The app'],
        e.action === 'run' && d.checks && ['Checks', Object.entries(d.checks).map(([c, s]) => `${c} ${s}`).join(' · ')],
        e.action === 'exception_delete' && d.row && ['Deleted', <Mono key="r">{`${JSON.stringify(d.row.match)} until ${d.row.expires}`}</Mono>],
        e.check_name && ['Check', <Mono key="c">{`${e.target} / ${e.check_name}`}</Mono>],
        fps.length > 0 && [`${fps.length} finding${fps.length > 1 ? 's' : ''}`, (
          <Stack key="f" direction="row" flexWrap="wrap" gap={1}>
            {fps.slice(0, 30).map((fp) => (
              <Link key={fp} component={RouterLink} to={findingPath(fp, e.check_name)} sx={{ fontFamily: fd.mono, fontSize: 12.5 }}>
                {fp.slice(0, 10)}
              </Link>
            ))}
            {fps.length > 30 && <Typography variant="caption" color="text.secondary">{`+${fps.length - 30} more`}</Typography>}
          </Stack>
        )],
        ['When', new Date(e.at).toLocaleString('en-GB', { timeZone: 'Asia/Jakarta' })],
      ]} />
    </Box>
  );
}

const csvCell = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;

export default function Activity() {
  const [p, set] = useUrlParams(DEFAULTS);
  const [text, setText] = useSearchText(p.q, (q) => set({ q }));
  const [dateAnchor, setDateAnchor] = useState(null);
  const manifest = useManifest();
  const filters = { q: p.q || undefined, actor: p.actor.join(',') || undefined, action: p.action.join(',') || undefined,
    target: p.target.join(',') || undefined, via: p.via[0], since: sinceOf(p.since) };
  const params = { ...filters, limit: p.limit, offset: p.offset };
  const { data, isLoading, error, refetch } = useQuery(['guard', 'activity', params], () => guardAPI.activity(params),
    { keepPreviousData: true });
  const filtered = p.q || p.actor.length || p.action.length || p.target.length || p.via.length || p.since;
  const clear = () => set({ q: '', actor: [], action: [], target: [], via: [], since: '' });

  const exportCsv = async () => {
    try {
      const events = [];
      for (let total = Infinity; events.length < total;) {
        const page = await guardAPI.activity({ ...filters, limit: 1000, offset: events.length });
        events.push(...page.events);
        total = page.events.length ? page.total : events.length;
      }
      const rows = [['at', 'actor', 'action', 'target', 'check', 'summary', 'fingerprints'],
        ...events.map((e) => [e.at, e.actor, e.action, e.target, e.check_name, e.summary, (e.fingerprints || []).join(' ')])];
      const url = URL.createObjectURL(new Blob([rows.map((r) => r.map(csvCell).join(',')).join('\n')], { type: 'text/csv' }));
      const a = Object.assign(document.createElement('a'), { href: url, download: `guard-activity-${dayKey(Date.now())}.csv` });
      a.click();
      URL.revokeObjectURL(url);
    } catch (e) { toast.error(errorText(e)); }
  };

  let lastDay = null;
  return (
    <>
      <PageHeader title="Activity" subtitle="Everything people and Claude changed, newest first"
        actions={<Button variant="outlined" size="small" startIcon={<Download />} onClick={exportCsv}
          disabled={!data?.total}>Export CSV</Button>} />
      <Stack direction="row" spacing={1} sx={{ mb: 1.5 }} flexWrap="wrap" useFlexGap>
        <SearchField value={text} onChange={setText} placeholder="Search summaries" hint="" />
        <FilterMenu label="Person" value={p.actor} onChange={(v) => set({ actor: v })}
          options={(data?.actors || []).map((a) => ({ value: a }))} />
        <FilterMenu label="Action" value={p.action} onChange={(v) => set({ action: v })}
          options={Object.entries(ACTIONS).map(([value, [label]]) => ({ value, label }))} />
        <FilterMenu label="Source" single value={p.via} onChange={(v) => set({ via: v })} options={SOURCES} />
        <FilterMenu label="Target" value={p.target} onChange={(v) => set({ target: v })}
          options={(manifest.data?.targets || []).map((t) => ({ value: t.name, mono: true }))} />
        <Box component="button" onClick={(e) => setDateAnchor(e.currentTarget)}
          sx={{ ...chipSx(!!p.since), cursor: 'pointer', display: 'inline-flex', alignItems: 'center', fontFamily: 'inherit' }}>
          <EventRepeat sx={{ fontSize: 14 }} />{PRESETS.find(([k]) => k === p.since)?.[1]}<KeyboardArrowDown sx={{ fontSize: 14 }} />
        </Box>
        <Menu anchorEl={dateAnchor} open={!!dateAnchor} onClose={() => setDateAnchor(null)}>
          {PRESETS.map(([k, label]) => (
            <MenuItem key={k} selected={p.since === k} onClick={() => { set({ since: k }); setDateAnchor(null); }}>{label}</MenuItem>
          ))}
        </Menu>
      </Stack>
      {error && <ErrorState error={error} onRetry={refetch} what="activity" />}
      <Panel>
        {isLoading ? <RowsSkeleton /> : data && !data.events.length ? (
          filtered ? <NoMatches onClear={clear} what="events" />
            : <EmptyState tone="muted" title="No activity yet" body="Changes people make in Guard are listed here." />
        ) : data && (
          <Table size="small">
            <TableBody>
              {data.events.map((e) => {
                const day = dayKey(e.at);
                const header = day !== lastDay;
                lastDay = day;
                const open = p.open === String(e.id);
                const [verb, Icon] = ACTIONS[e.action] || [e.action, Tune];
                return (
                  <Fragment key={e.id}>
                    {header && (
                      <TableRow>
                        <TableCell colSpan={3} sx={{ bgcolor: fd.sidebar, py: 0.75 }}>
                          <Typography variant="overline" color="text.secondary">
                            {day === dayKey(Date.now()) ? `Today · ${dayLabel(e.at)}` : dayLabel(e.at)}
                          </Typography>
                        </TableCell>
                      </TableRow>
                    )}
                    <TableRow hover sx={{ cursor: 'pointer', '& > td': open ? { borderBottom: 'none' } : undefined }}
                      onClick={() => set({ open: open ? '' : e.id }, { replace: true })}>
                      <TableCell sx={{ width: 120, whiteSpace: 'nowrap' }}>
                        <Mono sx={{ fontSize: 12.5 }}>{wib(e.at)}</Mono>
                        <Box><RelTime ts={e.at} sx={{ fontSize: 11.5, color: fd.subtle }} /></Box>
                      </TableCell>
                      <TableCell sx={{ width: 190 }}>
                        <Stack direction="row" spacing={1} alignItems="center">
                          <Avatar sx={{ width: 24, height: 24, fontSize: 11, bgcolor: fd.accent, color: fd.primary, fontWeight: 700 }}>
                            {e.actor.slice(0, 1).toUpperCase()}
                          </Avatar>
                          <Typography variant="body2" noWrap sx={{ fontWeight: 500 }}>{e.actor}</Typography>
                          <ViaBadge event={e} />
                        </Stack>
                      </TableCell>
                      <TableCell sx={{ maxWidth: 0, width: '100%' }}>
                        <Stack direction="row" spacing={1} alignItems="center">
                          <Icon sx={{ fontSize: 16, color: fd.mutedFg }} />
                          <Typography variant="body2" sx={{ fontWeight: 500, whiteSpace: 'nowrap' }}>{verb}</Typography>
                          {e.target && <TargetLabel target={e.target} check={e.check_name} sx={{ flexShrink: 0 }} />}
                          <Typography variant="body2" color="text.secondary" noWrap sx={{ minWidth: 0 }}>{e.summary}</Typography>
                        </Stack>
                      </TableCell>
                    </TableRow>
                    <TableRow>
                      <TableCell colSpan={3} sx={{ p: 0, borderBottom: open ? undefined : 'none' }}>
                        <Collapse in={open} unmountOnExit><Detail e={e} /></Collapse>
                      </TableCell>
                    </TableRow>
                  </Fragment>
                );
              })}
            </TableBody>
          </Table>
        )}
      </Panel>
      {data && <Pager total={data.total} limit={p.limit} offset={p.offset} onChange={set} noun="events" />}
    </>
  );
}

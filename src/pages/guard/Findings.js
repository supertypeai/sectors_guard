import {
  BookmarkBorder, CheckCircleOutline, Close, DeleteOutline, ExpandLess, ExpandMore, FlagOutlined, KeyboardArrowDown,
  OpenInFull, ReportGmailerrorred, RuleOutlined, SnoozeOutlined, Sort, Visibility,
} from '@mui/icons-material';
import {
  Box, Button, ButtonBase, Checkbox, Divider, IconButton, ListItemText, Menu, MenuItem, Skeleton, Stack, Tab, Tabs,
  TextField, ToggleButton, ToggleButtonGroup, Tooltip, Typography,
} from '@mui/material';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useQuery } from 'react-query';
import { useLocation, useNavigate } from 'react-router-dom';
import ExceptionDrawer from '../../guard/ExceptionDrawer';
import { keyLabel, plural, REPORTED, REPORTED_PATH } from '../../guard/format';
import { useOverview, useSearchText } from '../../guard/queries';
import { FixInChip } from '../../guard/lineage';
import SnoozeDialog from '../../guard/SnoozeDialog';
import { useGuardStore } from '../../guard/store';
import { useBulk } from '../../guard/useAct';
import useKeys from '../../guard/useKeys';
import useUrlParams from '../../guard/useUrlParams';
import {
  chipSx, CountBadge, EmptyState, ErrorState, FilterMenu, Kbd, Mono, NoMatches, PageHeader, Panel, Pill, RelTime,
  RowsSkeleton, SearchField, StateChip, STATES, StatusBadge, TargetLabel,
} from '../../guard/ui';
import { guardAPI } from '../../services/api';
import { fd } from '../../theme';
import FindingDrawer, { LABELS } from './FindingDrawer';
import Reported from './Reported';

const DEFAULTS = { view: 'attention', severity: [], target: [], check: '', q: '', sort: 'newest', by: 'check', fp: '' };
const VIEWS = [['attention', 'Needs attention'], ['open', 'All open'], ['acknowledged', 'Acknowledged'],
  ['snoozed', 'Snoozed'], ['resolved', 'Resolved · 7 d']];
const SORTS = { newest: 'Newest first', oldest: 'Oldest first', recent: 'Recently seen' };
const SEVERITIES = ['FAIL', 'WARN', 'INFO'];
const SAVED = 'guard_saved_views';
const FIRST = 5;
const OPEN_GROUPS = 8;
const MORE = 20;

const readSaved = () => {
  try { return JSON.parse(localStorage.getItem(SAVED)) || []; } catch (_) { return []; }
};
const writeSaved = (v) => {
  try { localStorage.setItem(SAVED, JSON.stringify(v)); } catch (_) { /* storage unavailable */ }
};
const groupKey = (g) => `${g.target}/${g.check_name || ''}`;

function SavedViews() {
  const { search } = useLocation();
  const navigate = useNavigate();
  const [anchor, setAnchor] = useState(null);
  const [views, setViews] = useState(readSaved);
  const [name, setName] = useState('');
  const current = new URLSearchParams(search);
  current.delete('fp');
  const query = current.toString();
  const update = (v) => { setViews(v); writeSaved(v); };
  return (
    <>
      <Button variant="outlined" size="small" startIcon={<BookmarkBorder />} endIcon={<KeyboardArrowDown />}
        onClick={(e) => setAnchor(e.currentTarget)}>Saved views</Button>
      <Menu anchorEl={anchor} open={!!anchor} onClose={() => setAnchor(null)} PaperProps={{ sx: { width: 300 } }}>
        {views.length === 0 && <Typography variant="body2" color="text.secondary" sx={{ px: 2, py: 1 }}>No saved views yet</Typography>}
        {views.map((v) => (
          <MenuItem key={v.name} selected={v.query === query} onClick={() => { navigate(`/findings?${v.query}`); setAnchor(null); }}>
            <ListItemText primary={v.name} primaryTypographyProps={{ variant: 'body2', noWrap: true }} />
            <IconButton size="small" onClick={(e) => { e.stopPropagation(); update(views.filter((x) => x.name !== v.name)); }}>
              <DeleteOutline sx={{ fontSize: 16 }} />
            </IconButton>
          </MenuItem>
        ))}
        <Divider />
        <Box component="form" sx={{ px: 1.5, py: 1, display: 'flex', gap: 1 }} onKeyDown={(e) => e.stopPropagation()}
          onSubmit={(e) => {
            e.preventDefault();
            if (!name.trim()) return;
            update([...views.filter((v) => v.name !== name.trim()), { name: name.trim(), query }]);
            setName('');
          }}>
          <TextField size="small" placeholder="Name this view" value={name} onChange={(e) => setName(e.target.value)} fullWidth />
          <Button type="submit" size="small" variant="contained" disabled={!name.trim()}>Save</Button>
        </Box>
      </Menu>
    </>
  );
}

function Row({ f, selected, focused, onSelect, onFocus, onOpen, onAck, onSnooze }) {
  const note = f.review && (LABELS[f.review.label] || [f.review.label, 'muted']);
  return (
    <Stack id={`row-${f.fingerprint}`} direction="row" alignItems="center" spacing={1.5} onClick={() => { onFocus(); onOpen(); }}
      sx={{ height: 44, px: 1.5, borderTop: `1px solid ${fd.borderSoft}`, cursor: 'pointer', position: 'relative',
        bgcolor: selected ? fd.accent : focused ? fd.bg : undefined,
        boxShadow: focused ? `inset 2px 0 0 ${fd.primary}` : undefined,
        '&:hover': { bgcolor: selected ? fd.accent : fd.bg },
        '&:hover .row-actions, &:focus-within .row-actions': { opacity: 1 } }}>
      <Checkbox size="small" checked={selected} onClick={(e) => e.stopPropagation()} onChange={onSelect} sx={{ p: 0.5 }} />
      <Mono sx={{ width: 190, flexShrink: 0, fontSize: 12.5, fontWeight: 500, overflow: 'hidden', textOverflow: 'ellipsis',
        whiteSpace: 'nowrap' }}>
        {keyLabel(f)}
      </Mono>
      <Tooltip title={f.message} enterDelay={600}>
        <Typography variant="body2" noWrap sx={{ flex: 1, minWidth: 0 }}>{f.message}</Typography>
      </Tooltip>
      {note && <Tooltip title={`Claude: ${note[0]}`}><span><Pill name={note[1]} icon={note[2]} sx={{ height: 20, fontSize: 11 }}>{note[0]}</Pill></span></Tooltip>}
      <Box sx={{ width: 120, flexShrink: 0, display: 'flex', justifyContent: 'flex-end' }}><StateChip finding={f} /></Box>
      <RelTime ts={f.first_seen} sx={{ width: 76, textAlign: 'right', fontSize: 12.5, color: fd.mutedFg }} />
      <Stack className="row-actions" direction="row" onClick={(e) => e.stopPropagation()}
        sx={{ opacity: 0, position: 'absolute', right: 8, bgcolor: fd.card, borderRadius: '8px', boxShadow: fd.shadow,
          border: `1px solid ${fd.borderSoft}` }}>
        {f.state !== 'acknowledged' && f.state !== 'resolved' && (
          <Tooltip title="Acknowledge (A)"><IconButton size="small" onClick={onAck}><Visibility sx={{ fontSize: 16 }} /></IconButton></Tooltip>
        )}
        {f.state !== 'resolved' && (
          <Tooltip title="Snooze (S)"><IconButton size="small" onClick={onSnooze}><SnoozeOutlined sx={{ fontSize: 16 }} /></IconButton></Tooltip>
        )}
        <Tooltip title="Open (Enter)"><IconButton size="small" onClick={onOpen}><OpenInFull sx={{ fontSize: 15 }} /></IconButton></Tooltip>
      </Stack>
    </Stack>
  );
}

function Group({ g, base, by, sort, collapsed, onToggle, onRows, onOpenList, ctx }) {
  const [limit, setLimit] = useState(FIRST);
  const params = { ...base, target: g.target, check: by === 'check' ? g.check_name : base.check, sort, limit };
  const { data, isLoading, error, refetch } = useQuery(['guard', 'findings', params], () => guardAPI.findings(params),
    { enabled: !collapsed, keepPreviousData: true });
  const rows = useMemo(() => (collapsed ? [] : data?.findings || []), [collapsed, data]);
  useEffect(() => onRows(groupKey(g), rows), [rows]); // eslint-disable-line react-hooks/exhaustive-deps
  const picked = rows.filter((f) => ctx.selected[f.fingerprint]);
  return (
    <Panel sx={{ mb: 1.5 }}>
      <Stack direction="row" alignItems="center" spacing={1.25} sx={{ px: 1.5, height: 46, bgcolor: fd.sidebar }}>
        <Checkbox size="small" sx={{ p: 0.5 }} disabled={!rows.length} checked={rows.length > 0 && picked.length === rows.length}
          indeterminate={picked.length > 0 && picked.length < rows.length}
          onChange={() => ctx.selectMany(rows, picked.length < rows.length)} />
        <Box sx={{ width: 64, flexShrink: 0 }}><StatusBadge status={g.severity} /></Box>
        <ButtonBase onClick={onToggle} aria-expanded={!collapsed}
          sx={{ flex: 1, justifyContent: 'flex-start', gap: 1.25, minWidth: 0, height: '100%', borderRadius: '6px' }}>
          <TargetLabel target={g.target} check={g.check_name} strong sx={{ '& > span:last-of-type': { fontSize: 13 } }} />
          <Typography variant="body2" sx={{ color: fd.mutedFg, whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' }}>
            {plural(g.count, 'finding')}
          </Typography>
          {g.new_24h > 0 && <Pill name="muted" dot={false}>{`${g.new_24h.toLocaleString()} new today`}</Pill>}
          {g.regressed > 0 && <Pill name="danger" icon={STATES.regressed[1]}>{`${g.regressed.toLocaleString()} regressed`}</Pill>}
        </ButtonBase>
        <FixInChip source={g.source} />
        {by === 'check' && (
          <Button size="small" variant="text" onClick={onOpenList} sx={{ color: fd.mutedFg }}>Open as list</Button>
        )}
        <IconButton size="small" onClick={onToggle}>{collapsed ? <ExpandMore /> : <ExpandLess />}</IconButton>
      </Stack>
      {!collapsed && (
        <>
          {error && <Box sx={{ p: 1.5 }}><ErrorState error={error} onRetry={refetch} what="findings" /></Box>}
          {isLoading && <RowsSkeleton rows={Math.min(g.count, FIRST)} />}
          {rows.map((f) => (
            <Row key={f.fingerprint} f={f} selected={!!ctx.selected[f.fingerprint]} focused={ctx.focus === f.fingerprint}
              onSelect={() => ctx.selectMany([f], !ctx.selected[f.fingerprint])} onFocus={() => ctx.setFocus(f.fingerprint)}
              onOpen={() => ctx.open(f.fingerprint)} onAck={() => ctx.bulk('ack', [f.fingerprint])}
              onSnooze={() => ctx.snooze([f.fingerprint])} />
          ))}
          {data && data.total > rows.length && (
            <ButtonBase onClick={() => setLimit(limit + MORE)} sx={{ width: '100%', height: 36, borderTop: `1px solid ${fd.borderSoft}`,
              fontSize: 12.5, color: fd.primary, fontWeight: 600 }}>
              {`Show ${Math.min(MORE, data.total - rows.length)} more of ${(data.total - rows.length).toLocaleString()}`}
            </ButtonBase>
          )}
        </>
      )}
    </Panel>
  );
}

function BulkBar({ selected, onClear, bulk, onSnooze, onExpected }) {
  const list = Object.values(selected);
  const fps = list.map((f) => f.fingerprint);
  const pairs = new Set(list.map((f) => `${f.target}/${f.check_name}`));
  const done = (p) => p.then((r) => r && onClear());
  const btn = { color: '#fff', borderColor: 'rgba(255,255,255,0.3)', '&:hover': { borderColor: '#fff', bgcolor: 'rgba(255,255,255,0.08)' } };
  return (
    <Stack direction="row" alignItems="center" spacing={1} sx={{ position: 'fixed', bottom: 24, left: '50%',
      transform: 'translateX(calc(-50% + 120px))', zIndex: 1100, bgcolor: fd.fg, color: '#fff', borderRadius: '12px',
      px: 2, py: 1.25, boxShadow: fd.shadow }}>
      <Typography variant="body2" sx={{ fontWeight: 600, pr: 1 }}>{`${list.length} selected`}</Typography>
      <Button size="small" variant="outlined" sx={btn} startIcon={<Visibility />} onClick={() => done(bulk('ack', fps))}>Acknowledge</Button>
      <Button size="small" variant="outlined" sx={btn} startIcon={<SnoozeOutlined />} onClick={() => onSnooze(fps)}>Snooze…</Button>
      <Button size="small" variant="outlined" sx={btn} startIcon={<CheckCircleOutline />} onClick={() => done(bulk('resolve', fps))}>Resolve</Button>
      <Tooltip title={pairs.size > 1 ? 'Select findings from one check to mark them expected' : ''}>
        <span>
          <Button size="small" variant="outlined" sx={btn} disabled={pairs.size > 1} onClick={() => onExpected(list)}>Mark expected…</Button>
        </span>
      </Tooltip>
      <IconButton size="small" onClick={onClear} sx={{ color: '#fff' }}><Close fontSize="small" /></IconButton>
    </Stack>
  );
}

const EMPTY = {
  attention: [null, 'Nothing needs attention', 'Every open finding is acknowledged or snoozed.'],
  open: ['resolved', 'No open findings', 'The checks found nothing that is still open.'],
  acknowledged: ['acknowledged', 'Nothing acknowledged', 'Acknowledge a finding to show the team someone is on it.'],
  snoozed: ['snoozed', 'Nothing snoozed', 'Snoozed findings come back here until the snooze ends.'],
  resolved: ['resolved', 'Nothing resolved in 7 days', 'Resolved findings stay here for a week.'],
};

function ViewEmpty({ view }) {
  const [state, title, body] = EMPTY[view] || EMPTY.open;
  const Icon = state && STATES[state][1];
  return <EmptyState tone={view === 'attention' ? 'success' : 'muted'} icon={Icon && <Icon fontSize="small" />} title={title} body={body} />;
}

const commonKey = (list) => {
  const [first, ...rest] = list;
  return Object.fromEntries(Object.entries(first?.key || {})
    .filter(([k, v]) => rest.every((f) => JSON.stringify(f.key?.[k]) === JSON.stringify(v))));
};

function CheckFindings() {
  const [p, set] = useUrlParams(DEFAULTS);
  const [text, setText] = useSearchText(p.q, (q) => set({ q }));
  const search = useRef(null);
  const bulk = useBulk();
  const [selected, setSelected] = useState({});
  const [focus, setFocus] = useState(null);
  const [collapsed, setCollapsed] = useState({});
  const [snoozing, setSnoozing] = useState(null);
  const [expected, setExpected] = useState(null);
  const [sortAnchor, setSortAnchor] = useState(null);
  const rowsRef = useRef({});

  const base = { source: 'checks', view: p.view, severity: p.severity.join(',') || undefined, target: p.target.join(',') || undefined,
    check: p.check || undefined, q: p.q || undefined };
  const groups = useQuery(['guard', 'groups', base, p.by], () => guardAPI.groups({ ...base, by: p.by }),
    { keepPreviousData: true, refetchInterval: 300000 });
  const data = groups.data;
  const filterKey = JSON.stringify([base, p.by]);
  useEffect(() => { setSelected({}); setFocus(null); }, [filterKey]);

  const visible = () => (data?.groups || []).flatMap((g) => rowsRef.current[groupKey(g)] || []);
  const ctx = {
    selected, focus, setFocus,
    open: (fp) => set({ fp }),
    bulk,
    snooze: (fps) => setSnoozing(fps),
    selectMany: (rows, on) => setSelected((s) => {
      const next = { ...s };
      rows.forEach((f) => { if (on) next[f.fingerprint] = f; else delete next[f.fingerprint]; });
      return next;
    }),
  };
  const move = (step) => {
    const rows = visible();
    if (!rows.length) return false;
    const i = rows.findIndex((f) => f.fingerprint === focus);
    const next = rows[Math.max(0, Math.min(rows.length - 1, i < 0 ? 0 : i + step))];
    setFocus(next.fingerprint);
    if (p.fp) set({ fp: next.fingerprint }, { replace: true });
    document.getElementById(`row-${next.fingerprint}`)?.scrollIntoView({ block: 'nearest' });
  };
  const targets = () => {
    if (p.fp) return [p.fp];
    const picked = Object.keys(selected);
    return picked.length ? picked : focus ? [focus] : [];
  };
  const clearSelection = () => setSelected({});
  useKeys({
    '/': () => { search.current?.focus(); },
    j: () => move(1),
    k: () => move(-1),
    x: () => {
      const f = !p.fp && visible().find((r) => r.fingerprint === focus);
      if (!f) return false;
      ctx.selectMany([f], !selected[f.fingerprint]);
      return true;
    },
    enter: () => (focus && !p.fp ? set({ fp: focus }) : false),
    a: () => {
      const fps = targets();
      if (!fps.length) return false;
      bulk('ack', fps).then((r) => r && !p.fp && clearSelection());
      return true;
    },
    s: () => {
      const fps = targets();
      if (!fps.length) return false;
      setSnoozing(fps);
      return true;
    },
    escape: () => (p.fp ? set({ fp: '' }) : selCount ? clearSelection() : false),
  });

  const facets = data?.facets || { target: {}, check_name: {}, severity: {} };
  const filtered = p.severity.length || p.target.length || p.check || p.q;
  const clear = () => set({ severity: [], target: [], check: '', q: '' });
  const allKeys = (data?.groups || []).map(groupKey);
  const isCollapsed = (k, i) => collapsed[k] ?? i >= OPEN_GROUPS;
  const anyOpen = allKeys.some((k, i) => !isCollapsed(k, i));
  const selCount = Object.keys(selected).length;

  return (
    <>
      <Tabs value={p.view} onChange={(_, v) => set({ view: v })} sx={{ mb: 1.5, borderBottom: `1px solid ${fd.borderSoft}` }}>
        {VIEWS.map(([v, label]) => (
          <Tab key={v} value={v} label={(
            <Stack direction="row" spacing={0.75} alignItems="center">
              <span>{label}</span>
              {data?.views && <Mono sx={{ fontSize: 11.5, color: fd.subtle }}>{data.views[v].toLocaleString()}</Mono>}
            </Stack>
          )} />
        ))}
      </Tabs>
      <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 1.5 }} flexWrap="wrap" useFlexGap>
        <FilterMenu label="Severity" value={p.severity} onChange={(v) => set({ severity: v })}
          options={SEVERITIES.map((s) => ({ value: s, count: facets.severity[s] || 0 }))} />
        <FilterMenu label="Target" value={p.target} onChange={(v) => set({ target: v })}
          options={Object.entries(facets.target).map(([value, count]) => ({ value, count, mono: true }))
            .concat(p.target.filter((t) => !(t in facets.target)).map((value) => ({ value, count: 0, mono: true })))} />
        <FilterMenu label="Check" single value={p.check ? [p.check] : []} onChange={(v) => set({ check: v[0] || '' })}
          options={Object.entries(facets.check_name).map(([value, count]) => ({ value, count, mono: true }))} />
        {filtered ? <Button size="small" variant="text" onClick={clear} sx={{ color: fd.mutedFg }}>Clear filters</Button> : null}
        <Box sx={{ flex: 1 }} />
        <SearchField ref={search} value={text} onChange={setText} placeholder="Search message, symbol or fingerprint" width={300} />
        <ToggleButtonGroup size="small" exclusive value={p.by} onChange={(_, v) => v && set({ by: v })}>
          <ToggleButton value="check" sx={{ px: 1.5, fontSize: 12.5 }}>By check</ToggleButton>
          <ToggleButton value="target" sx={{ px: 1.5, fontSize: 12.5 }}>By target</ToggleButton>
        </ToggleButtonGroup>
        <ButtonBase onClick={(e) => setSortAnchor(e.currentTarget)} sx={{ ...chipSx(false), borderStyle: 'solid' }}>
          <Sort sx={{ fontSize: 15 }} />{SORTS[p.sort] || SORTS.newest}
        </ButtonBase>
        <Menu anchorEl={sortAnchor} open={!!sortAnchor} onClose={() => setSortAnchor(null)}>
          {Object.entries(SORTS).map(([k, label]) => (
            <MenuItem key={k} selected={p.sort === k} onClick={() => { set({ sort: k }); setSortAnchor(null); }}>{label}</MenuItem>
          ))}
        </Menu>
        <SavedViews />
      </Stack>
      {groups.error && <ErrorState error={groups.error} onRetry={groups.refetch} what="findings" />}
      {groups.isLoading && [0, 1, 2].map((i) => <Skeleton key={i} variant="rounded" height={46} sx={{ mb: 1.5 }} />)}
      {data && !data.groups.length && (
        <Panel>
          {filtered ? <NoMatches onClear={clear} what="findings" />
            : <ViewEmpty view={p.view} />}
        </Panel>
      )}
      {data?.groups.map((g, i) => {
        const key = groupKey(g);
        return (
          <Group key={`${key}|${filterKey}|${p.sort}`} g={g} base={base} by={p.by} sort={p.sort} collapsed={isCollapsed(key, i)} ctx={ctx}
            onToggle={() => setCollapsed((c) => ({ ...c, [key]: !isCollapsed(key, i) }))}
            onRows={(k, rows) => { rowsRef.current[k] = rows; }}
            onOpenList={() => set({ target: [g.target], check: g.check_name })} />
        );
      })}
      {data && data.groups.length > 0 && (
        <Stack direction="row" alignItems="center" sx={{ mt: 1, mb: selCount ? 10 : 0 }}>
          <Typography variant="body2" color="text.secondary" sx={{ flex: 1 }}>
            {`${plural(data.total, 'finding')} in ${plural(data.groups.length, 'group')}`}
          </Typography>
          <Typography variant="caption" sx={{ color: fd.subtle, mr: 2, display: { xs: 'none', md: 'block' } }}>
            <Kbd>J</Kbd> <Kbd>K</Kbd> move · <Kbd>X</Kbd> select · <Kbd>A</Kbd> acknowledge · <Kbd>S</Kbd> snooze
          </Typography>
          <Button size="small" variant="text" onClick={() => setCollapsed(Object.fromEntries(allKeys.map((k) => [k, anyOpen])))}>
            {anyOpen ? 'Collapse all' : 'Expand all'}
          </Button>
        </Stack>
      )}
      {selCount > 0 && (
        <BulkBar selected={selected} onClear={clearSelection} bulk={bulk} onSnooze={setSnoozing}
          onExpected={(list) => setExpected({ target: list[0].target, check: list[0].check_name, match: commonKey(list) })} />
      )}
      <SnoozeDialog open={!!snoozing} count={snoozing?.length || 1} onClose={() => setSnoozing(null)}
        onConfirm={(days, note) => bulk('snooze', snoozing, { days, note }).then((r) => r && clearSelection())} />
      <FindingDrawer fp={p.fp || null} onClose={() => set({ fp: '' })} onOpen={(fp) => set({ fp })}
        onMarkExpected={(f) => setExpected({ target: f.target, check: f.check_name, match: f.key })} />
      <ExceptionDrawer open={!!expected} initial={expected} onClose={() => setExpected(null)} />
    </>
  );
}

const WRAP = { source: 'checks', target: [] };
const SOURCES = {
  checks: ['From checks', RuleOutlined, 'What the scheduled checks found, grouped by where it came from'],
  reported: ['Reported', FlagOutlined, 'Issues people and Claude reported. Take one, work it, close it.'],
};

function SourceSwitch({ value, counts, onChange }) {
  return (
    <Stack direction="row" role="tablist" aria-label="Source" spacing={0.5}
      sx={{ p: 0.5, mb: 2, bgcolor: fd.muted, borderRadius: '12px', width: 'fit-content' }}>
      {Object.entries(SOURCES).map(([k, [label, Icon]]) => {
        const on = value === k;
        const [count, t] = counts[k] || [];
        return (
          <ButtonBase key={k} role="tab" aria-selected={on} onClick={() => onChange(k)}
            sx={{ gap: 1, height: 36, px: 1.75, borderRadius: '8px', fontSize: 13.5, fontWeight: on ? 600 : 500,
              color: on ? fd.fg : fd.mutedFg, bgcolor: on ? fd.card : 'transparent',
              boxShadow: on ? '0 1px 2px rgba(35,31,26,0.08), 0 0 0 1px rgba(35,31,26,0.06)' : 'none',
              transitionProperty: 'background-color, color', transitionDuration: '150ms', '&:hover': { color: fd.fg } }}>
            <Icon sx={{ fontSize: 17, color: on ? fd.primary : 'inherit' }} />
            {label}
            <CountBadge count={count} tone={t} />
          </ButtonBase>
        );
      })}
    </Stack>
  );
}

export default function Findings() {
  const [p] = useUrlParams(WRAP);
  const navigate = useNavigate();
  const { data } = useOverview();
  const setReporting = useGuardStore((s) => s.setReporting);
  const source = SOURCES[p.source] ? p.source : 'checks';
  const counts = {
    checks: [data?.kpis.attention, data?.kpis.attention_fail ? 'danger' : 'muted'],
    reported: [data?.reported?.new, 'strong'],
  };
  return (
    <>
      <PageHeader title="Findings" subtitle={SOURCES[source][2]}
        actions={(
          <Button variant="contained" size="small" startIcon={<ReportGmailerrorred />}
            onClick={() => setReporting({ target: p.target.length === 1 ? p.target[0] : 'general' })}>Report issue</Button>
        )} />
      <SourceSwitch value={source} counts={counts}
        onChange={(s) => s !== source && navigate(s === REPORTED ? REPORTED_PATH : '/findings')} />
      {source === REPORTED ? <Reported /> : <CheckFindings />}
    </>
  );
}

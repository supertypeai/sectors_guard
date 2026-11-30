import {
  Box, Button, ButtonBase, MenuItem, Skeleton, Stack, Switch, TextField, ToggleButton, ToggleButtonGroup, Typography,
} from '@mui/material';
import { useEffect, useMemo, useState } from 'react';
import { useQuery, useQueryClient } from 'react-query';
import { Link as RouterLink } from 'react-router-dom';
import { toast } from 'sonner';
import { errorText, plural, schedule } from '../../guard/format';
import { useManifest, useOverview } from '../../guard/queries';
import RunNowButton from '../../guard/RunNowButton';
import { useGuardStore } from '../../guard/store';
import useUrlParams from '../../guard/useUrlParams';
import {
  ErrorState, GroupIcon, groupOf, GROUPS, KV, Mono, PageHeader, Panel, RelTime, STATUS, StatusBadge, TierBadge,
} from '../../guard/ui';
import { guardAPI } from '../../services/api';
import { fd, tone } from '../../theme';

const DEFAULTS = { target: '' };
const LEGACY = '__legacy';
const idOf = (target, check, name) => `${target}|${check}|${name}`;
const show = (v) => (typeof v === 'boolean' ? (v ? 'on' : 'off') : String(v));

const parse = (spec, raw) => {
  if (spec.type === 'bool' || spec.choices.length) return raw;
  return raw === '' ? '' : Number(raw);
};

function Field({ name, spec, value, dirty, error, onChange }) {
  const input = spec.type === 'bool' ? <Switch checked={!!value} onChange={(e) => onChange(e.target.checked)} />
    : spec.choices.length ? (
      <TextField select size="small" value={value} onChange={(e) => onChange(e.target.value)} sx={{ width: 160 }}>
        {spec.choices.map((c) => <MenuItem key={c} value={c}>{c}</MenuItem>)}
      </TextField>
    ) : (
      <TextField size="small" type="number" value={value} error={!!error} onChange={(e) => onChange(parse(spec, e.target.value))}
        inputProps={{ min: spec.min ?? undefined, max: spec.max ?? undefined, step: spec.type === 'int' ? 1 : 'any' }}
        sx={{ width: 160 }} />
    );
  return (
    <Stack direction="row" alignItems="center" spacing={2} sx={{ py: 1, borderTop: `1px solid ${fd.borderSoft}` }}>
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Mono sx={{ fontSize: 13 }}>{name}</Mono>
        <Typography variant="caption" sx={{ display: 'block', color: error ? fd.danger : dirty ? fd.warnInk : fd.subtle }}>
          {error || [dirty && `was ${show(spec.value)}`, `default ${show(spec.default)}`,
            spec.min != null && `${spec.min} – ${spec.max}`].filter(Boolean).join(' · ')}
        </Typography>
      </Box>
      {input}
    </Stack>
  );
}

function CheckCard({ target, check, settings, reads, draft, errors, onChange: emit, legacy }) {
  const onChange = (t, c, name, v) => emit(t, c, name, v, settings[name].value);
  const val = (name) => (idOf(target, check, name) in draft ? draft[idOf(target, check, name)] : settings[name].value);
  const isDirty = (name) => idOf(target, check, name) in draft;
  const rest = Object.keys(settings).filter((n) => n !== 'enabled' && n !== 'severity');
  const enabled = settings.enabled ? val('enabled') : true;
  return (
    <Panel sx={{ mb: 1.5, opacity: enabled ? 1 : 0.7 }}>
      <Stack direction="row" alignItems="center" spacing={1.5} sx={{ px: 2, py: 1.25 }}>
        {settings.enabled && (
          <Switch checked={!!enabled} onChange={(e) => onChange(target, check, 'enabled', e.target.checked)}
            inputProps={{ 'aria-label': `${check} enabled` }} />
        )}
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Mono sx={{ fontWeight: 600, fontSize: 13.5 }}>{legacy ? `${target} / ${check}` : check}</Mono>
          {(reads?.length > 0 || !enabled) && (
            <Typography variant="caption" sx={{ display: 'block', color: fd.subtle }}>
              {[!enabled && 'Disabled · not run', reads?.length > 0 && `Reads ${[...new Set(reads.map((r) => r.table))].join(', ')}`].filter(Boolean).join(' · ')}
            </Typography>
          )}
        </Box>
        {settings.severity && (
          <ToggleButtonGroup size="small" exclusive value={val('severity')}
            onChange={(_, v) => v && onChange(target, check, 'severity', v)}>
            {settings.severity.choices.map((s) => {
              const t = tone((STATUS[s] || STATUS.NO_DATA)[0]);
              return (
                <ToggleButton key={s} value={s} sx={{ px: 1.25, fontSize: 11.5, fontWeight: 700,
                  '&.Mui-selected, &.Mui-selected:hover': { color: t.fg, bgcolor: t.bg } }}>{s}</ToggleButton>
              );
            })}
          </ToggleButtonGroup>
        )}
      </Stack>
      {(isDirty('enabled') || isDirty('severity')) && (
        <Typography variant="caption" sx={{ px: 2, pb: 1, display: 'block', color: fd.warnInk }}>
          {[isDirty('enabled') && `enabled was ${show(settings.enabled.value)}`,
            isDirty('severity') && `severity was ${settings.severity.value}`].filter(Boolean).join(' · ')}
        </Typography>
      )}
      {rest.length > 0 && (
        <Box sx={{ px: 2 }}>
          {rest.map((name) => (
            <Field key={name} name={name} spec={settings[name]} value={val(name)} dirty={isDirty(name)}
              error={errors[idOf(target, check, name)]} onChange={(v) => onChange(target, check, name, v)} />
          ))}
        </Box>
      )}
    </Panel>
  );
}

function RecentChanges({ target }) {
  const params = { action: 'setting', target: target === LEGACY ? undefined : target, limit: 8 };
  const { data } = useQuery(['guard', 'activity', params], () => guardAPI.activity(params));
  if (!data?.events.length) return null;
  return (
    <Panel sx={{ p: 2, mt: 2 }}>
      <Stack direction="row" alignItems="baseline" sx={{ mb: 1 }}>
        <Typography variant="subtitle1" sx={{ flex: 1 }}>Recent changes</Typography>
        <Button component={RouterLink} size="small" variant="text"
          to={`/activity?action=setting${params.target ? `&target=${target}` : ''}`}>All changes</Button>
      </Stack>
      {data.events.map((e) => (
        <Stack key={e.id} direction="row" spacing={1.5} sx={{ py: 0.75, borderTop: `1px solid ${fd.borderSoft}` }}>
          <RelTime ts={e.at} sx={{ width: 80, flexShrink: 0, fontSize: 12.5, color: fd.mutedFg }} />
          <Typography variant="body2" sx={{ width: 110, flexShrink: 0, fontWeight: 500 }} noWrap>{e.actor}</Typography>
          <Mono sx={{ fontSize: 12.5, overflowWrap: 'anywhere' }}>{`${e.check_name}.${e.summary}`}</Mono>
        </Stack>
      ))}
    </Panel>
  );
}

export default function Checks() {
  const [p, set] = useUrlParams(DEFAULTS);
  const manifest = useManifest();
  const overview = useOverview();
  const qc = useQueryClient();
  const askActor = useGuardStore((s) => s.askActor);
  const [draft, setDraft] = useState({});
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const setLeaveGuard = useGuardStore((s) => s.setLeaveGuard);

  const targets = useMemo(() => manifest.data?.targets || [], [manifest.data]);
  const current = p.target || targets[0]?.name || '';
  const t = targets.find((x) => x.name === current);
  const groups = useMemo(() => [...Object.entries(GROUPS), ['other', ['Other']]]
    .map(([g, [label]]) => [g, label, targets.filter((x) => groupOf(x.name) === g)])
    .filter(([, , list]) => list.length), [targets]);
  const lastRun = useMemo(() => Object.fromEntries((overview.data?.targets || []).map((x) => [x.name, x.last_run])),
    [overview.data]);
  const dirty = Object.keys(draft).length;

  useEffect(() => {
    if (!dirty) return undefined;
    const warn = (e) => { e.preventDefault(); e.returnValue = ''; };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);
  useEffect(() => {
    setLeaveGuard(dirty ? 'checks' : null);
    return () => setLeaveGuard(null);
  }, [dirty, setLeaveGuard]);

  const change = (target, check, name, value, original) => {
    const id = idOf(target, check, name);
    setDraft((d) => {
      const next = { ...d };
      if (value === original) delete next[id]; else next[id] = value;
      return next;
    });
    setErrors((e) => { const n = { ...e }; delete n[id]; return n; });
  };

  const save = async () => {
    let actor;
    try { actor = await askActor(); } catch (_) { return; }
    setSaving(true);
    const failed = {};
    const saved = [];
    for (const [id, value] of Object.entries(draft)) {
      const [target, check, name] = id.split('|');
      try {
        await guardAPI.saveSetting({ actor, target, check, name, value });
        saved.push([id, value]);
      } catch (e) {
        failed[id] = errorText(e);
      }
    }
    setSaving(false);
    setDraft((d) => {
      const next = { ...d };
      saved.forEach(([id, value]) => { if (next[id] === value) delete next[id]; });
      return next;
    });
    setErrors(failed);
    ['manifest', 'activity'].forEach((k) => qc.invalidateQueries(['guard', k]));
    if (saved.length) toast.success(`Saved ${plural(saved.length, 'change')}`);
    if (Object.keys(failed).length) toast.error(`${plural(Object.keys(failed).length, 'change')} not saved`);
  };

  const go = (name) => set({ target: name });
  const discard = () => { setDraft({}); setErrors({}); };

  const navItem = (name, label, extra) => (
    <ButtonBase key={name} onClick={() => go(name)} sx={{ width: '100%', justifyContent: 'flex-start', gap: 1, px: 1.25,
      py: 1, borderRadius: '8px', textAlign: 'left', bgcolor: current === name ? fd.card : undefined,
      boxShadow: current === name ? `0 0 0 1px ${fd.borderSoft}` : undefined, '&:hover': { bgcolor: fd.card } }}>
      <Box sx={{ flex: 1, minWidth: 0 }}>{label}</Box>{extra}
    </ButtonBase>
  );

  return (
    <>
      <PageHeader title="Checks" subtitle="What runs, when, and the thresholds it uses" />
      {manifest.error && <ErrorState error={manifest.error} onRetry={manifest.refetch} what="checks" />}
      {manifest.isLoading && <Skeleton variant="rounded" height={400} />}
      {manifest.data && (
        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '260px 1fr' }, gap: 2.5, alignItems: 'start' }}>
          <Box sx={{ position: { md: 'sticky' }, top: 16, maxHeight: { md: 'calc(100vh - 32px)' }, overflowY: 'auto',
            pr: 0.5, pb: 2 }}>
            {groups.map(([g, label, list]) => (
              <Box key={g} sx={{ mb: 1.5 }}>
                <Stack direction="row" spacing={0.75} alignItems="center" sx={{ px: 1.25, mb: 0.25 }}>
                  <GroupIcon group={g} size={15} />
                  <Typography variant="overline" sx={{ color: fd.mutedFg }}>{label}</Typography>
                </Stack>
                {list.map((x) => navItem(x.name, (
                  <>
                    <Mono sx={{ fontSize: 12.5, display: 'block', overflow: 'hidden', textOverflow: 'ellipsis' }}>{x.name}</Mono>
                    <Stack direction="row" spacing={0.75} alignItems="center" sx={{ mt: 0.25 }}>
                      <TierBadge tier={x.tier} />
                      <Typography variant="caption" color="text.secondary">{plural(x.checks.length, 'check')}</Typography>
                    </Stack>
                  </>
                ), lastRun[x.name] && <StatusBadge status={lastRun[x.name].status} />))}
              </Box>
            ))}
            <Typography variant="overline" sx={{ color: fd.subtle, px: 1.25, mt: 2, display: 'block' }}>Existing validators</Typography>
            {navItem(LEGACY, <Typography variant="body2">{`Legacy thresholds · ${manifest.data.legacy.length}`}</Typography>)}
          </Box>
          <Box sx={{ minWidth: 0, pb: dirty ? 10 : 0 }}>
            {current === LEGACY ? (
              <>
                <Typography variant="h2" sx={{ mb: 0.5 }}>Existing validators</Typography>
                <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                  Thresholds the older validators read. They still run from their own schedules.
                </Typography>
                {manifest.data.legacy.map((l) => (
                  <CheckCard key={`${l.target}/${l.check}`} legacy target={l.target} check={l.check} settings={l.settings}
                    draft={draft} errors={errors} onChange={change} />
                ))}
              </>
            ) : t && (
              <>
                <Stack direction="row" alignItems="flex-start" spacing={2} sx={{ mb: 2 }}>
                  <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Stack direction="row" spacing={1} alignItems="center">
                      <GroupIcon target={t.name} size={20} />
                      <Mono sx={{ fontSize: 18, fontWeight: 600 }}>{t.name}</Mono>
                      <TierBadge tier={t.tier} />
                    </Stack>
                    <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>{t.description}</Typography>
                  </Box>
                  <RunNowButton target={t.name} />
                </Stack>
                <Panel sx={{ p: 2, mb: 2 }}>
                  <KV rows={[
                    ['Schedule', schedule(t)],
                    ['Owner', t.owner],
                    ['Upstream', t.upstream.length ? <Mono key="u">{t.upstream.join(', ')}</Mono> : 'None'],
                    lastRun[t.name] && ['Last run', (
                      <Stack key="lr" direction="row" spacing={1} alignItems="center">
                        <StatusBadge status={lastRun[t.name].status} /><RelTime ts={lastRun[t.name].started_at} />
                        <Button component={RouterLink} to={`/runs?target=${t.name}`} size="small" variant="text">All runs</Button>
                      </Stack>
                    )],
                  ]} />
                  <Typography variant="caption" sx={{ color: fd.subtle, display: 'block', mt: 1 }}>
                    Schedules are set in code and shown here read-only.
                  </Typography>
                </Panel>
                {t.checks.map((c) => (
                  <CheckCard key={c.name} target={t.name} check={c.name} settings={c.settings} reads={c.reads} draft={draft}
                    errors={errors} onChange={change} />
                ))}
              </>
            )}
            <RecentChanges target={current} />
          </Box>
        </Box>
      )}
      {dirty > 0 && (
        <Stack direction="row" alignItems="center" spacing={1.5} sx={{ position: 'fixed', bottom: 24, left: '50%',
          transform: 'translateX(calc(-50% + 120px))', zIndex: 1100, bgcolor: fd.fg, color: '#fff', borderRadius: '12px',
          px: 2, py: 1.25, boxShadow: fd.shadow }}>
          <Typography variant="body2" sx={{ fontWeight: 600 }}>{`${plural(dirty, 'unsaved change')}`}</Typography>
          <Button size="small" variant="text" sx={{ color: '#fff' }} onClick={discard} disabled={saving}>Discard</Button>
          <Button size="small" variant="contained" onClick={save} disabled={saving}
            sx={{ bgcolor: '#fff', color: fd.fg, '&:hover': { bgcolor: fd.muted } }}>{saving ? 'Saving…' : 'Save'}</Button>
        </Stack>
      )}
    </>
  );
}

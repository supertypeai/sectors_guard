import {
  CheckCircleOutline, ErrorOutline, ForumOutlined, HourglassEmpty, KeyOutlined, LinkOff,
  MailOutline, PauseCircleOutline, Replay, ScheduleOutlined, SendOutlined, Webhook,
} from '@mui/icons-material';
import {
  Box, Button, ButtonBase, Checkbox, CircularProgress, MenuItem, Select,
  Stack, Switch, Table, TableBody, TableCell, TableHead, TableRow, Tooltip, Typography,
} from '@mui/material';
import { useCallback, useMemo, useState } from 'react';
import { useQuery, useQueryClient } from 'react-query';
import { errorText, fullTime } from '../../guard/format';
import { useGuardStore } from '../../guard/store';
import useAct from '../../guard/useAct';
import { useDraft, useLeaveGuard } from '../../guard/useUnsaved';
import {
  chipSx, EmptyState, ErrorState, Pager, PageHeader, Panel, Pill, RelTime, RowsSkeleton, Segmented,
} from '../../guard/ui';
import { guardAPI } from '../../services/api';
import { fd, tone } from '../../theme';
import EmailRouting, { EMAIL, nameOf, Recipients } from './EmailRouting';

const HOURS = Array.from({ length: 24 }, (_, h) => h);
const FIELDS = ['enabled', 'events', 'min_severity', 'mode', 'digest_hour', 'target'];
const META = {
  email: [MailOutline, 'Sends through AWS SES to the shared list, or to each table\'s people when set below.'],
  viably: [ForumOutlined, 'Posts into the team workspace and on to Slack: alerts and digests through a relay endpoint, reported issues as Viably issues, Claude review as tasks.'],
  webhook: [Webhook, 'Posts JSON to ALERT_WEBHOOK_URL. Set the URL on the server.'],
};
const CONNECTION = {
  ok: ['success', CheckCircleOutline, 'Connected'],
  read_only: ['warn', KeyOutlined, 'Needs write access'],
  error: ['danger', ErrorOutline, 'Connection error'],
  off: ['muted', LinkOff, 'Not connected'],
};
const DELIVERY = {
  sent: ['success', CheckCircleOutline, 'Sent'],
  failed: ['danger', ErrorOutline, 'Failed'],
  pending: ['muted', ScheduleOutlined, 'Retrying'],
  sending: ['primary', HourglassEmpty, 'Sending'],
  held: ['warn', PauseCircleOutline, 'Held'],
};
const pick = (d) => Object.fromEntries(FIELDS.map((k) => [k, d[k]]));
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const routingOf = (d) => (d?.target?.routing === 'tables' ? 'tables' : 'shared');
const ROUTING_HINT = {
  shared: 'Every Guard email goes only to the shared list below. Legacy validator emails still go to each table’s people.',
  tables: 'Guard emails go to the people on each finding’s table, and tables with nobody use the shared list. Legacy validator emails are unaffected.',
};
const stateOf = (d) => d.connection.state || (d.connection.connected ? 'ok' : 'off');
const hourLabel = (h) => `${String(h).padStart(2, '0')}:00 WIB`;

const Field = ({ label, hint, children }) => (
  <Box>
    <Typography variant="overline" sx={{ color: fd.subtle, display: 'block' }}>{label}</Typography>
    {children}
    {hint && <Typography variant="caption" sx={{ color: fd.subtle, display: 'block', mt: 0.5 }}>{hint}</Typography>}
  </Box>
);

function Secrets({ items }) {
  return (
    <Stack direction="row" gap={1} flexWrap="wrap">
      {items.map((s) => (
        <Tooltip key={s.env} title={`Server env ${s.env}${s.set ? '' : ' is not set'}`}>
          <Box sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.75, height: 26, px: 1, borderRadius: '6px',
            border: `1px solid ${fd.borderSoft}`, bgcolor: fd.bg, fontSize: 12 }}>
            <KeyOutlined sx={{ fontSize: 14, color: s.set ? fd.successInk : fd.subtle }} />
            <span>{s.name}</span>
            <Box component="span" sx={{ fontFamily: fd.mono, color: s.set ? fd.mutedFg : fd.subtle }}>
              {s.set ? s.masked : 'not set'}
            </Box>
          </Box>
        </Tooltip>
      ))}
    </Stack>
  );
}

function TestResult({ result }) {
  if (!result) return null;
  if (result.pending) {
    return <Stack direction="row" spacing={1} alignItems="center"><CircularProgress size={14} />
      <Typography variant="body2" color="text.secondary">Sending a test…</Typography></Stack>;
  }
  const ok = result.status === 'sent';
  return (
    <Stack direction="row" spacing={1} alignItems="center" sx={{ minWidth: 0 }} aria-live="polite">
      <Pill name={ok ? 'success' : 'danger'} icon={ok ? CheckCircleOutline : ErrorOutline}>
        {ok ? 'Test delivered' : 'Test failed'}
      </Pill>
      <Typography variant="body2" noWrap sx={{ color: ok ? fd.mutedFg : fd.danger, minWidth: 0 }}>
        {ok ? `Accepted by ${result.label}${result.ref ? ` · ref ${result.ref}` : ''}` : result.error}
      </Typography>
      <RelTime ts={result.at} sx={{ fontSize: 12, color: fd.subtle, flexShrink: 0 }} />
    </Stack>
  );
}

function DestinationCard({ d, events, draft, setDraft, onSave, onTest, test, saving }) {
  const [Icon, blurb] = META[d.name];
  const [toneName, StateIcon, stateLabel] = CONNECTION[stateOf(d)];
  const dirty = !same(pick(d), draft);
  const set = (patch) => setDraft({ ...draft, ...patch });
  const setTarget = (patch) => set({ target: { ...draft.target, ...patch } });
  const off = !draft.enabled;
  const offered = events.filter((e) => d.offered.includes(e.key));
  const recipients = draft.target.recipients || [];
  const routing = routingOf(draft);
  const badRecipients = recipients.some((e) => !EMAIL.test(e));
  const listed = d.connection.channels || [];
  const saved = draft.target.channel;
  const channels = saved && !listed.some((c) => c.id === saved)
    ? [...listed, { id: saved, name: draft.target.channel_name || saved }] : listed;
  const toggle = (key) => set({ events: draft.events.includes(key) ? draft.events.filter((e) => e !== key)
    : d.offered.filter((e) => e === key || draft.events.includes(e)) });

  return (
    <Panel sx={{ boxShadow: dirty ? `0 0 0 1px ${fd.primary}` : 'none', transition: 'box-shadow 150ms ease-out' }}>
      <Stack direction="row" spacing={1.75} alignItems="flex-start" sx={{ px: 2.5, pt: 2.25, pb: 2 }}>
        <Box sx={{ width: 40, height: 40, borderRadius: '10px', bgcolor: fd.accent, color: fd.primary, display: 'grid',
          placeItems: 'center', flexShrink: 0 }}><Icon sx={{ fontSize: 21 }} /></Box>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
            <Typography variant="h3">{d.label}</Typography>
            <Pill name={toneName} icon={StateIcon}>{stateLabel}</Pill>
            {d.name === 'email' && draft.target.backup && <Pill name="muted">Backup</Pill>}
            {d.connection.workspace && (
              <Typography variant="caption" sx={{ color: fd.subtle }}>
                {`${d.connection.workspace} · acting as ${d.connection.member}`}
              </Typography>
            )}
          </Stack>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5, maxWidth: 720, textWrap: 'pretty' }}>{blurb}</Typography>
          {d.connection.detail && stateOf(d) !== 'ok' && (
            <Typography variant="body2" sx={{ mt: 0.75, color: toneName === 'muted' ? fd.mutedFg : tone(toneName).fg }}>
              {d.connection.detail}
            </Typography>
          )}
        </Box>
        <Stack direction="row" spacing={0.5} alignItems="center">
          <Typography variant="body2" color="text.secondary" component="label" htmlFor={`on-${d.name}`}>
            {draft.enabled ? 'On' : 'Off'}
          </Typography>
          <Switch id={`on-${d.name}`} checked={draft.enabled} onChange={(e) => set({ enabled: e.target.checked })} />
        </Stack>
      </Stack>

      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: 'minmax(0, 1.1fr) minmax(0, 1fr)' },
        borderTop: `1px solid ${fd.borderSoft}`, opacity: off ? 0.6 : 1, transition: 'opacity 150ms ease-out' }}>
        <Box sx={{ p: 2.5, borderRight: { md: `1px solid ${fd.borderSoft}` } }}>
          <Typography variant="overline" sx={{ color: fd.subtle }}>What's sent</Typography>
          <Stack spacing={0.25} sx={{ mt: 0.5 }}>
            {offered.map((e) => {
              const on = draft.events.includes(e.key);
              const blocked = on && d.blocked[e.key];
              const viaDigest = e.key === 'alert' && draft.mode === 'digest';
              return (
                <Box key={e.key} component="label" sx={{ display: 'flex', gap: 1, alignItems: 'flex-start', p: 0.75, mx: -0.75,
                  borderRadius: '8px', cursor: 'pointer', '&:hover': { bgcolor: fd.bg } }}>
                  <Checkbox size="small" checked={on} onChange={() => toggle(e.key)} sx={{ p: 0.25, mt: '1px' }} />
                  <Box sx={{ minWidth: 0 }}>
                    <Typography variant="body2" sx={{ fontWeight: 600 }}>{e.label}</Typography>
                    <Typography variant="caption" sx={{ color: fd.mutedFg, display: 'block' }}>
                      {viaDigest ? 'Included in the daily digest instead of sent right away' : e.description}
                    </Typography>
                    {blocked && (
                      <Typography variant="caption" sx={{ color: fd.warnInk, display: 'flex', alignItems: 'center', gap: 0.5, mt: 0.25 }}>
                        <KeyOutlined sx={{ fontSize: 13 }} />{blocked}
                      </Typography>
                    )}
                  </Box>
                </Box>
              );
            })}
          </Stack>
        </Box>

        <Stack spacing={2.25} sx={{ p: 2.5 }}>
          <Field label="Severity threshold" hint="Applies to alerts and to the findings listed in the digest">
            <Segmented value={draft.min_severity} onChange={(v) => set({ min_severity: v })}
              options={[['FAIL', 'FAIL only'], ['WARN', 'FAIL and WARN']]} />
          </Field>
          <Stack direction="row" spacing={3} flexWrap="wrap" useFlexGap>
            <Field label="Alerts">
              <Segmented value={draft.mode} onChange={(v) => set({ mode: v, ...(v === 'digest' && !draft.events.includes('digest')
                ? { events: d.offered.filter((e) => e === 'digest' || draft.events.includes(e)) } : {}) })}
                options={[['immediate', 'Right away'], ['digest', 'Daily digest only']]} />
            </Field>
            <Field label="Digest time">
              <Select size="small" value={draft.digest_hour} onChange={(e) => set({ digest_hour: e.target.value })}
                disabled={!draft.events.includes('digest')} sx={{ minWidth: 130, height: 34 }}>
                {HOURS.map((h) => <MenuItem key={h} value={h}>{hourLabel(h)}</MenuItem>)}
              </Select>
            </Field>
          </Stack>

          {d.name === 'email' && (
            <>
              <Field label="Send Guard emails to" hint={ROUTING_HINT[routing]}>
                <Segmented value={routing} onChange={(v) => setTarget({ routing: v })}
                  options={[['shared', 'Shared list only'], ['tables', 'Each table’s people']]} />
              </Field>
              <Field label="Shared list" hint={!recipients.length
                ? 'Empty: Guard emails that would go here are not sent'
                : routing === 'tables'
                  ? 'Gets the full daily digest, findings on tables with nobody assigned, Guard health and tests'
                  : 'Gets every Guard email: alerts, Claude review, reported issues, the daily digest, Guard health and tests'}>
                <Recipients value={recipients} onChange={(v) => setTarget({ recipients: v })} />
              </Field>
              <Box component="label" sx={{ display: 'flex', alignItems: 'center', gap: 1, cursor: 'pointer' }}>
                <Switch size="small" checked={!!draft.target.backup} onChange={(e) => setTarget({ backup: e.target.checked })} />
                <Box>
                  <Typography variant="body2" sx={{ fontWeight: 600 }}>Use as backup</Typography>
                  <Typography variant="caption" sx={{ color: fd.mutedFg }}>
                    Only when no other destination takes the message, or a delivery fails for good
                  </Typography>
                </Box>
              </Box>
            </>
          )}
          {d.name === 'viably' && (
            <Field label="Channel" hint="Where alerts, issues and tasks are posted. Via must be invited to the channel.">
              <Select size="small" displayEmpty value={draft.target.channel || ''} sx={{ minWidth: 240, height: 34 }}
                onChange={(e) => setTarget({ channel: e.target.value || null,
                  channel_name: channels.find((c) => c.id === e.target.value)?.name || null })}>
                <MenuItem value=""><Box component="span" sx={{ color: fd.subtle }}>Pick a channel</Box></MenuItem>
                {channels.map((c) => <MenuItem key={c.id} value={c.id}>{`#${c.name}`}</MenuItem>)}
              </Select>
            </Field>
          )}
          {d.secrets.length > 0 && <Field label="Credentials"><Secrets items={d.secrets} /></Field>}
          {d.connection.sender && (
            <Typography variant="caption" sx={{ color: fd.subtle }}>{`From ${d.connection.sender}`}</Typography>
          )}
        </Stack>
      </Box>

      <Stack direction="row" spacing={1.5} alignItems="center" sx={{ px: 2.5, py: 1.5, borderTop: `1px solid ${fd.borderSoft}`,
        bgcolor: fd.bg }}>
        <Button size="small" variant="outlined" startIcon={<SendOutlined sx={{ fontSize: 16 }} />}
          disabled={test?.pending || dirty} onClick={onTest} sx={{ flexShrink: 0, bgcolor: fd.card }}>Send test</Button>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          {dirty ? <Typography variant="caption" sx={{ color: fd.subtle }}>Save to test with these settings.</Typography>
            : test ? <TestResult result={test} />
              : <Typography variant="caption" sx={{ color: fd.subtle }}>Sends one message labelled as a test.</Typography>}
        </Box>
        {dirty && <Button size="small" onClick={() => setDraft(pick(d))}>Discard</Button>}
        <Button size="small" variant="contained" disabled={!dirty || saving || badRecipients} onClick={onSave}
          sx={{ minWidth: 88 }}>{saving ? <CircularProgress size={16} color="inherit" /> : 'Save'}</Button>
      </Stack>
    </Panel>
  );
}

function Deliveries({ labels, eventLabels }) {
  const act = useAct();
  const [filter, setFilter] = useState({ destination: '', status: '', offset: 0, limit: 25 });
  const { data, isLoading, error, refetch } = useQuery(['guard', 'deliveries', filter],
    () => guardAPI.deliveries({ ...filter, destination: filter.destination || undefined, status: filter.status || undefined }),
    { keepPreviousData: true, refetchInterval: 30000 });
  const [busy, setBusy] = useState(null);
  const rows = data?.deliveries || [];
  const retry = async (r) => {
    setBusy(r.id);
    await act((actor) => guardAPI.retryDelivery(r.id, actor), {
      success: (out) => (out.status === 'sent' ? 'Delivered' : `Still failing: ${out.error}`),
      refreshAlso: ['deliveries'],
    });
    setBusy(null);
  };
  const chips = (key, options) => options.map(([v, label]) => (
    <ButtonBase key={v || 'all'} sx={chipSx(filter[key] === v)} onClick={() => setFilter({ ...filter, [key]: v, offset: 0 })}>
      {label}
    </ButtonBase>
  ));
  return (
    <Box sx={{ mt: 4 }}>
      <Stack direction="row" alignItems="center" spacing={1} flexWrap="wrap" useFlexGap sx={{ mb: 1.5 }}>
        <Typography variant="h2" sx={{ mr: 1 }}>Recent deliveries</Typography>
        {chips('destination', [['', 'All'], ...Object.entries(labels)])}
        <Box sx={{ width: 8 }} />
        {chips('status', [['', 'Any status'], ['failed', 'Failed'], ['held', 'Held'], ['pending', 'Retrying'], ['sent', 'Sent']])}
      </Stack>
      {error && <ErrorState error={error} onRetry={refetch} what="deliveries" />}
      <Panel>
        {isLoading ? <RowsSkeleton rows={5} /> : !rows.length ? (
          <EmptyState tone="muted" icon={<SendOutlined fontSize="small" />} title="Nothing sent yet"
            body="Deliveries show up here after a run, a digest, a report or a test." />
        ) : (
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell sx={{ width: 120 }}>Status</TableCell><TableCell sx={{ width: 110 }}>Destination</TableCell>
                <TableCell>Message</TableCell><TableCell align="right" sx={{ width: 80 }}>Tries</TableCell>
                <TableCell sx={{ width: 120 }}>When</TableCell><TableCell sx={{ width: 90 }} />
              </TableRow>
            </TableHead>
            <TableBody>
              {rows.map((r) => {
                const [name, Icon, label] = DELIVERY[r.status] || DELIVERY.pending;
                return (
                  <TableRow key={r.id} hover>
                    <TableCell><Pill name={name} icon={Icon}>{label}</Pill></TableCell>
                    <TableCell>{labels[r.destination] || r.destination}</TableCell>
                    <TableCell sx={{ maxWidth: 0 }}>
                      <Stack direction="row" spacing={0.75} alignItems="center" sx={{ minWidth: 0 }}>
                        <Typography variant="caption" sx={{ color: fd.subtle, flexShrink: 0 }}>
                          {r.test ? 'Test' : eventLabels[r.event] || r.event}
                        </Typography>
                        <Tooltip title={r.title}><Typography variant="body2" noWrap>{r.title.replace('[Sectors Guard] ', '')}</Typography></Tooltip>
                      </Stack>
                      {r.to?.length > 0 && (
                        <Tooltip title={r.to.join(', ')}>
                          <Typography variant="caption" noWrap sx={{ color: fd.subtle, display: 'block' }}>
                            {`To ${r.to.map(nameOf).join(', ')}`}
                          </Typography>
                        </Tooltip>
                      )}
                      {r.error && <Typography variant="caption" noWrap sx={{ color: fd.danger, display: 'block' }}>{r.error}</Typography>}
                      {r.status === 'held' && (
                        <Typography variant="caption" sx={{ color: fd.warnInk, display: 'block' }}>Over the daily alert cap; counted in the digest</Typography>
                      )}
                    </TableCell>
                    <TableCell align="right" sx={{ fontVariantNumeric: 'tabular-nums' }}>{r.attempts}</TableCell>
                    <TableCell>
                      <Tooltip title={fullTime(r.sent_at || r.created_at)}><span><RelTime ts={r.sent_at || r.created_at} /></span></Tooltip>
                      {r.status === 'pending' && r.attempts > 0 && (
                        <Typography variant="caption" sx={{ color: fd.subtle, display: 'block' }}>
                          {new Date(r.next_attempt_at) > new Date() ? <>next <RelTime ts={r.next_attempt_at} sx={{ fontSize: 'inherit' }} /></>
                            : 'on the next run'}
                        </Typography>
                      )}
                    </TableCell>
                    <TableCell align="right">
                      {!r.test && ['failed', 'held'].includes(r.status) && (
                        <Button size="small" startIcon={busy === r.id ? <CircularProgress size={12} /> : <Replay sx={{ fontSize: 16 }} />}
                          disabled={busy === r.id} onClick={() => retry(r)}>{r.status === 'held' ? 'Send' : 'Retry'}</Button>
                      )}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        )}
      </Panel>
      {data?.total > filter.limit && (
        <Pager total={data.total} limit={filter.limit} offset={filter.offset} noun="deliveries" sizes={[25, 50, 100]}
          onChange={(p) => setFilter({ ...filter, ...p })} />
      )}
    </Box>
  );
}

export default function Integrations() {
  const qc = useQueryClient();
  const act = useAct();
  const { data, isLoading, error, refetch } = useQuery(['guard', 'integrations'], guardAPI.integrations, { staleTime: 30000 });
  const [tests, setTests] = useState({});
  const [saving, setSaving] = useState(null);
  const dests = useMemo(() => data?.destinations || [], [data]);
  const [drafts, setDrafts] = useDraft(useMemo(() => Object.fromEntries(dests.map((d) => [d.name, pick(d)])), [dests]), same);
  const [routingDirty, setRoutingDirty] = useState(false);
  const dirty = routingDirty || dests.some((d) => drafts[d.name] && !same(pick(d), drafts[d.name]));
  useLeaveGuard(dirty, 'integrations');

  const refresh = () => qc.invalidateQueries(['guard', 'integrations']);
  const save = async (d) => {
    setSaving(d.name);
    const draft = drafts[d.name];
    const changes = Object.fromEntries(FIELDS.filter((k) => !same(d[k], draft[k])).map((k) => [k, draft[k]]));
    const out = await act((actor) => guardAPI.saveIntegration(d.name, { actor, ...changes }),
      { success: `${d.label} settings saved`, refreshAlso: ['integrations'] });
    setSaving(null);
    if (out) {
      setDrafts((all) => ({ ...all, [d.name]: pick(out) }));
      refresh();
    }
  };
  const test = async (d) => {
    let actor;
    try { actor = await useGuardStore.getState().askActor(); } catch (_) { return; }
    setTests((t) => ({ ...t, [d.name]: { pending: true } }));
    try {
      const out = await guardAPI.testIntegration(d.name, actor);
      setTests((t) => ({ ...t, [d.name]: { ...out, label: d.label, at: new Date().toISOString() } }));
    } catch (e) {
      setTests((t) => ({ ...t, [d.name]: { status: 'failed', error: errorText(e), at: new Date().toISOString() } }));
    }
    qc.invalidateQueries(['guard', 'deliveries']);
  };
  const saveTables = useCallback(async (tables) => {
    const out = await act((actor) => guardAPI.saveTableRecipients(actor, tables),
      { success: `Recipients saved for ${Object.keys(tables).length === 1 ? Object.keys(tables)[0] : `${Object.keys(tables).length} tables`}` });
    if (out) qc.setQueryData(['guard', 'integrations'], (old) => ({ ...old, tables: out.tables }));
    return out;
  }, [act, qc]);
  const email = dests.find((d) => d.name === 'email');

  const labels = Object.fromEntries(dests.map((d) => [d.name, d.label]));
  const eventLabels = Object.fromEntries((data?.events || []).map((e) => [e.key, e.label]));
  const limits = data?.limits;
  return (
    <>
      <PageHeader title="Integrations"
        subtitle={limits ? `Where Guard sends alerts, digests, reported issues and Claude review. Each finding is sent at most once per destination in ${limits.quiet_days} days (regressions after a day), alerts are capped at ${limits.daily_cap} a day per destination, and failed sends retry ${limits.max_attempts} times. For email, both limits count per person.`
          : 'Where Guard sends alerts, digests, reported issues and Claude review.'} />
      {error && <ErrorState error={error} onRetry={refetch} what="integrations" />}
      {isLoading && <Panel><RowsSkeleton rows={6} /></Panel>}
      <Stack spacing={2}>
        {dests.filter((d) => drafts[d.name]).map((d) => (
          <DestinationCard key={d.name} d={d} events={data.events} draft={drafts[d.name]} saving={saving === d.name}
            setDraft={(v) => setDrafts((all) => ({ ...all, [d.name]: v }))} onSave={() => save(d)} onTest={() => test(d)}
            test={tests[d.name]} />
        ))}
      </Stack>
      {data?.tables && email && (
        <Box sx={{ mt: 2 }}>
          <EmailRouting tables={data.tables} shared={email.target.recipients || []} onSave={saveTables}
            routing={routingOf(drafts.email || email)}
            onDirtyChange={setRoutingDirty} />
        </Box>
      )}
      {data && <Deliveries labels={labels} eventLabels={eventLabels} />}
    </>
  );
}

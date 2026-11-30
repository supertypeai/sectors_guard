import {
  CheckCircleOutline, EditOutlined, ErrorOutline, ExpandMore, ForumOutlined, HourglassEmpty, KeyOutlined, LinkOff,
  MailOutline, PauseCircleOutline, Replay, ScheduleOutlined, SendOutlined, Webhook,
} from '@mui/icons-material';
import {
  Autocomplete, Box, Button, ButtonBase, Checkbox, Chip, CircularProgress, Collapse, IconButton, MenuItem, Select,
  Stack, Switch, Table, TableBody, TableCell, TableHead, TableRow, TextField, Tooltip, Typography,
} from '@mui/material';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useQuery, useQueryClient } from 'react-query';
import { errorText, fullTime, plural } from '../../guard/format';
import { useGuardStore } from '../../guard/store';
import useAct from '../../guard/useAct';
import {
  chipSx, EmptyState, ErrorState, Pager, PageHeader, Panel, Pill, RelTime, RowsSkeleton,
} from '../../guard/ui';
import { guardAPI } from '../../services/api';
import { fd, tone } from '../../theme';

const EMAIL = /^[^\s@,]+@[^\s@,]+\.[^\s@,]+$/;
const HOURS = Array.from({ length: 24 }, (_, h) => h);
const FIELDS = ['enabled', 'events', 'min_severity', 'mode', 'digest_hour', 'target'];
const META = {
  email: [MailOutline, 'Sends through AWS SES. By default it is the backup: it gets messages only when no other destination takes them, or one fails.'],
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
const stateOf = (d) => d.connection.state || (d.connection.connected ? 'ok' : 'off');
const hourLabel = (h) => `${String(h).padStart(2, '0')}:00 WIB`;

function Segmented({ value, options, onChange, disabled }) {
  return (
    <Box role="radiogroup" sx={{ display: 'inline-flex', p: '3px', gap: '2px', borderRadius: '10px', bgcolor: fd.muted,
      opacity: disabled ? 0.55 : 1 }}>
      {options.map(([v, label]) => {
        const on = v === value;
        return (
          <ButtonBase key={v} role="radio" aria-checked={on} disabled={disabled} onClick={() => onChange(v)}
            sx={{ height: 28, px: 1.25, borderRadius: '7px', fontSize: 12.5, fontWeight: on ? 600 : 500,
              color: on ? fd.fg : fd.mutedFg, bgcolor: on ? fd.card : 'transparent',
              boxShadow: on ? '0 1px 2px rgba(35,31,26,0.12), 0 0 0 1px rgba(35,31,26,0.06)' : 'none',
              transition: 'background-color 120ms ease-out, color 120ms ease-out',
              '&:active': { scale: '0.96' }, '&.Mui-focusVisible': { outline: `2px solid ${fd.primary}`, outlineOffset: 1 } }}>
            {label}
          </ButtonBase>
        );
      })}
    </Box>
  );
}

const Field = ({ label, hint, children }) => (
  <Box>
    <Typography variant="overline" sx={{ color: fd.subtle, display: 'block' }}>{label}</Typography>
    {children}
    {hint && <Typography variant="caption" sx={{ color: fd.subtle, display: 'block', mt: 0.5 }}>{hint}</Typography>}
  </Box>
);

function Recipients({ value, onChange, disabled, label = 'Add an email and press Enter' }) {
  const bad = value.filter((e) => !EMAIL.test(e));
  return (
    <Autocomplete multiple freeSolo options={[]} value={value} disabled={disabled} size="small"
      onChange={(_, v) => onChange([...new Set(v.map((e) => e.trim().toLowerCase()).filter(Boolean))])}
      renderTags={(v, getTagProps) => v.map((e, i) => (
        <Chip {...getTagProps({ index: i })} key={e} label={e} size="small"
          sx={{ borderRadius: '6px', ...(EMAIL.test(e) ? {} : { bgcolor: tone('danger').bg, color: fd.danger }) }} />
      ))}
      renderInput={(p) => <TextField {...p} placeholder={value.length ? '' : label} error={bad.length > 0}
        helperText={bad.length ? `Not an email: ${bad.join(', ')}` : undefined} />} />
  );
}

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

function LegacyTables({ tables, onSave }) {
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [draft, setDraft] = useState([]);
  const custom = tables.filter((t) => t.recipients.length);
  if (!tables.length) return null;
  return (
    <Box sx={{ borderTop: `1px solid ${fd.borderSoft}` }}>
      <ButtonBase onClick={() => setOpen(!open)} sx={{ width: '100%', justifyContent: 'flex-start', gap: 1, px: 2.5, py: 1.25,
        fontSize: 13, color: fd.mutedFg }}>
        <ExpandMore sx={{ fontSize: 18, transition: 'rotate 150ms ease-out', rotate: open ? '0deg' : '-90deg' }} />
        Per-table lists for legacy validator emails
        <Box component="span" sx={{ color: fd.subtle }}>
          {custom.length ? `· ${plural(custom.length, 'table')} with their own list` : '· all use the recipients above'}
        </Box>
      </ButtonBase>
      <Collapse in={open} unmountOnExit>
        <Table size="small" sx={{ '& td, & th': { px: 2.5 } }}>
          <TableBody>
            {tables.map((t) => (
              <TableRow key={t.table}>
                <TableCell sx={{ fontFamily: fd.mono, fontSize: 12.5, width: 300 }}>{t.table}</TableCell>
                <TableCell>
                  {editing === t.table ? (
                    <Stack direction="row" spacing={1} alignItems="flex-start">
                      <Box sx={{ flex: 1 }}><Recipients value={draft} onChange={setDraft} label="Empty uses the recipients above" /></Box>
                      <Button size="small" variant="contained" disabled={draft.some((e) => !EMAIL.test(e))}
                        onClick={async () => { if (await onSave(t.table, draft)) setEditing(null); }}>Save</Button>
                      <Button size="small" onClick={() => setEditing(null)}>Cancel</Button>
                    </Stack>
                  ) : (
                    <Typography variant="body2" sx={{ color: t.recipients.length ? fd.fg : fd.subtle }}>
                      {t.recipients.join(', ') || 'Uses the recipients above'}
                    </Typography>
                  )}
                </TableCell>
                <TableCell align="right" sx={{ width: 56 }}>
                  {editing !== t.table && (
                    <Tooltip title="Edit list"><IconButton size="small" aria-label={`Edit recipients for ${t.table}`}
                      onClick={() => { setEditing(t.table); setDraft(t.recipients); }}><EditOutlined fontSize="small" /></IconButton></Tooltip>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Collapse>
    </Box>
  );
}

function DestinationCard({ d, events, draft, setDraft, onSave, onTest, test, saving, legacy, onSaveTable }) {
  const [Icon, blurb] = META[d.name];
  const [toneName, StateIcon, stateLabel] = CONNECTION[stateOf(d)];
  const dirty = !same(pick(d), draft);
  const set = (patch) => setDraft({ ...draft, ...patch });
  const setTarget = (patch) => set({ target: { ...draft.target, ...patch } });
  const off = !draft.enabled;
  const offered = events.filter((e) => d.offered.includes(e.key));
  const recipients = draft.target.recipients || [];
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
              <Field label="Recipients" hint={!recipients.length ? 'Empty: nothing is emailed' : undefined}>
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

      {d.name === 'email' && <LegacyTables tables={legacy} onSave={onSaveTable} />}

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
      {data && !data.available && (
        <Typography variant="body2" sx={{ color: fd.warnInk, mb: 1 }}>
          The delivery log needs the 2026-11-30 delivery migration on this database.
        </Typography>
      )}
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
  const setLeaveGuard = useGuardStore((s) => s.setLeaveGuard);
  const { data, isLoading, error, refetch } = useQuery(['guard', 'integrations'], guardAPI.integrations, { staleTime: 30000 });
  const [drafts, setDrafts] = useState({});
  const [tests, setTests] = useState({});
  const [saving, setSaving] = useState(null);
  const dests = useMemo(() => data?.destinations || [], [data]);

  const server = useRef({});
  useEffect(() => {
    setDrafts((prev) => Object.fromEntries(dests.map((d) => {
      const kept = prev[d.name] && !same(prev[d.name], server.current[d.name]);
      return [d.name, kept ? prev[d.name] : pick(d)];
    })));
    server.current = Object.fromEntries(dests.map((d) => [d.name, pick(d)]));
  }, [dests]);
  const dirty = dests.some((d) => drafts[d.name] && !same(pick(d), drafts[d.name]));
  useEffect(() => {
    setLeaveGuard(dirty ? 'integrations' : null);
    return () => setLeaveGuard(null);
  }, [dirty, setLeaveGuard]);

  const refresh = () => qc.invalidateQueries(['guard', 'integrations']);
  const save = async (d) => {
    setSaving(d.name);
    const draft = drafts[d.name];
    const changes = Object.fromEntries(FIELDS.filter((k) => !same(d[k], draft[k])).map((k) => [k, draft[k]]));
    const out = await act((actor) => guardAPI.saveIntegration(d.name, { actor, ...changes }),
      { success: `${d.label} settings saved`, refreshAlso: ['integrations'] });
    setSaving(null);
    if (out) {
      server.current = { ...server.current, [d.name]: pick(out) };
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
  const saveTable = (table, recipients) => act((actor) => guardAPI.saveTableRecipients(table, actor, recipients),
    { success: `Recipients for ${table} saved`, refreshAlso: ['integrations'] });

  const labels = Object.fromEntries(dests.map((d) => [d.name, d.label]));
  const eventLabels = Object.fromEntries((data?.events || []).map((e) => [e.key, e.label]));
  const limits = data?.limits;
  return (
    <>
      <PageHeader title="Integrations"
        subtitle={limits ? `Where Guard sends alerts, digests, reported issues and Claude review. Each finding is sent at most once per destination in ${limits.quiet_days} days (regressions after a day), alerts are capped at ${limits.daily_cap} a day per destination, and failed sends retry ${limits.max_attempts} times.`
          : 'Where Guard sends alerts, digests, reported issues and Claude review.'} />
      {error && <ErrorState error={error} onRetry={refetch} what="integrations" />}
      {isLoading && <Panel><RowsSkeleton rows={6} /></Panel>}
      <Stack spacing={2}>
        {dests.filter((d) => drafts[d.name]).map((d) => (
          <DestinationCard key={d.name} d={d} events={data.events} draft={drafts[d.name]} saving={saving === d.name}
            setDraft={(v) => setDrafts((all) => ({ ...all, [d.name]: v }))} onSave={() => save(d)} onTest={() => test(d)}
            test={tests[d.name]} legacy={data.legacy_tables} onSaveTable={saveTable} />
        ))}
      </Stack>
      {data && <Deliveries labels={labels} eventLabels={eventLabels} />}
    </>
  );
}

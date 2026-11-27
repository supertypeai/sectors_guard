import { ExpandMore } from '@mui/icons-material';
import {
  Accordion, AccordionDetails, AccordionSummary, Alert, Box, Button, Card, CardContent, CardHeader, Chip, Dialog,
  DialogActions, DialogContent, DialogTitle, MenuItem, Stack, Switch, Tab, Table, TableBody, TableCell, TableHead,
  TableRow, Tabs, TextField, Tooltip, Typography,
} from '@mui/material';
import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from 'react-query';
import { guardAPI } from '../services/api';

const ACTOR_KEY = 'guard_actor';
const SEV_COLOR = { FAIL: 'error', WARN: 'warning', INFO: 'default' };

const readActor = () => {
  try { return localStorage.getItem(ACTOR_KEY) || ''; } catch (_) { return ''; }
};

const errorText = (e) => {
  const d = e?.response?.data?.detail;
  if (!d) return e?.message || 'Request failed';
  return typeof d === 'string' ? d : JSON.stringify(d);
};

const when = (ts) => (ts ? new Date(ts).toLocaleString() : '');
const LABELS = { real_error: 'Real error', expected: 'Expected', needs_person: 'Needs a person' };
const LABEL_COLOR = { real_error: 'error', expected: 'success', needs_person: 'warning' };
const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

const schedule = (t) => {
  const hours = t.hours_wib.map((h) => `${String(h).padStart(2, '0')}:00`).join(', ');
  return `${hours} WIB${t.weekdays.length ? ` on ${t.weekdays.map((d) => DAYS[d]).join(', ')}` : ''}`;
};

function NoteCell({ note, actor, busy, onReview }) {
  if (!note) return <Typography variant="caption" color="text.secondary">No note</Typography>;
  const reviewed = note.reviewed_label;
  return (
    <Stack spacing={0.5} alignItems="flex-start">
      <Tooltip title={[note.explanation, note.evidence].filter(Boolean).join(' — ')}>
        <Chip size="small" label={LABELS[note.label] || note.label} color={LABEL_COLOR[note.label]} variant="outlined" />
      </Tooltip>
      <TextField select size="small" label="Your label" value={reviewed || ''} disabled={!actor || busy}
        onChange={(e) => onReview(note.id, e.target.value)} sx={{ minWidth: 150 }}>
        {Object.entries(LABELS).map(([k, v]) => <MenuItem key={k} value={k}>{v}</MenuItem>)}
      </TextField>
      {reviewed && (
        <Typography variant="caption" color={reviewed === note.label ? 'success.main' : 'error.main'}>
          {reviewed === note.label ? 'Agreed' : 'Disagreed'}
        </Typography>
      )}
    </Stack>
  );
}

function SettingInput({ spec, value, onChange }) {
  if (spec.type === 'bool') return <Switch checked={!!value} onChange={(e) => onChange(e.target.checked)} />;
  if (spec.choices.length) {
    return (
      <TextField select size="small" value={value} onChange={(e) => onChange(e.target.value)} sx={{ minWidth: 120 }}>
        {spec.choices.map((c) => <MenuItem key={c} value={c}>{c}</MenuItem>)}
      </TextField>
    );
  }
  return (
    <TextField size="small" type="number" value={value} onChange={(e) => onChange(e.target.value)}
      inputProps={{ min: spec.min ?? undefined, max: spec.max ?? undefined, step: spec.type === 'int' ? 1 : 'any' }}
      helperText={spec.min != null ? `${spec.min} – ${spec.max} (default ${spec.default})` : `default ${spec.default}`} />
  );
}

function SettingsCard({ title, subtitle, target, check, settings, actor, onSaved }) {
  const [draft, setDraft] = useState(() => Object.fromEntries(Object.entries(settings).map(([k, s]) => [k, s.value])));
  const [error, setError] = useState('');
  const save = useMutation((name) => guardAPI.saveSetting({ actor, target, check, name, value: draft[name] }), {
    onSuccess: () => { setError(''); onSaved(); },
    onError: (e) => setError(errorText(e)),
  });
  return (
    <Card variant="outlined">
      <CardHeader title={title} subheader={subtitle} titleTypographyProps={{ variant: 'subtitle1' }} />
      <CardContent>
        <Stack spacing={1.5}>
          {Object.entries(settings).map(([name, spec]) => (
            <Stack key={name} direction="row" spacing={2} alignItems="center">
              <Typography sx={{ width: 180 }}>{name}</Typography>
              <SettingInput spec={spec} value={draft[name]} onChange={(v) => setDraft({ ...draft, [name]: v })} />
              <Button size="small" disabled={!actor || String(draft[name]) === String(spec.value) || save.isLoading}
                onClick={() => save.mutate(name)}>Save</Button>
            </Stack>
          ))}
          {error && <Alert severity="error">{error}</Alert>}
        </Stack>
      </CardContent>
    </Card>
  );
}

function SettingsTab({ actor }) {
  const qc = useQueryClient();
  const manifest = useQuery('guard-manifest', () => guardAPI.manifest().then((r) => r.data));
  const audit = useQuery('guard-audit', () => guardAPI.audit().then((r) => r.data.changes));
  if (manifest.isLoading) return <Typography>Loading…</Typography>;
  if (manifest.error) return <Alert severity="error">{errorText(manifest.error)}</Alert>;
  const refresh = () => {
    qc.invalidateQueries('guard-manifest');
    qc.invalidateQueries('guard-audit');
  };
  return (
    <Stack spacing={2}>
      <Box>
        {manifest.data.targets.map((t) => (
          <Accordion key={t.name} disableGutters TransitionProps={{ unmountOnExit: true }}>
            <AccordionSummary expandIcon={<ExpandMore />}>
              <Stack>
                <Typography variant="subtitle1">{`${t.name} · ${t.checks.length} checks`}</Typography>
                <Typography variant="caption" color="text.secondary">
                  {`Tier ${t.tier} · ${t.owner} · ${schedule(t)} · ${t.description}`}
                </Typography>
              </Stack>
            </AccordionSummary>
            <AccordionDetails>
              <Stack spacing={2}>
                {t.checks.map((c) => (
                  <SettingsCard key={c.name} title={c.name} target={t.name} check={c.name}
                    settings={c.settings} actor={actor} onSaved={refresh} />
                ))}
              </Stack>
            </AccordionDetails>
          </Accordion>
        ))}
      </Box>
      {manifest.data.legacy.map((l) => (
        <SettingsCard key={`${l.target}/${l.check}`} title={`${l.target} · ${l.check}`} subtitle="Existing validator"
          target={l.target} check={l.check} settings={l.settings} actor={actor} onSaved={refresh} />
      ))}
      <Card variant="outlined">
        <CardHeader title="Recent changes" titleTypographyProps={{ variant: 'subtitle1' }} />
        <CardContent>
          {(audit.data || []).length === 0 ? <Typography variant="body2">No changes yet</Typography> : (
            <Table size="small">
              <TableBody>
                {audit.data.map((c) => (
                  <TableRow key={c.id}>
                    <TableCell>{when(c.at)}</TableCell>
                    <TableCell>{c.actor}</TableCell>
                    <TableCell>{`${c.target} / ${c.check_name}.${c.name}`}</TableCell>
                    <TableCell>{`${JSON.stringify(c.old_value)} → ${JSON.stringify(c.new_value)}`}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </Stack>
  );
}

function FindingsTab({ actor }) {
  const qc = useQueryClient();
  const [state, setState] = useState('open,regressed');
  const [snoozing, setSnoozing] = useState(null);
  const [note, setNote] = useState('');
  const [days, setDays] = useState(7);
  const { data, isLoading, error } = useQuery(['guard-findings', state],
    () => guardAPI.findings({ state }).then((r) => r.data.findings));
  const act = useMutation(({ fn, args }) => fn(...args), { onSuccess: () => qc.invalidateQueries('guard-findings') });
  if (isLoading) return <Typography>Loading…</Typography>;
  if (error) return <Alert severity="error">{errorText(error)}</Alert>;
  const snoozed = (f) => f.muted_until && new Date(f.muted_until) > new Date();
  return (
    <>
      <TextField select size="small" label="State" value={state} onChange={(e) => setState(e.target.value)} sx={{ mb: 2, minWidth: 220 }}>
        <MenuItem value="open,regressed">Open and regressed</MenuItem>
        <MenuItem value="acknowledged">Acknowledged</MenuItem>
        <MenuItem value="resolved">Resolved</MenuItem>
      </TextField>
      {act.error && <Alert severity="error" sx={{ mb: 2 }}>{errorText(act.error)}</Alert>}
      {data.length === 0 ? <Typography>No findings</Typography> : (
        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell>Severity</TableCell><TableCell>Target / check</TableCell><TableCell>Message</TableCell>
              <TableCell>First seen</TableCell><TableCell>State</TableCell><TableCell>Layer 2</TableCell><TableCell />
            </TableRow>
          </TableHead>
          <TableBody>
            {data.map((f) => (
              <TableRow key={f.fingerprint}>
                <TableCell><Chip size="small" label={f.severity} color={SEV_COLOR[f.severity]} /></TableCell>
                <TableCell>{f.target}<br /><Typography variant="caption">{f.check_name}</Typography></TableCell>
                <TableCell sx={{ maxWidth: 480 }}>{f.message}</TableCell>
                <TableCell>{when(f.first_seen)}</TableCell>
                <TableCell>
                  {f.state}{snoozed(f) ? ` (snoozed: ${f.snooze_reason})` : ''}
                  {f.ack_by && <Typography variant="caption" display="block">{`${f.ack_by} · ${when(f.ack_at)}`}</Typography>}
                </TableCell>
                <TableCell>
                  <NoteCell note={f.note} actor={actor} busy={act.isLoading}
                    onReview={(id, label) => act.mutate({ fn: guardAPI.reviewNote, args: [id, actor, label] })} />
                </TableCell>
                <TableCell>
                  {f.state !== 'resolved' && (
                    <Stack direction="row" spacing={1}>
                      {f.state !== 'acknowledged' && (
                        <Button size="small" disabled={!actor} onClick={() => act.mutate({ fn: guardAPI.ack, args: [f.fingerprint, actor, ''] })}>Ack</Button>
                      )}
                      <Button size="small" disabled={!actor} onClick={() => { setSnoozing(f); setNote(''); }}>Snooze</Button>
                      <Button size="small" disabled={!actor} onClick={() => act.mutate({ fn: guardAPI.resolve, args: [f.fingerprint, actor, ''] })}>Resolve</Button>
                    </Stack>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
      <Dialog open={!!snoozing} onClose={() => setSnoozing(null)}>
        <DialogTitle>Snooze finding</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1, minWidth: 360 }}>
            <TextField label="Reason" required value={note} onChange={(e) => setNote(e.target.value)} />
            <TextField label="Days (1–30)" type="number" value={days} inputProps={{ min: 1, max: 30 }}
              onChange={(e) => setDays(Math.min(30, Math.max(1, Number(e.target.value) || 1)))} />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setSnoozing(null)}>Cancel</Button>
          <Button disabled={!note.trim()} onClick={() => {
            act.mutate({ fn: guardAPI.snooze, args: [snoozing.fingerprint, actor, note, days] });
            setSnoozing(null);
          }}>Snooze</Button>
        </DialogActions>
      </Dialog>
    </>
  );
}

export default function Guard() {
  const [tab, setTab] = useState(0);
  const [actor, setActor] = useState(readActor);
  const updateActor = (v) => {
    setActor(v);
    try { localStorage.setItem(ACTOR_KEY, v); } catch (_) { /* storage unavailable */ }
  };
  return (
    <Box>
      <Typography variant="h4" gutterBottom>Guard</Typography>
      <TextField size="small" label="Your name" value={actor} onChange={(e) => updateActor(e.target.value)}
        helperText="Recorded with every change. The dashboard has one shared token, so this is how changes are attributed."
        sx={{ mb: 2, minWidth: 420 }} />
      <Tabs value={tab} onChange={(_, v) => setTab(v)} sx={{ mb: 2 }}>
        <Tab label="Findings" />
        <Tab label="Settings" />
      </Tabs>
      {tab === 0 ? <FindingsTab actor={actor.trim()} /> : <SettingsTab actor={actor.trim()} />}
    </Box>
  );
}

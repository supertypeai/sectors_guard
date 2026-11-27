import { AutoAwesome, Close } from '@mui/icons-material';
import {
  Box, Button, Divider, Drawer, IconButton, MenuItem, Skeleton, Stack, TextField, Typography,
} from '@mui/material';
import { useEffect, useMemo, useState } from 'react';
import { useQuery } from 'react-query';
import { fullTime, wib, dayLabel } from '../../guard/format';
import SnoozeDialog from '../../guard/SnoozeDialog';
import useAct, { useBulk } from '../../guard/useAct';
import {
  CopyChip, ErrorState, KV, Mono, Pill, RelTime, StateChip, StatusBadge, stateOf,
} from '../../guard/ui';
import { guardAPI } from '../../services/api';
import { fd, tone } from '../../theme';
import { ACTIONS } from './Activity';

export const LABELS = { real_error: ['Real error', 'danger'], expected: ['Expected', 'success'],
  needs_person: ['Needs a person', 'warn'] };

function ClaudeNote({ note }) {
  const act = useAct();
  const review = (label) => act((actor) => guardAPI.reviewNote(note.id, actor, label), { success: 'Label saved' });
  const [label, t] = LABELS[note.label] || [note.label, 'muted'];
  return (
    <Box sx={{ p: 2, borderRadius: '12px', bgcolor: tone('info').bg, border: `1px solid ${tone('info').border}` }}>
      <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 1 }}>
        <AutoAwesome sx={{ fontSize: 16, color: fd.info }} />
        <Typography variant="subtitle2" sx={{ flex: 1 }}>Claude thinks this is</Typography>
        <Pill name={t}>{label}</Pill>
      </Stack>
      {note.explanation && <Typography variant="body2">{note.explanation}</Typography>}
      {note.evidence && <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.75 }}>{note.evidence}</Typography>}
      <Stack direction="row" spacing={1} alignItems="center" sx={{ mt: 1.5 }}>
        {note.reviewed_label ? (
          <Typography variant="body2" sx={{ flex: 1, color: note.reviewed_label === note.label ? fd.successInk : fd.danger }}>
            {`${note.reviewed_by} ${note.reviewed_label === note.label ? 'agreed' : `said ${LABELS[note.reviewed_label]?.[0] || note.reviewed_label}`}`}
          </Typography>
        ) : (
          <Button size="small" variant="outlined" onClick={() => review(note.label)} sx={{ mr: 'auto' }}>Agree</Button>
        )}
        <TextField select size="small" value="" label={note.reviewed_label ? 'Change label' : 'Something else'}
          onChange={(e) => review(e.target.value)} sx={{ minWidth: 170 }}>
          {Object.entries(LABELS).map(([k, [v]]) => <MenuItem key={k} value={k}>{v}</MenuItem>)}
        </TextField>
      </Stack>
    </Box>
  );
}

function History({ seen, events }) {
  const items = useMemo(() => [
    ...events.map((e) => ({ at: e.at, key: `e${e.id}`, title: `${e.actor} · ${(ACTIONS[e.action] || [e.action])[0].toLowerCase()}`,
      body: e.summary })),
    ...seen.filter((s) => s.guard_run).map((s) => ({ at: s.guard_run.started_at, key: `r${s.run_id}`,
      title: `Seen in run #${s.run_id}`, status: s.guard_run.status })),
  ].sort((a, b) => new Date(b.at) - new Date(a.at)), [seen, events]);
  if (!items.length) return <Typography variant="body2" color="text.secondary">No history yet</Typography>;
  return items.map((i) => (
    <Stack key={i.key} direction="row" spacing={1.5} sx={{ py: 0.9, borderTop: `1px solid ${fd.borderSoft}` }}>
      <Box sx={{ width: 96, flexShrink: 0 }}>
        <Typography variant="caption" sx={{ color: fd.mutedFg, display: 'block' }}>{dayLabel(i.at)}</Typography>
        <Mono sx={{ fontSize: 11.5, color: fd.subtle }}>{wib(i.at)}</Mono>
      </Box>
      <Box sx={{ minWidth: 0 }}>
        <Stack direction="row" spacing={1} alignItems="center">
          <Typography variant="body2" sx={{ fontWeight: 500 }}>{i.title}</Typography>
          {i.status && <StatusBadge status={i.status} />}
        </Stack>
        {i.body && <Typography variant="caption" color="text.secondary">{i.body}</Typography>}
      </Box>
    </Stack>
  ));
}

export default function FindingDrawer({ fp, onClose, onMarkExpected }) {
  const bulk = useBulk();
  const [note, setNote] = useState('');
  const [snoozing, setSnoozing] = useState(false);
  useEffect(() => setNote(''), [fp]);
  const { data, isLoading, error, refetch } = useQuery(['guard', 'finding', fp], () => guardAPI.finding(fp),
    { enabled: !!fp });
  const f = data?.finding;
  const s = f && stateOf(f);
  const run = (action, extra) => bulk(action, [fp], extra).then((r) => r && setNote(''));

  return (
    <Drawer anchor="right" open={!!fp} onClose={onClose} PaperProps={{ sx: { width: { xs: '100%', md: 600 } } }}
      ModalProps={{ keepMounted: false }}>
      <Stack direction="row" alignItems="center" spacing={1} sx={{ px: 3, py: 1.5, borderBottom: `1px solid ${fd.borderSoft}` }}>
        {f && <StatusBadge status={f.severity} />}
        {f && <StateChip finding={f} />}
        <Mono sx={{ flex: 1, fontSize: 12.5, color: fd.mutedFg, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          {f && `${f.target} / ${f.check_name}`}
        </Mono>
        <IconButton onClick={onClose}><Close /></IconButton>
      </Stack>
      <Box sx={{ p: 3, overflow: 'auto', flex: 1 }}>
        {error && <ErrorState error={error} onRetry={refetch} what="this finding" />}
        {isLoading && <Stack spacing={1.5}><Skeleton height={32} /><Skeleton height={90} variant="rounded" /><Skeleton height={160} variant="rounded" /></Stack>}
        {f && (
          <Stack spacing={3}>
            <Typography sx={{ fontSize: 16, fontWeight: 500, lineHeight: 1.5 }}>{f.message}</Typography>
            <Box>
              {s !== 'resolved' && (
                <TextField fullWidth size="small" multiline placeholder="Note for acknowledge or resolve (optional)"
                  value={note} onChange={(e) => setNote(e.target.value)} sx={{ mb: 1.25 }} />
              )}
              <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
                {s === 'resolved' || s === 'acknowledged' || s === 'snoozed' ? (
                  <Button variant="outlined" size="small" onClick={() => run('reopen')}>Reopen</Button>
                ) : null}
                {s !== 'acknowledged' && s !== 'resolved' && (
                  <Button variant="contained" size="small" onClick={() => run('ack', { note })}>Acknowledge</Button>
                )}
                {s !== 'resolved' && (
                  <>
                    <Button variant="outlined" size="small" onClick={() => setSnoozing(true)}>Snooze…</Button>
                    <Button variant="outlined" size="small" onClick={() => run('resolve', { note })}>Resolve</Button>
                  </>
                )}
                <Button variant="text" size="small" onClick={() => onMarkExpected(f)}>Mark expected…</Button>
              </Stack>
            </Box>
            {data.notes[0] && <ClaudeNote note={data.notes[0]} />}
            <Box>
              <Typography variant="overline" color="text.secondary">Details</Typography>
              <Divider sx={{ mb: 1.5 }} />
              <KV rows={[
                ...Object.entries(f.key || {}).map(([k, v]) => [k, <Mono key={k}>{typeof v === 'object' ? JSON.stringify(v) : String(v)}</Mono>]),
                f.period && ['Period', <Mono key="p">{f.period}</Mono>],
                ['First seen', <span key="fs">{fullTime(f.first_seen)} · <RelTime ts={f.first_seen} /></span>],
                ['Last seen', <span key="ls">{fullTime(f.last_seen)} · <RelTime ts={f.last_seen} /></span>],
                f.ack_by && ['Handled by', `${f.ack_by} · ${fullTime(f.ack_at)}${f.ack_note ? ` · ${f.ack_note}` : ''}`],
                s === 'snoozed' && ['Snoozed until', `${fullTime(f.muted_until)} · ${f.snooze_reason || ''}`],
                f.resolved_at && ['Resolved', fullTime(f.resolved_at)],
                ['Fingerprint', <CopyChip key="fp" text={f.fingerprint} label={f.fingerprint.slice(0, 16)} />],
              ]} />
            </Box>
            <Box>
              <Typography variant="overline" color="text.secondary">History</Typography>
              <History seen={data.seen} events={data.events} />
            </Box>
          </Stack>
        )}
      </Box>
      <SnoozeDialog open={snoozing} onClose={() => setSnoozing(false)}
        onConfirm={(days, reason) => run('snooze', { days, note: reason })} />
    </Drawer>
  );
}

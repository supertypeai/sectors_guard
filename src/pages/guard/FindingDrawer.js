import { AutoAwesome, Close } from '@mui/icons-material';
import {
  Box, Button, ButtonBase, Divider, Drawer, IconButton, Link, MenuItem, Skeleton, Stack, TextField, Typography,
} from '@mui/material';
import { useEffect, useMemo, useState } from 'react';
import { useQuery } from 'react-query';
import { fullTime, wib, dayLabel, REPORTED } from '../../guard/format';
import { FixIn } from '../../guard/lineage';
import CorrectionDialog from '../../guard/CorrectionDialog';
import SnoozeDialog from '../../guard/SnoozeDialog';
import useAct, { useBulk } from '../../guard/useAct';
import {
  CopyChip, ErrorState, KV, Mono, Pill, RelTime, ReportedBadge, StateChip, STATES, StatusBadge, stateOf, TargetLabel,
  ViaBadge,
} from '../../guard/ui';
import { guardAPI } from '../../services/api';
import { fd, tone } from '../../theme';
import { ACTIONS } from './Activity';

export const LABELS = { real_error: ['Real error', 'danger'], expected: ['Expected', 'primary', STATES.expected[1]],
  needs_person: ['Needs a person', 'warn'] };

function ClaudeNote({ fp, note }) {
  const act = useAct();
  const review = (label) => act((actor) => guardAPI.reviewNote(fp, actor, label), { success: 'Label saved' });
  const [label, t, icon] = LABELS[note.label] || [note.label, 'muted'];
  return (
    <Box sx={{ p: 2, borderRadius: '12px', bgcolor: tone('primary').bg, border: `1px solid ${tone('primary').border}` }}>
      <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 1 }}>
        <AutoAwesome sx={{ fontSize: 16, color: fd.primary }} />
        <Typography variant="subtitle2" sx={{ flex: 1 }}>Claude thinks this is</Typography>
        <Pill name={t} icon={icon}>{label}</Pill>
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

function History({ events }) {
  const items = useMemo(() => events.map((e) => ({ at: e.at, key: `e${e.id}`, event: e,
    title: `${e.actor} · ${(ACTIONS[e.action] || [e.action])[0].toLowerCase()}`,
    body: e.action === 'comment' ? e.detail?.text : e.action === 'report' ? [e.summary, e.detail?.details].filter(Boolean).join('\n')
      : e.summary })), [events]);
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
          <ViaBadge event={i.event} />
        </Stack>
        {i.body && <Typography variant="caption" color="text.secondary" sx={{ whiteSpace: 'pre-wrap' }}>{i.body}</Typography>}
      </Box>
    </Stack>
  ));
}

function CommentBox({ finding }) {
  const act = useAct();
  const [text, setText] = useState('');
  const [saving, setSaving] = useState(false);
  useEffect(() => setText(''), [finding.fingerprint]);
  const send = async () => {
    setSaving(true);
    const out = await act((actor) => guardAPI.comment({ actor, text: text.trim(), fingerprint: finding.fingerprint }),
      { success: 'Comment added' });
    setSaving(false);
    if (out) setText('');
  };
  return (
    <Stack direction="row" spacing={1} alignItems="flex-start" sx={{ mb: 1 }}>
      <TextField fullWidth size="small" multiline maxRows={6} value={text} onChange={(e) => setText(e.target.value)}
        placeholder="Add context for whoever picks this up next, person or agent"
        onKeyDown={(e) => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey) && text.trim()) send(); }} />
      <Button variant="outlined" size="small" disabled={!text.trim() || saving} onClick={send} sx={{ height: 40 }}>Comment</Button>
    </Stack>
  );
}

const correctionStatus = (c) => {
  if (c.withdrawn_at) return ['Withdrawn', 'muted'];
  if (!c.public) return [c.exported_ref ? 'Hidden · remove it from the merged log by hand' : 'Hidden', 'muted'];
  if (c.market !== 'IDX') return [`${c.market} · no public log yet`, 'muted'];
  return c.exported_ref ? ['In the treatment-log PR', 'primary'] : ['Goes in next Monday’s PR', 'warn'];
};

function Corrections({ rows }) {
  const act = useAct();
  if (!rows?.length) return null;
  const toggle = (c) => act((actor) => guardAPI.updateCorrection(c.id, { actor, fields: { public: !c.public } }),
    { success: c.public ? 'Hidden from the public log' : 'Shown on the public log' });
  return (
    <Box>
      <Typography variant="overline" color="text.secondary">Data corrections</Typography>
      {rows.map((c) => {
        const [status, t] = correctionStatus(c);
        return (
          <Box key={c.id} sx={{ py: 1.25, borderTop: `1px solid ${fd.borderSoft}` }}>
            <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 0.5 }}>
              <Typography variant="body2" sx={{ fontWeight: 500, flex: 1, minWidth: 0 }}>{`${c.item} · ${c.particulars}`}</Typography>
              <Pill name={t}>{status}</Pill>
            </Stack>
            <Typography variant="body2"><Mono>{c.pre_value}</Mono>{' → '}<Mono>{c.post_value}</Mono></Typography>
            <Stack direction="row" spacing={1.5} alignItems="center" sx={{ mt: 0.5 }}>
              <Typography variant="caption" color="text.secondary">{`${c.created_by} · ${c.treatment_date}`}</Typography>
              {c.source && <Link href={c.source} target="_blank" rel="noopener noreferrer" variant="caption">Source</Link>}
              {c.exported_ref && <Link href={c.exported_ref} target="_blank" rel="noopener noreferrer" variant="caption">Pull request</Link>}
              {!c.withdrawn_at && (
                <Button size="small" variant="text" onClick={() => toggle(c)} sx={{ ml: 'auto !important' }}>
                  {c.public ? 'Hide from public log' : 'Show on public log'}
                </Button>
              )}
            </Stack>
          </Box>
        );
      })}
    </Box>
  );
}

function Related({ rows, onOpen }) {
  if (!rows?.length) return null;
  return (
    <Box>
      <Typography variant="overline" color="text.secondary">{`Same symbol · ${rows.length} active`}</Typography>
      {rows.map((r) => (
        <ButtonBase key={r.fingerprint} onClick={() => onOpen(r.fingerprint)} sx={{ display: 'flex', width: '100%', gap: 1.25,
          justifyContent: 'flex-start', textAlign: 'left', py: 0.9, borderTop: `1px solid ${fd.borderSoft}`,
          '&:hover': { bgcolor: fd.bg } }}>
          <StatusBadge status={r.severity} />
          <TargetLabel target={r.target} check={r.check_name} sx={{ flexShrink: 0, color: fd.mutedFg }} />
          <Typography variant="body2" noWrap sx={{ minWidth: 0 }}>{r.message}</Typography>
        </ButtonBase>
      ))}
    </Box>
  );
}

export default function FindingDrawer({ fp, onClose, onMarkExpected, onOpen }) {
  const bulk = useBulk();
  const [note, setNote] = useState('');
  const [snoozing, setSnoozing] = useState(false);
  const [correcting, setCorrecting] = useState(false);
  useEffect(() => setNote(''), [fp]);
  const { data, isLoading, error, refetch } = useQuery(['guard', 'finding', fp], () => guardAPI.finding(fp),
    { enabled: !!fp });
  const f = data?.finding;
  const s = f && stateOf(f);
  const run = (action, extra) => bulk(action, [fp], extra).then((r) => r && setNote(''));

  return (
    <Drawer anchor="right" open={!!fp} onClose={onClose} PaperProps={{ sx: { width: { xs: '100%', md: 600 } } }}
      ModalProps={{ keepMounted: false }} data-keys="">
      <Stack direction="row" alignItems="center" spacing={1} sx={{ px: 3, py: 1.5, borderBottom: `1px solid ${fd.borderSoft}` }}>
        {f && <StatusBadge status={f.severity} />}
        {f && <StateChip finding={f} />}
        <Box sx={{ flex: 1, minWidth: 0, display: 'flex', alignItems: 'center', gap: 1 }}>
          {f && (f.check_name === REPORTED ? <><TargetLabel target={f.target} /><ReportedBadge /></>
            : <TargetLabel target={f.target} check={f.check_name} />)}
        </Box>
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
                    <Button variant="outlined" size="small" onClick={() => setCorrecting(true)}>Resolve with correction…</Button>
                  </>
                )}
                {onMarkExpected && <Button variant="text" size="small" onClick={() => onMarkExpected(f)}>Mark expected…</Button>}
              </Stack>
            </Box>
            <FixIn source={f.source} />
            {f.review && <ClaudeNote fp={f.fingerprint} note={f.review} />}
            <Box>
              <Typography variant="overline" color="text.secondary">Details</Typography>
              <Divider sx={{ mb: 1.5 }} />
              <KV rows={[
                ...Object.entries(f.key || {}).map(([k, v]) => [k, <Mono key={k}>{typeof v === 'object' ? JSON.stringify(v) : String(v)}</Mono>]),
                f.period && ['Period', <Mono key="p">{f.period}</Mono>],
                ['First seen', <span key="fs">{fullTime(f.first_seen)} · <RelTime ts={f.first_seen} /></span>],
                ['Last seen', <span key="ls">{fullTime(f.last_seen)} · <RelTime ts={f.last_seen} /></span>],
                f.check_name !== REPORTED && ['Seen in', `${f.seen_count} ${f.seen_count === 1 ? 'run' : 'runs'}`],
                f.ack_by && ['Handled by', `${f.ack_by} · ${fullTime(f.ack_at)}${f.ack_note ? ` · ${f.ack_note}` : ''}`],
                s === 'snoozed' && ['Snoozed until', `${fullTime(f.muted_until)} · ${f.snooze_reason || ''}`],
                f.resolved_at && ['Resolved', fullTime(f.resolved_at)],
                ['Fingerprint', <CopyChip key="fp" text={f.fingerprint} label={f.fingerprint.slice(0, 16)} />],
              ]} />
            </Box>
            <Corrections rows={data.corrections} />
            <Related rows={data.related} onOpen={onOpen} />
            <Box>
              <Typography variant="overline" color="text.secondary">History and comments</Typography>
              <CommentBox finding={f} />
              <History events={data.events} />
            </Box>
          </Stack>
        )}
      </Box>
      <SnoozeDialog open={snoozing} onClose={() => setSnoozing(false)}
        onConfirm={(days, reason) => run('snooze', { days, note: reason })} />
      <CorrectionDialog open={correcting} finding={f} onClose={() => setCorrecting(false)}
        onConfirm={(correction) => run('resolve', { note, correction })} />
    </Drawer>
  );
}

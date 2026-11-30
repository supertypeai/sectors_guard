import { Add, Close, DeleteOutline } from '@mui/icons-material';
import {
  Box, Button, ButtonBase, Drawer, IconButton, MenuItem, Stack, TextField, Typography,
} from '@mui/material';
import { useEffect, useMemo, useState } from 'react';
import { useQuery } from 'react-query';
import { guardAPI } from '../services/api';
import { fd, tone } from '../theme';
import { dayKey, plural } from './format';
import { useDebounced, useManifest } from './queries';
import { chipSx } from './ui';
import useAct from './useAct';

export const KEY_FIELDS = ['symbol', 'ticker', 'record_id', 'older_record_id', 'rpc_function', 'function_name', 'field',
  'columns', 'id', 'sector', 'sub_sector', 'metric_key'];
const MONTHS = [3, 6, 12];

const plusMonths = (n) => {
  const d = new Date();
  d.setMonth(d.getMonth() + n);
  return dayKey(d);
};

const pairsOf = (match) => Object.entries(match || {})
  .filter(([k, v]) => KEY_FIELDS.includes(k) && v != null && typeof v !== 'object')
  .map(([k, v]) => ({ k, v: String(v) }));

const NUMERIC = ['record_id', 'older_record_id', 'id'];
const valueOf = (k, raw) => (NUMERIC.includes(k) && /^\d+$/.test(raw) ? Number(raw) : raw);

export default function ExceptionDrawer({ open, initial, onClose }) {
  const manifest = useManifest(open);
  const act = useAct();
  const [target, setTarget] = useState('');
  const [check, setCheck] = useState('');
  const [pairs, setPairs] = useState([]);
  const [reason, setReason] = useState('');
  const [expires, setExpires] = useState(plusMonths(3));
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setTarget(initial?.target || '');
    setCheck(initial?.check || '');
    const p = pairsOf(initial?.match);
    setPairs(p.length ? p : [{ k: 'symbol', v: '' }]);
    setReason('');
    setExpires(plusMonths(3));
  }, [open, initial]);

  const targets = manifest.data?.targets || [];
  const checks = targets.find((t) => t.name === target)?.checks || [];
  const match = useMemo(() => Object.fromEntries(pairs.filter((p) => p.v.trim()).map((p) => [p.k, valueOf(p.k, p.v.trim())])),
    [pairs]);
  const matchJson = useDebounced(JSON.stringify(match), 350);
  const ready = target && check && Object.keys(match).length > 0;
  const preview = useQuery(['guard', 'exception-preview', target, check, matchJson],
    () => guardAPI.previewException({ target, check, match: matchJson }),
    { enabled: open && !!target && !!check && matchJson !== '{}', keepPreviousData: true });

  const set = (i, patch) => setPairs(pairs.map((p, j) => (i === j ? { ...p, ...patch } : p)));
  const save = async () => {
    setSaving(true);
    const out = await act((actor) => guardAPI.addException({ actor, target, check, match, reason, expires }), {
      success: 'Exception added',
      undo: (row) => async (actor) => { await guardAPI.deleteException(row.id, actor); return 'Exception removed'; },
    });
    setSaving(false);
    if (out) onClose();
  };
  const today = dayKey(Date.now());

  return (
    <Drawer anchor="right" open={open} onClose={onClose} PaperProps={{ sx: { width: { xs: '100%', sm: 480 } } }}>
      <Stack direction="row" alignItems="center" sx={{ px: 3, py: 2, borderBottom: `1px solid ${fd.borderSoft}` }}>
        <Box sx={{ flex: 1 }}>
          <Typography variant="h3">Mark as expected</Typography>
          <Typography variant="body2" color="text.secondary">
            Matching findings are not reported until the end date.
          </Typography>
        </Box>
        <IconButton onClick={onClose}><Close /></IconButton>
      </Stack>
      <Stack spacing={2.5} sx={{ p: 3, flex: 1, overflow: 'auto' }}>
        <Stack direction="row" spacing={1.5}>
          <TextField select fullWidth size="small" label="Target" value={target}
            onChange={(e) => { setTarget(e.target.value); setCheck(''); }}>
            {targets.map((t) => <MenuItem key={t.name} value={t.name} sx={{ fontFamily: fd.mono }}>{t.name}</MenuItem>)}
          </TextField>
          <TextField select fullWidth size="small" label="Check" value={check} disabled={!target}
            onChange={(e) => setCheck(e.target.value)}>
            {checks.map((c) => <MenuItem key={c.name} value={c.name} sx={{ fontFamily: fd.mono }}>{c.name}</MenuItem>)}
          </TextField>
        </Stack>
        <Box>
          <Typography variant="subtitle2" sx={{ mb: 1 }}>Applies to findings where</Typography>
          <Stack spacing={1}>
            {pairs.map((p, i) => (
              <Stack key={i} direction="row" spacing={1} alignItems="center">
                <TextField select size="small" value={p.k} onChange={(e) => set(i, { k: e.target.value })} sx={{ width: 160 }}>
                  {KEY_FIELDS.map((k) => (
                    <MenuItem key={k} value={k} disabled={k !== p.k && pairs.some((x) => x.k === k)}>{k}</MenuItem>
                  ))}
                </TextField>
                <Typography variant="body2" color="text.secondary">is</Typography>
                <TextField size="small" fullWidth value={p.v} onChange={(e) => set(i, { v: e.target.value })}
                  InputProps={{ sx: { fontFamily: fd.mono } }} />
                <IconButton size="small" disabled={pairs.length === 1} onClick={() => setPairs(pairs.filter((_, j) => j !== i))}>
                  <DeleteOutline fontSize="small" />
                </IconButton>
              </Stack>
            ))}
          </Stack>
          {pairs.length < KEY_FIELDS.length && (
            <Button size="small" variant="text" startIcon={<Add />} sx={{ mt: 1 }}
              onClick={() => setPairs([...pairs, { k: KEY_FIELDS.find((k) => !pairs.some((x) => x.k === k)), v: '' }])}>
              Add condition
            </Button>
          )}
        </Box>
        <TextField label="Why is this expected?" required multiline minRows={3} size="small" value={reason}
          onChange={(e) => setReason(e.target.value)} placeholder="e.g. negative debt confirmed against the filing" />
        <Box>
          <Typography variant="subtitle2" sx={{ mb: 1 }}>Ends</Typography>
          <Stack direction="row" spacing={0.75} alignItems="center">
            {MONTHS.map((m) => (
              <ButtonBase key={m} onClick={() => setExpires(plusMonths(m))}
                sx={{ ...chipSx(expires === plusMonths(m)), borderStyle: 'solid' }}>{`${m} months`}</ButtonBase>
            ))}
            <TextField type="date" size="small" value={expires} onChange={(e) => setExpires(e.target.value)}
              inputProps={{ min: today }} sx={{ width: 170 }} />
          </Stack>
        </Box>
        {ready && (
          <Box sx={{ p: 1.5, borderRadius: '8px', bgcolor: tone('primary').bg, border: `1px solid ${tone('primary').border}` }}>
            <Typography variant="body2" sx={{ color: fd.primary }}>
              {preview.isError ? 'Could not preview the effect'
                : preview.data ? `Hides ${plural(preview.data.count, 'open finding')} now` : 'Checking…'}
            </Typography>
          </Box>
        )}
      </Stack>
      <Stack direction="row" spacing={1} justifyContent="flex-end" sx={{ px: 3, py: 2, borderTop: `1px solid ${fd.borderSoft}` }}>
        <Button variant="text" onClick={onClose}>Cancel</Button>
        <Button variant="contained" disabled={!ready || !reason.trim() || !expires || expires <= today || saving} onClick={save}>
          {saving ? 'Saving…' : 'Add exception'}
        </Button>
      </Stack>
    </Drawer>
  );
}

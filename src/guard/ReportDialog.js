import {
  Button, Dialog, DialogActions, DialogContent, DialogTitle, MenuItem, Stack, TextField, ToggleButton,
  ToggleButtonGroup, Typography,
} from '@mui/material';
import { useEffect, useState } from 'react';
import { guardAPI } from '../services/api';
import { fd } from '../theme';
import { REPORTED_PATH } from './CommandPalette';
import { useManifest } from './queries';
import { useGuardStore } from './store';
import useAct from './useAct';
import useGo from './useGo';

const GENERAL = 'general';
const blank = (target = GENERAL) => ({ target, message: '', severity: 'WARN', symbol: '', period: '', details: '' });

export default function ReportDialog() {
  const reporting = useGuardStore((s) => s.reporting);
  const setReporting = useGuardStore((s) => s.setReporting);
  const manifest = useManifest(!!reporting);
  const act = useAct();
  const go = useGo();
  const [form, setForm] = useState(blank());
  const [saving, setSaving] = useState(false);
  useEffect(() => { if (reporting) setForm(blank(reporting.target)); }, [reporting]);
  const set = (patch) => setForm((f) => ({ ...f, ...patch }));
  const close = () => setReporting(null);

  const submit = async (e) => {
    e.preventDefault();
    setSaving(true);
    const out = await act((actor) => guardAPI.report({
      actor, target: form.target, message: form.message, severity: form.severity, details: form.details,
      key: form.symbol.trim() ? { symbol: form.symbol.trim().toUpperCase() } : {}, period: form.period.trim() || null,
    }), { success: (r) => (r.created ? 'Issue reported' : 'Already reported. Your details were added as a comment') });
    setSaving(false);
    if (out) {
      close();
      go(`${REPORTED_PATH}&box=all&fp=${out.fingerprint}`);
    }
  };

  return (
    <Dialog open={!!reporting} onClose={close} maxWidth="sm" fullWidth PaperProps={{ component: 'form', onSubmit: submit }}>
      <DialogTitle sx={{ fontSize: 16, fontWeight: 600, pb: 0.5 }}>Report an issue</DialogTitle>
      <DialogContent>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
          For a data problem no check caught. It goes to Findings › Reported and stays there until someone closes it.
        </Typography>
        <Stack spacing={2}>
          <Stack direction="row" spacing={1.5}>
            <TextField select size="small" label="Where" value={form.target} onChange={(e) => set({ target: e.target.value })}
              sx={{ flex: 1 }}>
              <MenuItem value={GENERAL}>General / not sure</MenuItem>
              {(manifest.data?.targets || []).map((t) => (
                <MenuItem key={t.name} value={t.name} sx={{ fontFamily: fd.mono }}>{t.name}</MenuItem>
              ))}
            </TextField>
            <ToggleButtonGroup size="small" exclusive value={form.severity} onChange={(_, v) => v && set({ severity: v })}>
              {['FAIL', 'WARN', 'INFO'].map((s) => <ToggleButton key={s} value={s} sx={{ px: 1.5, fontSize: 12 }}>{s}</ToggleButton>)}
            </ToggleButtonGroup>
          </Stack>
          <TextField autoFocus required size="small" label="What is wrong" value={form.message}
            onChange={(e) => set({ message: e.target.value })} placeholder="e.g. BBCA.JK volume is 10x too high on 25 Nov" />
          <Stack direction="row" spacing={1.5}>
            <TextField size="small" label="Symbol (optional)" value={form.symbol} onChange={(e) => set({ symbol: e.target.value })}
              placeholder="BBCA.JK" sx={{ flex: 1 }} InputProps={{ sx: { fontFamily: fd.mono } }} />
            <TextField size="small" label="Date or period (optional)" value={form.period}
              onChange={(e) => set({ period: e.target.value })} placeholder="2026-11-25" sx={{ flex: 1 }} />
          </Stack>
          <TextField size="small" label="Details and evidence" multiline minRows={3} value={form.details}
            onChange={(e) => set({ details: e.target.value })} placeholder="Where you saw it, what it should be, links" />
        </Stack>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button variant="text" onClick={close}>Cancel</Button>
        <Button type="submit" variant="contained" disabled={!form.message.trim() || saving}>
          {saving ? 'Reporting…' : 'Report issue'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

import {
  Button, ButtonBase, Dialog, DialogActions, DialogContent, DialogTitle, Stack, TextField, Typography,
} from '@mui/material';
import { useEffect, useState } from 'react';
import { fd } from '../theme';
import { dateLabel, plural } from './format';
import { chipSx } from './ui';

const DAYS = [1, 3, 7, 14, 30];

export default function SnoozeDialog({ open, count = 1, onClose, onConfirm }) {
  const [days, setDays] = useState(7);
  const [reason, setReason] = useState('');
  useEffect(() => { if (open) { setDays(7); setReason(''); } }, [open]);
  const submit = (e) => {
    e.preventDefault();
    if (!reason.trim()) return;
    onConfirm(days, reason.trim());
    onClose();
  };
  return (
    <Dialog open={open} onClose={onClose} maxWidth="xs" fullWidth PaperProps={{ component: 'form', onSubmit: submit }}>
      <DialogTitle sx={{ fontSize: 16, fontWeight: 600, pb: 0.5 }}>{`Snooze ${plural(count, 'finding')}`}</DialogTitle>
      <DialogContent>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>
          Hidden from Needs attention until the date below. It comes back on its own if it is still failing.
        </Typography>
        <Stack direction="row" spacing={0.75} sx={{ mb: 1 }}>
          {DAYS.map((d) => (
            <ButtonBase key={d} onClick={() => setDays(d)} sx={{ ...chipSx(days === d), borderStyle: 'solid' }}>
              {d === 1 ? '1 day' : `${d} days`}
            </ButtonBase>
          ))}
        </Stack>
        <Typography variant="caption" sx={{ color: fd.subtle, display: 'block', mb: 2 }}>
          {`Until ${dateLabel(Date.now() + days * 86400000)}`}
        </Typography>
        <TextField autoFocus fullWidth size="small" label="Reason" required value={reason} multiline minRows={2}
          placeholder="e.g. vendor publishes late this quarter" onChange={(e) => setReason(e.target.value)} />
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button variant="text" onClick={onClose}>Cancel</Button>
        <Button type="submit" variant="contained" disabled={!reason.trim()}>Snooze</Button>
      </DialogActions>
    </Dialog>
  );
}

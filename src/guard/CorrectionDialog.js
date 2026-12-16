import {
  Button, Checkbox, Dialog, DialogActions, DialogContent, DialogTitle, FormControlLabel, MenuItem, Stack, TextField,
  Typography,
} from '@mui/material';
import { useEffect, useState } from 'react';
import { dayKey, GENERAL } from './format';
import { useManifest } from './queries';

const isLink = (s) => !s.trim() || /^https?:\/\/\S+$/i.test(s.trim());

const blank = (target, meta) => ({
  item: meta?.default_item?.[target] || 'Other', particulars: '', pre_value: '', post_value: '', source: '',
  treatment_date: dayKey(Date.now()), public: true, market: '',
});

const ready = (c) => c.particulars.trim() && c.pre_value.trim() && c.post_value.trim()
  && isLink(c.source) && c.treatment_date && c.treatment_date <= dayKey(Date.now());

function Fields({ value, onChange, meta, showMarket }) {
  const set = (k) => (e) => onChange({ ...value, [k]: k === 'public' ? e.target.checked : e.target.value });
  return (
    <Stack spacing={1.75}>
      <Stack direction="row" spacing={1.25}>
        <TextField select size="small" label="Item" value={value.item} onChange={set('item')} sx={{ flex: 1 }}>
          {(meta?.items || [value.item]).map((i) => <MenuItem key={i} value={i}>{i}</MenuItem>)}
        </TextField>
        {showMarket && (
          <TextField select size="small" label="Market" value={value.market || 'IDX'} onChange={set('market')} sx={{ width: 110 }}>
            {(meta?.markets || ['IDX']).map((m) => <MenuItem key={m} value={m}>{m}</MenuItem>)}
          </TextField>
        )}
        <TextField size="small" type="date" label="Corrected on" value={value.treatment_date} onChange={set('treatment_date')}
          InputLabelProps={{ shrink: true }} inputProps={{ max: dayKey(Date.now()) }} sx={{ width: 170 }} />
      </Stack>
      <TextField size="small" label="What was wrong" required value={value.particulars} onChange={set('particulars')}
        placeholder="e.g. Transaction duplicated" inputProps={{ maxLength: 300 }} />
      <Stack direction="row" spacing={1.25}>
        <TextField fullWidth size="small" label="Before" required value={value.pre_value} onChange={set('pre_value')}
          placeholder="3 transactions" inputProps={{ maxLength: 300 }} />
        <TextField fullWidth size="small" label="After" required value={value.post_value} onChange={set('post_value')}
          placeholder="1 transaction" inputProps={{ maxLength: 300 }} />
      </Stack>
      <TextField size="small" label="Source link" value={value.source} onChange={set('source')}
        error={!isLink(value.source)} helperText={isLink(value.source) ? 'The filing or page that shows the right value' : 'Use an http(s) link'}
        placeholder="https://www.idx.co.id/…" />
      <FormControlLabel control={<Checkbox size="small" checked={value.public} onChange={set('public')} />}
        label={<Typography variant="body2">Show on the public treatment log</Typography>} />
    </Stack>
  );
}

export default function CorrectionDialog({ open, finding, onClose, onConfirm }) {
  const meta = useManifest(open).data?.corrections;
  const target = finding?.target;
  const [value, setValue] = useState(() => blank(target, meta));
  useEffect(() => { if (open) setValue(blank(target, meta)); }, [open, target, meta]);
  const submit = (e) => {
    e.preventDefault();
    if (!ready(value)) return;
    const { market, ...rest } = value;
    onConfirm({ ...rest, ...(market && { market }) });
    onClose();
  };
  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth PaperProps={{ component: 'form', onSubmit: submit }}>
      <DialogTitle sx={{ fontSize: 16, fontWeight: 600, pb: 0.5 }}>Resolve with a data correction</DialogTitle>
      <DialogContent>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
          Public corrections go into the weekly treatment-log pull request for sectors.app. Leave out names of people.
        </Typography>
        <Fields value={value} onChange={setValue} meta={meta} showMarket={target === GENERAL} />
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button variant="text" onClick={onClose}>Cancel</Button>
        <Button type="submit" variant="contained" disabled={!ready(value)}>Resolve</Button>
      </DialogActions>
    </Dialog>
  );
}

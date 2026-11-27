import { Add, Check, Close, ContentCopy, ErrorOutline, FilterAltOff, Search } from '@mui/icons-material';
import {
  Box, Button, ButtonBase, Checkbox, Dialog, DialogActions, DialogContent, DialogTitle, IconButton, InputAdornment,
  MenuItem, Pagination, Popover, Select, Skeleton, Stack, TextField, Tooltip, Typography,
} from '@mui/material';
import { forwardRef, useMemo, useState } from 'react';
import { fd, tone } from '../theme';
import { errorText, fullTime, isSnoozed, relTime } from './format';

const STATUS_TONE = { FAIL: 'danger', WARN: 'warn', INFO: 'info', PASS: 'success', ERROR: 'destructive',
  NO_DATA: 'muted', SKIPPED: 'muted' };
const STATE_TONE = { open: 'danger', regressed: 'danger', acknowledged: 'primary', snoozed: 'warn', resolved: 'success' };
const STATE_LABEL = { open: 'Open', regressed: 'Regressed', acknowledged: 'Acknowledged', snoozed: 'Snoozed',
  resolved: 'Resolved' };

export function Pill({ name, children, dot = true, sx }) {
  const t = tone(name);
  return (
    <Box component="span" sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.6, px: 0.9, height: 22,
      borderRadius: '6px', bgcolor: t.bg, color: t.fg, fontSize: 11.5, fontWeight: 700, whiteSpace: 'nowrap',
      letterSpacing: 0.2, ...sx }}>
      {dot && <Box component="span" sx={{ width: 6, height: 6, borderRadius: '50%', bgcolor: t.fg }} />}
      {children}
    </Box>
  );
}

export const StatusBadge = ({ status }) => (
  <Pill name={STATUS_TONE[status] || 'muted'}>{status === 'NO_DATA' ? 'NO DATA' : status}</Pill>
);

export const stateOf = (f) => (f.state !== 'resolved' && isSnoozed(f) ? 'snoozed' : f.state);

export const StateChip = ({ finding }) => {
  const s = stateOf(finding);
  return <Pill name={STATE_TONE[s]} dot={false} sx={{ bgcolor: 'transparent', border: `1px solid ${tone(STATE_TONE[s]).border}` }}>{STATE_LABEL[s]}</Pill>;
};

export const ViaBadge = ({ event }) => (event?.detail?.via === 'mcp' ? (
  <Pill name="info" dot={false} sx={{ height: 18, fontSize: 10.5, px: 0.6 }}>via Claude</Pill>
) : null);

export const Mono = ({ children, sx }) => (
  <Box component="span" sx={{ fontFamily: fd.mono, fontSize: '0.95em', ...sx }}>{children}</Box>
);

export const Kbd = ({ children }) => (
  <Box component="kbd" sx={{ px: 0.6, py: 0.1, border: `1px solid ${fd.border}`, borderRadius: '4px', bgcolor: fd.bg,
    fontFamily: fd.mono, fontSize: 11, color: fd.mutedFg, lineHeight: 1.5 }}>{children}</Box>
);

export const RelTime = ({ ts, sx }) => (ts ? (
  <Tooltip title={fullTime(ts)}><Box component="span" sx={{ whiteSpace: 'nowrap', ...sx }}>{relTime(ts)}</Box></Tooltip>
) : null);

export function PageHeader({ title, subtitle, actions }) {
  return (
    <Stack direction="row" alignItems="flex-start" spacing={2} sx={{ mb: 2.5 }}>
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Typography variant="h1">{title}</Typography>
        {subtitle && <Typography variant="body2" color="text.secondary" sx={{ mt: 0.25 }}>{subtitle}</Typography>}
      </Box>
      {actions && <Stack direction="row" spacing={1} alignItems="center">{actions}</Stack>}
    </Stack>
  );
}

export const SearchField = forwardRef(({ value, onChange, placeholder, width = 280, hint = '/' }, ref) => (
  <TextField inputRef={ref} size="small" value={value} placeholder={placeholder}
    onChange={(e) => onChange(e.target.value)} onKeyDown={(e) => e.key === 'Escape' && e.target.blur()}
    sx={{ width }}
    InputProps={{
      startAdornment: <InputAdornment position="start"><Search sx={{ fontSize: 16, color: fd.subtle }} /></InputAdornment>,
      endAdornment: hint && !value ? <InputAdornment position="end"><Kbd>{hint}</Kbd></InputAdornment>
        : value ? <IconButton size="small" onClick={() => onChange('')}><Close sx={{ fontSize: 14 }} /></IconButton> : null,
    }} />
));

export const chipSx = (on) => ({
  height: 32, px: 1.25, gap: 0.75, borderRadius: '8px', fontSize: 12.5, fontWeight: 500, whiteSpace: 'nowrap',
  border: `1px ${on ? 'solid' : 'dashed'} ${on ? fd.primary : fd.border}`,
  bgcolor: on ? fd.accent : fd.card, color: on ? fd.primary : fd.mutedFg,
  '&:hover': { bgcolor: on ? fd.accent : fd.bg },
});

export function FilterMenu({ label, options, value, onChange, single = false, searchable }) {
  const [anchor, setAnchor] = useState(null);
  const [find, setFind] = useState('');
  const shown = useMemo(() => options.filter((o) => (o.label || o.value).toLowerCase().includes(find.toLowerCase())),
    [options, find]);
  const on = value.length > 0;
  const names = value.map((v) => options.find((o) => o.value === v)?.label || v);
  const toggle = (v) => {
    if (single) { onChange(value[0] === v ? [] : [v]); setAnchor(null); return; }
    onChange(value.includes(v) ? value.filter((x) => x !== v) : [...value, v]);
  };
  const shownValues = shown.map((o) => o.value);
  const allOn = shownValues.length > 0 && shownValues.every((v) => value.includes(v));
  const someOn = shownValues.some((v) => value.includes(v));
  return (
    <>
      <ButtonBase onClick={(e) => setAnchor(e.currentTarget)} sx={chipSx(on)}>
        {on ? <Close sx={{ fontSize: 14 }} onClick={(e) => { e.stopPropagation(); onChange([]); }} />
          : <Add sx={{ fontSize: 14 }} />}
        <span>{label}</span>
        {on && (
          <>
            <Box sx={{ width: '1px', height: 14, bgcolor: `${fd.primary}55` }} />
            <Box component="span" sx={{ fontWeight: 600, maxWidth: 180, overflow: 'hidden', textOverflow: 'ellipsis' }}>
              {names.length > 2 ? `${names[0]} +${names.length - 1}` : names.join(', ')}
            </Box>
          </>
        )}
      </ButtonBase>
      <Popover open={!!anchor} anchorEl={anchor} onClose={() => { setAnchor(null); setFind(''); }}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'left' }} PaperProps={{ elevation: 8, sx: { width: 300, mt: 0.75 } }}>
        {(searchable ?? options.length > 7) && (
          <Box sx={{ p: 1, borderBottom: `1px solid ${fd.borderSoft}` }}>
            <TextField autoFocus fullWidth size="small" placeholder={`Find ${label.toLowerCase()}…`} value={find}
              onChange={(e) => setFind(e.target.value)} />
          </Box>
        )}
        {!single && shown.length > 1 && (
          <MenuItem onClick={() => onChange(allOn ? value.filter((v) => !shownValues.includes(v))
            : [...new Set([...value, ...shownValues])])} sx={{ borderBottom: `1px solid ${fd.borderSoft}` }}>
            <Checkbox checked={allOn} indeterminate={!allOn && someOn} sx={{ p: 0, mr: 1.25 }} />
            <Typography variant="body2" fontWeight={500}>{find ? `Select all ${shown.length} matches` : 'Select all'}</Typography>
          </MenuItem>
        )}
        <Box sx={{ maxHeight: 320, overflow: 'auto' }}>
          {shown.map((o) => (
            <MenuItem key={o.value} onClick={() => toggle(o.value)} selected={single && value[0] === o.value}>
              {!single && <Checkbox checked={value.includes(o.value)} sx={{ p: 0, mr: 1.25 }} />}
              <Typography variant="body2" sx={{ flex: 1, fontFamily: o.mono ? fd.mono : undefined,
                color: o.count === 0 ? fd.subtle : undefined }} noWrap>{o.label || o.value}</Typography>
              {o.count != null && <Mono sx={{ fontSize: 12, color: fd.mutedFg, ml: 1 }}>{o.count}</Mono>}
            </MenuItem>
          ))}
          {!shown.length && <Typography variant="body2" color="text.secondary" sx={{ p: 2 }}>No matches</Typography>}
        </Box>
        <Stack direction="row" alignItems="center" sx={{ px: 1.5, py: 1, borderTop: `1px solid ${fd.borderSoft}` }}>
          <Button size="small" variant="text" disabled={!on} onClick={() => onChange([])}
            sx={{ color: fd.primary, px: 0.5, minWidth: 0 }}>Clear</Button>
          {options.some((o) => o.count != null) && (
            <Typography variant="caption" sx={{ ml: 'auto', color: fd.subtle }}>Counts reflect the current view</Typography>
          )}
        </Stack>
      </Popover>
    </>
  );
}

export function Pager({ total, limit, offset, onChange, sizes = [25, 50, 100], noun = 'rows' }) {
  if (!total) return null;
  const page = Math.floor(offset / limit) + 1;
  const pages = Math.max(1, Math.ceil(total / limit));
  return (
    <Stack direction="row" alignItems="center" spacing={1.5} sx={{ mt: 1.5 }}>
      <Typography variant="body2" color="text.secondary" sx={{ flex: 1 }}>
        {`${(offset + 1).toLocaleString()}–${Math.min(offset + limit, total).toLocaleString()} of ${total.toLocaleString()} ${noun}`}
      </Typography>
      <Select size="small" value={limit} onChange={(e) => onChange({ limit: e.target.value, offset: 0 })}
        sx={{ fontSize: 12.5, '& .MuiSelect-select': { py: 0.6 } }}>
        {sizes.map((s) => <MenuItem key={s} value={s}>{`${s} per page`}</MenuItem>)}
      </Select>
      {pages > 1 && (
        <Pagination count={pages} page={page} shape="rounded" size="small" siblingCount={1}
          onChange={(_, p) => onChange({ limit, offset: (p - 1) * limit })}
          sx={{ '& .Mui-selected': { bgcolor: `${fd.primary} !important`, color: '#fff' },
            '& .MuiPaginationItem-root': { border: `1px solid ${fd.border}`, fontSize: 12.5 },
            '& .MuiPaginationItem-ellipsis': { border: 'none' } }} />
      )}
    </Stack>
  );
}

export function EmptyState({ icon, title, body, actions, tone: t = 'success' }) {
  const c = tone(t);
  return (
    <Stack alignItems="center" justifyContent="center" spacing={1} sx={{ py: 7, px: 3, textAlign: 'center' }}>
      <Box sx={{ width: 44, height: 44, borderRadius: '50%', bgcolor: c.bg, color: c.fg, display: 'grid',
        placeItems: 'center' }}>{icon || <Check fontSize="small" />}</Box>
      <Typography variant="h3">{title}</Typography>
      {body && <Typography variant="body2" color="text.secondary">{body}</Typography>}
      {actions && <Stack direction="row" spacing={1} sx={{ pt: 1 }}>{actions}</Stack>}
    </Stack>
  );
}

export const NoMatches = ({ onClear, what = 'rows' }) => (
  <EmptyState tone="muted" icon={<FilterAltOff fontSize="small" />} title={`No ${what} match these filters`}
    actions={onClear && <Button variant="outlined" size="small" onClick={onClear}>Clear filters</Button>} />
);

export function ErrorState({ error, onRetry, what = 'data' }) {
  return (
    <Box sx={{ p: 2, borderRadius: '12px', bgcolor: tone('danger').bg, border: `1px solid ${tone('danger').border}` }}>
      <Stack direction="row" spacing={1} alignItems="center">
        <ErrorOutline sx={{ fontSize: 18, color: fd.danger }} />
        <Typography variant="subtitle1" sx={{ color: fd.danger }}>{`Could not load ${what}`}</Typography>
      </Stack>
      <Typography variant="body2" sx={{ mt: 0.75 }}>{errorText(error)}</Typography>
      {onRetry && <Button variant="outlined" size="small" sx={{ mt: 1.25 }} onClick={onRetry}>Try again</Button>}
    </Box>
  );
}

export function RowsSkeleton({ rows = 6, cols = [16, 90, 240, 90, 70] }) {
  return (
    <Box>
      {Array.from({ length: rows }, (_, i) => (
        <Stack key={i} direction="row" spacing={2} alignItems="center"
          sx={{ height: 44, px: 2, borderBottom: `1px solid ${fd.borderSoft}` }}>
          {cols.map((w, j) => <Skeleton key={j} variant="rounded" width={i % 2 && j === 2 ? w + 60 : w} height={10} />)}
        </Stack>
      ))}
    </Box>
  );
}

export function Panel({ children, sx, ...rest }) {
  return (
    <Box sx={{ bgcolor: fd.card, border: `1px solid ${fd.borderSoft}`, borderRadius: '12px', overflow: 'hidden', ...sx }}
      {...rest}>{children}</Box>
  );
}

export function ConfirmDialog({ open, title, body, confirm = 'Confirm', danger, onClose, onConfirm }) {
  return (
    <Dialog open={open} onClose={onClose} maxWidth="xs" fullWidth>
      <DialogTitle sx={{ fontSize: 16, fontWeight: 600, pb: 0.5 }}>{title}</DialogTitle>
      {body && <DialogContent><Typography variant="body2" color="text.secondary">{body}</Typography></DialogContent>}
      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button variant="text" onClick={onClose}>Cancel</Button>
        <Button variant="contained" color={danger ? 'error' : 'primary'} onClick={() => { onConfirm(); onClose(); }}>
          {confirm}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

export function CopyChip({ text, label }) {
  const [done, setDone] = useState(false);
  const copy = async () => {
    try { await navigator.clipboard.writeText(text); setDone(true); setTimeout(() => setDone(false), 1500); } catch (_) { /* denied */ }
  };
  return (
    <Tooltip title={done ? 'Copied' : 'Copy'} open={done || undefined}>
      <ButtonBase onClick={copy} sx={{ gap: 0.75, px: 1, py: 0.25, borderRadius: '6px', bgcolor: fd.bg,
        border: `1px solid ${fd.borderSoft}`, fontFamily: fd.mono, fontSize: 12 }}>
        {label || text}
        {done ? <Check sx={{ fontSize: 12, color: fd.success }} /> : <ContentCopy sx={{ fontSize: 12, color: fd.mutedFg }} />}
      </ButtonBase>
    </Tooltip>
  );
}

export function KV({ rows }) {
  return (
    <Box component="dl" sx={{ display: 'grid', gridTemplateColumns: '140px 1fr', rowGap: 1, columnGap: 2, m: 0 }}>
      {rows.filter(Boolean).map(([k, v]) => (
        <Box key={k} sx={{ display: 'contents' }}>
          <Typography component="dt" variant="body2" color="text.secondary">{k}</Typography>
          <Typography component="dd" variant="body2" sx={{ m: 0, minWidth: 0, overflowWrap: 'anywhere' }}>{v}</Typography>
        </Box>
      ))}
    </Box>
  );
}

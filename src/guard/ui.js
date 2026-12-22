import {
  AccountBalanceOutlined, Add, AutoAwesome, BugReportOutlined, CancelOutlined, CategoryOutlined, Check,
  CheckCircleOutline, Close, ContentCopy, DashboardOutlined, ErrorOutline, FactCheckOutlined, FilterAltOff,
  FlagOutlined, HubOutlined, InfoOutlined, RadioButtonUnchecked, RemoveCircleOutline, Replay, Search,
  ShieldOutlined, ShowChart, SkipNext, SnoozeOutlined, VisibilityOutlined, WarningAmberRounded,
} from '@mui/icons-material';
import {
  Box, Button, ButtonBase, Checkbox, Dialog, DialogActions, DialogContent, DialogTitle, IconButton, InputAdornment,
  MenuItem, Pagination, Popover, Select, Skeleton, Stack, TextField, Tooltip, Typography,
} from '@mui/material';
import { forwardRef, useMemo, useState } from 'react';
import { fd, tone } from '../theme';
import { errorText, fullTime, isSnoozed, relTime } from './format';

export const STATUS = {
  FAIL: ['danger', CancelOutlined], WARN: ['warn', WarningAmberRounded], INFO: ['info', InfoOutlined],
  PASS: ['success', CheckCircleOutline], ERROR: ['destructive', BugReportOutlined],
  NO_DATA: ['muted', RemoveCircleOutline], SKIPPED: ['muted', SkipNext],
};

export const STATES = {
  open: ['Open', RadioButtonUnchecked, fd.mutedFg],
  regressed: ['Regressed', Replay, fd.danger],
  acknowledged: ['Acknowledged', VisibilityOutlined, fd.primary],
  snoozed: ['Snoozed', SnoozeOutlined, fd.mutedFg],
  resolved: ['Resolved', CheckCircleOutline, fd.successInk],
  expected: ['Expected', ShieldOutlined, fd.primary],
};

export const GROUPS = {
  prices: ['Prices', ShowChart, ['tier1_prices', 'sgx_prices', 'us_prices', 'idx_trading', 'filings',
    'us_ownership', 'us_trades']],
  completeness: ['Completeness', FactCheckOutlined,
    ['dividends', 'sgx_dividends', 'monthly_loads', 'sgx_loads', 'reporting_cadence', 'us_companies', 'us_macro',
    'us_holdings']],
  stock_page: ['Stock page', DashboardOutlined, ['stock_page', 'sgx_stock_page', 'company_text']],
  financials: ['Financials', AccountBalanceOutlined,
    ['financials_annual', 'financials_quarterly', 'financial_sources', 'website_financials',
    'us_financials', 'us_metrics', 'us_segments', 'us_debt_maturities', 'us_buybacks']],
  pipeline: ['Pipeline', HubOutlined, ['pipeline_health', 'github_actions', 'derived_freshness']],
};
const OTHER = ['Other', CategoryOutlined, []];
const GENERAL = ['General', CategoryOutlined, []];
const GROUP_OF = Object.fromEntries(Object.entries(GROUPS).flatMap(([g, [, , ts]]) => ts.map((t) => [t, g])));
export const groupOf = (target) => GROUP_OF[target] || 'other';
const groupMeta = (target) => (target === 'general' ? GENERAL : GROUPS[groupOf(target)] || OTHER);

export const GroupIcon = ({ target, group, size = 16 }) => {
  const [label, Icon] = group ? GROUPS[group] || OTHER : groupMeta(target);
  return <Tooltip title={label}><Icon aria-label={label} sx={{ fontSize: size, color: fd.primary, flexShrink: 0 }} /></Tooltip>;
};

export function Pill({ name, children, icon: Icon, dot = !Icon, sx }) {
  const t = tone(name);
  return (
    <Box component="span" sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.5, px: 0.8, height: 22,
      borderRadius: '6px', bgcolor: t.bg, color: t.fg, fontSize: 11.5, fontWeight: 700, whiteSpace: 'nowrap',
      letterSpacing: 0.2, fontVariantNumeric: 'tabular-nums', ...sx }}>
      {Icon && <Icon sx={{ fontSize: 14, ml: -0.25 }} />}
      {!Icon && dot && <Box component="span" sx={{ width: 6, height: 6, borderRadius: '50%', bgcolor: t.fg }} />}
      {children}
    </Box>
  );
}

export const StatusBadge = ({ status, count }) => {
  const [name, Icon] = STATUS[status] || STATUS.NO_DATA;
  const label = status === 'NO_DATA' ? 'NO DATA' : status;
  return <Pill name={name} icon={Icon}>{count != null ? `${count.toLocaleString()} ${label}` : label}</Pill>;
};

export const stateOf = (f) => (f.state !== 'resolved' && isSnoozed(f) ? 'snoozed' : f.state);

export const StateChip = ({ finding, state = stateOf(finding), label: text }) => {
  const [name, Icon, color] = STATES[state] || STATES.open;
  const label = text || name;
  return (
    <Box component="span" sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.5, px: 0.8, height: 22,
      borderRadius: '6px', border: `1px solid ${fd.borderSoft}`, bgcolor: fd.card, color: fd.fg, fontSize: 12,
      fontWeight: 500, whiteSpace: 'nowrap' }}>
      <Icon sx={{ fontSize: 14, color }} />{label}
    </Box>
  );
};

const COUNT_LOOK = { danger: [fd.danger, '#fff'], strong: [fd.fg, '#fff'], muted: [fd.muted, fd.mutedFg] };

export function CountBadge({ count, tone: t = 'muted', icon: Icon, label }) {
  if (!count) return null;
  const [bg, fg] = COUNT_LOOK[t] || COUNT_LOOK.muted;
  return (
    <Box component="span" aria-label={label} sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.25, px: 0.75,
      minWidth: 20, height: 18, borderRadius: '9px', fontSize: 11, fontWeight: 700, justifyContent: 'center',
      fontVariantNumeric: 'tabular-nums', bgcolor: bg, color: fg }}>
      {Icon && <Icon sx={{ fontSize: 12 }} />}
      {count > 999 ? '999+' : count.toLocaleString()}
    </Box>
  );
}

export const TierBadge =({ tier }) => {
  const look = { 1: { bgcolor: fd.primary, color: '#fff' }, 2: { bgcolor: fd.accent, color: fd.primary } }[tier]
    || { bgcolor: 'transparent', color: fd.mutedFg, boxShadow: `inset 0 0 0 1px ${fd.border}` };
  return (
    <Box component="span" sx={{ display: 'inline-flex', alignItems: 'center', px: 0.7, height: 18, borderRadius: '5px',
      fontSize: 11, fontWeight: 700, whiteSpace: 'nowrap', ...look }}>{`Tier ${tier}`}</Box>
  );
};

const smallPill = { height: 20, fontSize: 11, px: 0.6, fontWeight: 600 };

export const ClaudeBadge = () => <Pill name="primary" icon={AutoAwesome} sx={smallPill}>via Claude</Pill>;

export const ReportedBadge = () => <Pill name="muted" icon={FlagOutlined} sx={smallPill}>Reported</Pill>;

export const ViaBadge = ({ event, via = event?.detail?.via }) => (via === 'mcp' ? <ClaudeBadge /> : null);

export function TargetLabel({ target, check, strong, sx }) {
  return (
    <Box component="span" sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.75, minWidth: 0, ...sx }}>
      <GroupIcon target={target} />
      <Box component="span" sx={{ fontFamily: fd.mono, fontSize: 12.5, fontWeight: strong ? 600 : 400,
        overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
        {target}
        {check && <Box component="span" sx={{ color: fd.mutedFg, fontWeight: 400 }}>{` / ${check}`}</Box>}
      </Box>
    </Box>
  );
}

export const Mono = forwardRef(({ sx, ...rest }, ref) => (
  <Box ref={ref} component="span" sx={{ fontFamily: fd.mono, fontSize: '0.95em', ...sx }} {...rest} />
));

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

export function Segmented({ value, options, onChange, disabled }) {
  return (
    <Box role="radiogroup" sx={{ display: 'inline-flex', p: '3px', gap: '2px', borderRadius: '10px', bgcolor: fd.muted,
      opacity: disabled ? 0.55 : 1 }}>
      {options.map(([v, label, Icon]) => {
        const on = v === value;
        return (
          <ButtonBase key={v} role="radio" aria-checked={on} disabled={disabled} onClick={() => onChange(v)}
            sx={{ height: 28, px: 1.25, gap: 0.75, borderRadius: '7px', fontSize: 12.5, fontWeight: on ? 600 : 500,
              color: on ? fd.fg : fd.mutedFg, bgcolor: on ? fd.card : 'transparent',
              boxShadow: on ? '0 1px 2px rgba(35,31,26,0.12), 0 0 0 1px rgba(35,31,26,0.06)' : 'none',
              transition: 'background-color 120ms ease-out, color 120ms ease-out',
              '&:active': { scale: '0.96' }, '&.Mui-focusVisible': { outline: `2px solid ${fd.primary}`, outlineOffset: 1 } }}>
            {Icon && <Icon sx={{ fontSize: 16 }} />}{label}
          </ButtonBase>
        );
      })}
    </Box>
  );
}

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

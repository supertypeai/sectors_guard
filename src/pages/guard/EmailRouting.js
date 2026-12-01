import {
  CheckCircleOutline, Close, ContentCopyOutlined, GroupOutlined, InfoOutlined, PersonAddAlt1Outlined, PersonRemoveOutlined,
  TableRowsOutlined,
} from '@mui/icons-material';
import {
  Autocomplete, Box, Button, ButtonBase, Checkbox, Chip, CircularProgress, IconButton, MenuItem, Select, Stack,
  TextField, Tooltip, Typography,
} from '@mui/material';
import { useEffect, useMemo, useState } from 'react';
import { plural } from '../../guard/format';
import { useDraft } from '../../guard/useUnsaved';
import { chipSx, EmptyState, Mono, NoMatches, Panel, SearchField, Segmented } from '../../guard/ui';
import { fd, tone } from '../../theme';

export const EMAIL = /^[^\s@,]+@[^\s@,]+\.[^\s@,]+$/;
const SPLIT = /[\s,;]+/;
const clean = (list) => [...new Set(list.map((e) => e.trim().toLowerCase()).filter(Boolean))];
const sameList = (a = [], b = []) => a.length === b.length && a.every((x, i) => x === b[i]);
export const nameOf = (email) => {
  const word = email.split('@')[0].split(/[._+-]/)[0];
  return word.charAt(0).toUpperCase() + word.slice(1);
};
const names = (list) => list.map(nameOf).join(', ');
const onCard = { '& .MuiInputBase-root': { bgcolor: fd.card } };
const tagProps = (getTagProps, index) => {
  const { key, ...rest } = getTagProps({ index });
  return rest;
};

export function Recipients({ value, onChange, options = [], disabled, placeholder = 'Add an email and press Enter', autoFocus }) {
  const [input, setInput] = useState('');
  const bad = value.filter((e) => !EMAIL.test(e));
  const commit = (extra) => onChange(clean([...value, ...extra]));
  return (
    <Autocomplete multiple freeSolo filterSelectedOptions size="small" disabled={disabled} options={options}
      value={value} inputValue={input}
      onChange={(_, v) => { onChange(clean(v)); setInput(''); }}
      onInputChange={(_, v, reason) => {
        const parts = reason === 'input' ? v.trimStart().split(SPLIT) : [v];
        if (parts.length > 1) commit(parts.slice(0, -1));
        setInput(parts[parts.length - 1]);
      }}
      onBlur={() => { if (input.trim()) { commit([input]); setInput(''); } }}
      renderOption={(props, o) => (
        <li {...props} key={o}>
          <Box sx={{ minWidth: 0 }}>
            <Typography variant="body2" sx={{ fontWeight: 600 }}>{nameOf(o)}</Typography>
            <Typography variant="caption" noWrap sx={{ color: fd.subtle, display: 'block' }}>{o}</Typography>
          </Box>
        </li>
      )}
      renderTags={(v, getTagProps) => v.map((e, i) => (
        <Tooltip key={e} title={EMAIL.test(e) ? e : `Not an email: ${e}`}>
          <Chip {...tagProps(getTagProps, i)} label={e} size="small"
            sx={{ borderRadius: '6px', ...(EMAIL.test(e) ? {} : { bgcolor: tone('danger').bg, color: fd.danger }) }} />
        </Tooltip>
      ))}
      renderInput={(p) => (
        <TextField {...p} autoFocus={autoFocus} placeholder={value.length ? '' : placeholder} error={bad.length > 0}
          helperText={bad.length ? `Not an email: ${bad.join(', ')}` : undefined}
          inputProps={{ ...p.inputProps, 'aria-label': placeholder }} />
      )} />
  );
}

const Who = ({ list, shared }) => (list.length ? (
  <Tooltip title={list.join(', ')}><Box component="span" sx={{ fontWeight: 600, color: fd.fg }}>{names(list)}</Box></Tooltip>
) : (
  <Tooltip title={shared.join(', ') || 'The shared list is empty, so nothing is emailed'}>
    <Box component="span" sx={{ fontWeight: 600, color: shared.length ? fd.warnInk : fd.danger }}>
      {shared.length ? `the shared list (${names(shared)})` : 'nobody (the shared list is empty)'}
    </Box>
  </Tooltip>
));

function Preview({ tables, draft, shared }) {
  const guarded = tables.filter((t) => t.targets.length);
  const [symbol, setSymbol] = useState('INDF.JK');
  const [table, setTable] = useState('');
  const pick = table || (tables.find((t) => t.table === 'idx_daily_data') || guarded.find((t) => draft[t.table]?.length)
    || tables[0]).table;
  if (!pick) return null;
  return (
    <Stack direction="row" alignItems="center" flexWrap="wrap" useFlexGap gap={0.75}
      sx={{ px: 2.5, py: 1.5, bgcolor: fd.bg, borderBottom: `1px solid ${fd.borderSoft}`, fontSize: 13.5, color: fd.mutedFg }}>
      <TextField size="small" value={symbol} onChange={(e) => setSymbol(e.target.value.toUpperCase())}
        inputProps={{ 'aria-label': 'Example symbol', style: { fontFamily: fd.mono, fontSize: 12.5, width: 74 } }}
        sx={{ '& .MuiInputBase-root': { height: 30, bgcolor: fd.card } }} />
      <span>findings on</span>
      <Select size="small" value={pick} onChange={(e) => setTable(e.target.value)} aria-label="Example table"
        sx={{ height: 30, bgcolor: fd.card, fontFamily: fd.mono, fontSize: 12.5, maxWidth: '100%' }}>
        {tables.map((t) => <MenuItem key={t.table} value={t.table} sx={{ fontFamily: fd.mono, fontSize: 12.5 }}>{t.table}</MenuItem>)}
      </Select>
      <span>go to</span>
      <Who list={draft[pick] || []} shared={shared} />
    </Stack>
  );
}

function BulkBar({ selected, people, tables, draft, apply, clear }) {
  const [who, setWho] = useState([]);
  const sources = tables.filter((t) => draft[t.table]?.length && !selected.has(t.table));
  const bad = who.some((e) => !EMAIL.test(e));
  const change = (fn) => { apply((list) => clean(fn(list))); setWho([]); };
  return (
    <Box sx={{ px: 2.5, py: 1.25, bgcolor: fd.accent, borderBottom: `1px solid ${fd.borderSoft}`, display: 'grid', gap: 1,
      gridTemplateColumns: { xs: '1fr', md: 'auto minmax(220px, 1fr) auto auto' }, alignItems: 'center' }}>
      <Stack direction="row" alignItems="center" spacing={0.5}>
        <IconButton size="small" aria-label="Clear selection" onClick={clear}><Close sx={{ fontSize: 16 }} /></IconButton>
        <Typography variant="body2" sx={{ fontWeight: 600, color: fd.primary, whiteSpace: 'nowrap' }}>
          {plural(selected.size, 'table')} selected
        </Typography>
      </Stack>
      <Recipients value={who} onChange={setWho} options={people} placeholder="People to add or remove" />
      <Stack direction="row" spacing={1}>
        <Button size="small" variant="contained" disabled={!who.length || bad} startIcon={<PersonAddAlt1Outlined sx={{ fontSize: 16 }} />}
          onClick={() => change((list) => [...list, ...who])}>Add</Button>
        <Button size="small" variant="outlined" disabled={!who.length} startIcon={<PersonRemoveOutlined sx={{ fontSize: 16 }} />}
          onClick={() => change((list) => list.filter((e) => !who.includes(e)))} sx={{ bgcolor: fd.card }}>Remove</Button>
      </Stack>
      <Select size="small" displayEmpty value="" disabled={!sources.length} aria-label="Copy recipients from"
        onChange={(e) => apply(() => [...draft[e.target.value]])} sx={{ height: 32, bgcolor: fd.card, minWidth: 200 }}
        renderValue={() => (
          <Stack direction="row" spacing={0.75} alignItems="center" sx={{ fontSize: 13 }}>
            <ContentCopyOutlined sx={{ fontSize: 15 }} /><span>Copy recipients from…</span>
          </Stack>
        )}>
        {sources.map((t) => (
          <MenuItem key={t.table} value={t.table}>
            <Box sx={{ minWidth: 0 }}>
              <Mono sx={{ fontSize: 12.5 }}>{t.table}</Mono>
              <Typography variant="caption" noWrap sx={{ display: 'block', color: fd.subtle, maxWidth: 320 }}>
                {names(draft[t.table])}
              </Typography>
            </Box>
          </MenuItem>
        ))}
      </Select>
    </Box>
  );
}

function TableRow({ t, list, changed, checked, onCheck, onChange, people, shared }) {
  return (
    <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'auto 1fr', md: 'auto minmax(220px, 0.8fr) minmax(0, 1.4fr)' },
      columnGap: 1.5, rowGap: 0.75, alignItems: 'center', px: 2.5, py: 1.25, borderTop: `1px solid ${fd.borderSoft}`,
      bgcolor: checked ? fd.bg : 'transparent' }}>
      <Checkbox size="small" checked={checked} onChange={onCheck} inputProps={{ 'aria-label': `Select ${t.table}` }} sx={{ p: 0.25 }} />
      <Box sx={{ minWidth: 0 }}>
        <Stack direction="row" spacing={0.75} alignItems="center" sx={{ minWidth: 0 }}>
          <Mono sx={{ fontSize: 12.5, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{t.table}</Mono>
          {changed && <Tooltip title="Unsaved change"><Box sx={{ width: 7, height: 7, borderRadius: '50%', bgcolor: fd.warn, flexShrink: 0 }} /></Tooltip>}
        </Stack>
        <Typography variant="caption" noWrap sx={{ color: fd.subtle, display: 'block' }}>
          {t.targets.length ? `Guard: ${t.targets.join(', ')}` : 'Legacy validators only'}
        </Typography>
      </Box>
      <Box sx={{ gridColumn: { xs: '1 / -1', md: 'auto' }, minWidth: 0 }}>
        <Recipients value={list} onChange={onChange} options={people}
          placeholder={shared.length ? `Nobody: uses the shared list (${names(shared)})` : 'Nobody: nothing is emailed'} />
      </Box>
    </Box>
  );
}

function PersonRow({ email, mine, tables, onSet }) {
  const others = tables.filter((t) => !mine.includes(t.table)).map((t) => t.table);
  return (
    <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'auto 1fr auto', md: 'auto minmax(200px, 0.7fr) minmax(0, 1.5fr) auto' },
      columnGap: 1.5, rowGap: 1, alignItems: 'center', px: 2.5, py: 1.5, borderTop: `1px solid ${fd.borderSoft}` }}>
      <Box sx={{ width: 32, height: 32, borderRadius: '50%', bgcolor: fd.accent, color: fd.primary, display: 'grid',
        placeItems: 'center', fontSize: 13, fontWeight: 700 }}>{nameOf(email).charAt(0)}</Box>
      <Box sx={{ minWidth: 0 }}>
        <Typography variant="body2" sx={{ fontWeight: 600 }}>{nameOf(email)}</Typography>
        <Tooltip title={email}><Typography variant="caption" noWrap sx={{ color: fd.subtle, display: 'block' }}>{email}</Typography></Tooltip>
      </Box>
      <Box sx={{ gridColumn: { xs: '1 / -1', md: 'auto' }, gridRow: { xs: 2, md: 'auto' }, minWidth: 0 }}>
        <Autocomplete multiple filterSelectedOptions size="small" options={[...mine, ...others]} value={mine}
          onChange={(_, v) => onSet(v)}
          renderTags={(v, getTagProps) => v.map((t, i) => (
            <Chip key={t} {...tagProps(getTagProps, i)} label={t} size="small"
              sx={{ borderRadius: '6px', fontFamily: fd.mono, fontSize: 11.5, maxWidth: 260 }} />
          ))}
          renderInput={(p) => <TextField {...p} placeholder={mine.length ? 'Add tables' : 'Pick tables'}
            inputProps={{ ...p.inputProps, 'aria-label': `Tables for ${email}` }} />} />
      </Box>
      <Tooltip title={`Remove ${nameOf(email)} from every table`}>
        <IconButton size="small" aria-label={`Remove ${email} from every table`} onClick={() => onSet([])}
          sx={{ gridColumn: { xs: 3, md: 'auto' }, gridRow: { xs: 1, md: 'auto' } }}>
          <PersonRemoveOutlined fontSize="small" />
        </IconButton>
      </Tooltip>
    </Box>
  );
}

function AddPerson({ people, tables, onAdd }) {
  const [email, setEmail] = useState('');
  const [picked, setPicked] = useState([]);
  const value = email.trim().toLowerCase();
  const error = value && !EMAIL.test(value) ? 'Not an email' : people.includes(value) ? 'Already listed above' : '';
  return (
    <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: 'minmax(200px, 0.7fr) minmax(0, 1.5fr) auto' }, gap: 1.5,
      alignItems: 'start', px: 2.5, py: 1.5, borderTop: `1px solid ${fd.borderSoft}`, bgcolor: fd.bg }}>
      <TextField size="small" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@company.com"
        error={!!error} helperText={error || ' '} inputProps={{ 'aria-label': 'New person email', inputMode: 'email' }}
        sx={onCard} />
      <Autocomplete multiple filterSelectedOptions size="small" options={tables.map((t) => t.table)} value={picked}
        onChange={(_, v) => setPicked(v)}
        renderInput={(p) => <TextField {...p} placeholder="Their tables" helperText=" " sx={onCard}
          inputProps={{ ...p.inputProps, 'aria-label': 'Tables for the new person' }} />} />
      <Button variant="contained" size="small" disabled={!value || !!error || !picked.length}
        startIcon={<PersonAddAlt1Outlined sx={{ fontSize: 16 }} />} sx={{ height: 36 }}
        onClick={() => { onAdd(value, picked); setEmail(''); setPicked([]); }}>Add person</Button>
    </Box>
  );
}

export default function EmailRouting({ tables, shared, routing, onSave, onDirtyChange }) {
  const server = useMemo(() => Object.fromEntries(tables.map((t) => [t.table, t.recipients])), [tables]);
  const [draft, setDraft] = useDraft(server, sameList);
  const [view, setView] = useState('people');
  const [find, setFind] = useState('');
  const [filter, setFilter] = useState('all');
  const [selected, setSelected] = useState(new Set());
  const [saving, setSaving] = useState(false);
  const [savedAt, setSavedAt] = useState(null);

  const changed = tables.filter((t) => !sameList(draft[t.table], t.recipients));
  const invalid = changed.some((t) => (draft[t.table] || []).some((e) => !EMAIL.test(e)));
  useEffect(() => { onDirtyChange(changed.length > 0); }, [changed.length, onDirtyChange]);
  useEffect(() => {
    if (!savedAt) return undefined;
    const id = setTimeout(() => setSavedAt(null), 4000);
    return () => clearTimeout(id);
  }, [savedAt]);

  const people = useMemo(() => clean([...Object.values(draft).flat(), ...shared]).sort(), [draft, shared]);
  const owners = useMemo(() => clean(Object.values(draft).flat()).sort(), [draft]);
  const fallback = tables.filter((t) => !(draft[t.table] || []).length);
  const setTable = (table, list) => { setDraft((d) => ({ ...d, [table]: list })); setSavedAt(null); };
  const applySelected = (fn) => {
    setDraft((d) => ({ ...d, ...Object.fromEntries([...selected].map((t) => [t, fn(d[t] || [])])) }));
    setSavedAt(null);
  };
  const setPersonTables = (email, list) => {
    setDraft((d) => Object.fromEntries(Object.entries(d).map(([t, ppl]) => [t,
      list.includes(t) ? clean([...ppl, email]) : ppl.filter((p) => p !== email)])));
    setSavedAt(null);
  };
  const save = async () => {
    setSaving(true);
    const out = await onSave(Object.fromEntries(changed.map((t) => [t.table, draft[t.table]])));
    setSaving(false);
    if (out) setSavedAt(Date.now());
  };

  const q = find.trim().toLowerCase();
  const shownTables = tables.filter((t) => (!q || t.table.includes(q) || (draft[t.table] || []).some((e) => e.includes(q))
    || t.targets.some((x) => x.includes(q)))
    && (filter === 'all' || (filter === 'fallback' ? !(draft[t.table] || []).length : changed.includes(t))));
  const shownPeople = owners.filter((e) => !q || e.includes(q));
  const allShown = shownTables.length > 0 && shownTables.every((t) => selected.has(t.table));
  const toggleAll = () => setSelected(allShown ? new Set() : new Set(shownTables.map((t) => t.table)));

  if (!tables.length) {
    return <Panel><EmptyState tone="muted" title="No tables yet" body="Tables appear here once Guard checks or legacy validators exist." /></Panel>;
  }
  return (
    <Panel sx={{ boxShadow: changed.length ? `0 0 0 1px ${fd.primary}` : 'none', transition: 'box-shadow 150ms ease-out' }}>
      <Stack direction={{ xs: 'column', md: 'row' }} spacing={1.5} alignItems={{ md: 'center' }} sx={{ px: 2.5, pt: 2.25, pb: 1.75 }}>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography variant="h3">Who gets which tables</Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5, maxWidth: 720, textWrap: 'pretty' }}>
            Alerts, Claude review and reported issues go to the people on each finding&apos;s table, one email per person
            per run, and each person&apos;s daily digest covers only their tables. Tables with nobody fall back to the shared
            list, which also gets the full digest. Legacy validator emails use the same lists.
          </Typography>
          {routing === 'shared' && (
            <Stack direction="row" spacing={1} alignItems="flex-start" sx={{ mt: 1.25, px: 1.5, py: 1, maxWidth: 720,
              borderRadius: '8px', border: `1px solid ${fd.borderSoft}`, bgcolor: fd.card }}>
              <InfoOutlined sx={{ fontSize: 18, color: fd.mutedFg, mt: '1px' }} />
              <Typography variant="body2" sx={{ textWrap: 'pretty' }}>
                Guard emails go to the shared list only right now. These lists apply to Guard emails once
                &ldquo;Send Guard emails to&rdquo; is set to each table&apos;s people. They already drive the legacy
                validator emails.
              </Typography>
            </Stack>
          )}
        </Box>
        <Segmented value={view} onChange={(v) => { setView(v); setSelected(new Set()); }}
          options={[['people', 'People', GroupOutlined], ['tables', 'Tables', TableRowsOutlined]]} />
      </Stack>

      <Preview tables={tables} draft={draft} shared={shared} />

      <Stack direction="row" alignItems="center" spacing={1} flexWrap="wrap" useFlexGap sx={{ px: 2.5, py: 1.25 }}>
        <SearchField value={find} onChange={setFind} hint={null} width={{ xs: '100%', sm: 260 }}
          placeholder={view === 'people' ? 'Find a person' : 'Find a table, target or person'} />
        {view === 'tables' && [['all', `All ${tables.length}`], ['fallback', `Shared list ${fallback.length}`],
          ['changed', `Unsaved ${changed.length}`]].map(([v, label]) => (
          <ButtonBase key={v} sx={chipSx(filter === v)} onClick={() => setFilter(v)}>{label}</ButtonBase>
        ))}
        {view === 'people' && (
          <Typography variant="caption" sx={{ color: fd.subtle }}>
            {`${plural(owners.length, 'person', 'people')} assigned · ${plural(fallback.length, 'table')} use the shared list`}
          </Typography>
        )}
      </Stack>

      {view === 'tables' ? (
        <>
          {selected.size > 0 && (
            <BulkBar selected={selected} people={people} tables={tables} draft={draft} apply={applySelected}
              clear={() => setSelected(new Set())} />
          )}
          <Stack direction="row" alignItems="center" spacing={1.5} sx={{ px: 2.5, py: 0.75, borderTop: `1px solid ${fd.borderSoft}` }}>
            <Checkbox size="small" checked={allShown} indeterminate={!allShown && shownTables.some((t) => selected.has(t.table))}
              onChange={toggleAll} inputProps={{ 'aria-label': 'Select all shown tables' }} sx={{ p: 0.25 }} />
            <Typography variant="overline" sx={{ color: fd.subtle }}>
              {selected.size ? 'Pick people above to add or remove' : 'Select tables to change several at once'}
            </Typography>
          </Stack>
          {shownTables.length ? shownTables.map((t) => (
            <TableRow key={t.table} t={t} list={draft[t.table] || []} changed={changed.includes(t)} people={people} shared={shared}
              checked={selected.has(t.table)} onChange={(list) => setTable(t.table, list)}
              onCheck={() => setSelected((s) => { const n = new Set(s); if (n.has(t.table)) n.delete(t.table); else n.add(t.table); return n; })} />
          )) : <NoMatches what="tables" onClear={() => { setFind(''); setFilter('all'); }} />}
        </>
      ) : (
        <>
          <Box sx={{ px: 2.5, py: 1.5, borderTop: `1px solid ${fd.borderSoft}`, bgcolor: fd.bg }}>
            <Typography variant="body2" sx={{ fontWeight: 600 }}>
              Shared list
              <Box component="span" sx={{ fontWeight: 400, color: fd.mutedFg }}>
                {` · ${shared.length ? names(shared) : 'empty, so tables with nobody are not emailed'}. Also gets Guard health and tests.`}
              </Box>
            </Typography>
            <Typography variant="caption" sx={{ color: fd.subtle, display: 'block', mt: 0.25 }}>
              {fallback.length ? `Used by ${fallback.map((t) => t.table).join(', ')}` : 'Every table has someone assigned'}
            </Typography>
          </Box>
          {shownPeople.length ? shownPeople.map((email) => (
            <PersonRow key={email} email={email} tables={tables} onSet={(list) => setPersonTables(email, list)}
              mine={tables.filter((t) => (draft[t.table] || []).includes(email)).map((t) => t.table)} />
          )) : owners.length ? <NoMatches what="people" onClear={() => setFind('')} /> : (
            <EmptyState tone="muted" icon={<GroupOutlined fontSize="small" />} title="Nobody is assigned to a table yet"
              body="Every finding goes to the shared list. Add a person below and pick their tables." />
          )}
          <AddPerson people={owners} tables={tables} onAdd={(email, list) => setPersonTables(email, list)} />
        </>
      )}

      <Stack direction="row" spacing={1.5} alignItems="center" sx={{ px: 2.5, py: 1.5, borderTop: `1px solid ${fd.borderSoft}`,
        bgcolor: fd.bg, position: 'sticky', bottom: 0, zIndex: 1 }} aria-live="polite">
        <Box sx={{ flex: 1, minWidth: 0 }}>
          {changed.length ? (
            <Typography variant="caption" sx={{ color: invalid ? fd.danger : fd.warnInk, fontWeight: 600 }}>
              {invalid ? 'Fix the addresses marked in red to save' : `${plural(changed.length, 'table')} changed, not saved yet`}
            </Typography>
          ) : savedAt ? (
            <Stack direction="row" spacing={0.5} alignItems="center" sx={{ color: fd.successInk }}>
              <CheckCircleOutline sx={{ fontSize: 15 }} /><Typography variant="caption" sx={{ fontWeight: 600 }}>Saved</Typography>
            </Stack>
          ) : (
            <Typography variant="caption" sx={{ color: fd.subtle }}>All changes saved</Typography>
          )}
        </Box>
        {changed.length > 0 && <Button size="small" onClick={() => setDraft(server)}>Discard</Button>}
        <Button size="small" variant="contained" disabled={!changed.length || saving || invalid} onClick={save} sx={{ minWidth: 88 }}>
          {saving ? <CircularProgress size={16} color="inherit" /> : 'Save'}
        </Button>
      </Stack>
    </Panel>
  );
}

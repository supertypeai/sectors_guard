import { Box, ButtonBase, Link, Stack, Typography } from '@mui/material';
import { useMemo } from 'react';
import { useQuery } from 'react-query';
import { Link as RouterLink } from 'react-router-dom';
import { plural } from '../../guard/format';
import { useSearchText } from '../../guard/queries';
import { KIND, KindPill, OffGithub, Origin, TRIGGER } from '../../guard/sources';
import useUrlParams from '../../guard/useUrlParams';
import {
  ErrorState, Mono, NoMatches, PageHeader, Panel, RowsSkeleton, SearchField, Segmented,
} from '../../guard/ui';
import { guardAPI } from '../../services/api';
import { fd, tone } from '../../theme';

const DEFAULTS = { kind: 'all', show: 'all', q: '' };
const COLUMNS = { xs: '1fr', md: 'minmax(0, 1.1fr) 150px minmax(0, 2fr) 112px' };

const offGithub = (s) => s.writers.some((w) => w.trigger !== 'github');
const haystack = (s) => [s.table, s.note, ...s.upstream, ...s.manual_inputs, ...s.writers.map((w) => w.repo)]
  .join(' ').toLowerCase();

function Summary({ counts, active, onPick }) {
  const cards = [...Object.entries(KIND).map(([k, [label, name, Icon]]) => [k, label, name, Icon]),
    ['off', 'Outside GitHub', 'warn', TRIGGER['cron-job.org'][1]]];
  return (
    <Stack direction="row" sx={{ mb: 2, gap: 1, flexWrap: 'wrap' }}>
      {cards.map(([k, label, name, Icon]) => {
        const on = active === k;
        const t = tone(name);
        return (
          <ButtonBase key={k} onClick={() => onPick(on ? 'all' : k)} aria-pressed={on}
            sx={{ gap: 1, px: 1.5, py: 1, borderRadius: '10px', bgcolor: fd.card, minWidth: 132,
              justifyContent: 'flex-start', border: `1px solid ${on ? t.fg : fd.borderSoft}` }}>
            <Icon sx={{ fontSize: 18, color: t.fg }} />
            <Box sx={{ textAlign: 'left' }}>
              <Typography sx={{ fontSize: 18, fontWeight: 700, lineHeight: 1.1, fontVariantNumeric: 'tabular-nums' }}>
                {counts[k] || 0}
              </Typography>
              <Typography variant="caption" sx={{ color: fd.mutedFg }}>{label}</Typography>
            </Box>
          </ButtonBase>
        );
      })}
    </Stack>
  );
}

function OpenLink({ open }) {
  if (!open) return <Typography variant="body2" sx={{ color: fd.subtle }}>None open</Typography>;
  return (
    <Link component={RouterLink} to={`/findings?target=${encodeURIComponent(open.targets.join(','))}`} underline="hover"
      sx={{ fontSize: 13, fontWeight: 600, color: tone('danger').fg, fontVariantNumeric: 'tabular-nums' }}>
      {`${open.count.toLocaleString()} open`}
    </Link>
  );
}

function Row({ s, open }) {
  return (
    <Box sx={{ display: 'grid', alignItems: 'start', columnGap: 2, rowGap: 1, px: 2, py: 1.5, gridTemplateColumns: COLUMNS,
      borderTop: `1px solid ${fd.borderSoft}` }}>
      <Box sx={{ minWidth: 0 }}>
        <Mono sx={{ fontSize: 13, fontWeight: 600, overflowWrap: 'anywhere' }}>{s.table}</Mono>
        {s.note && <Typography variant="caption" sx={{ display: 'block', mt: 0.4, color: fd.mutedFg }}>{s.note}</Typography>}
      </Box>
      <Box><KindPill kind={s.kind} /></Box>
      <Origin s={s} />
      <Box sx={{ textAlign: { md: 'right' } }}><OpenLink open={open} /></Box>
    </Box>
  );
}

export default function Sources() {
  const [p, set] = useUrlParams(DEFAULTS);
  const [text, setText] = useSearchText(p.q, (q) => set({ q }, { replace: true }));
  const { data, isLoading, error, refetch } = useQuery(['guard', 'lineage'], guardAPI.lineage, { staleTime: 60000 });

  const tables = useMemo(() => [...(data?.tables || [])].sort((a, b) => (
    (data.open[b.table]?.count || 0) - (data.open[a.table]?.count || 0) || a.table.localeCompare(b.table))), [data]);
  const counts = useMemo(() => tables.reduce((c, s) => ({ ...c, [s.kind]: (c[s.kind] || 0) + 1 }),
    { off: data?.off_github.length || 0 }), [tables, data]);
  const q = p.q.toLowerCase();
  const shown = tables.filter((s) => (p.kind === 'all' || (p.kind === 'off' ? offGithub(s) : s.kind === p.kind))
    && (p.show === 'all' || data.open[s.table]) && (!q || haystack(s).includes(q)));
  const clear = () => { setText(''); set({ kind: 'all', show: 'all', q: '' }); };

  return (
    <>
      <PageHeader title="Data sources"
        subtitle="Which repo, job or manual input writes each table Guard checks, so a finding points at what to fix" />
      {error && <ErrorState error={error} onRetry={refetch} what="data sources" />}
      {isLoading && <Panel><RowsSkeleton cols={[160, 90, 260, 80]} /></Panel>}
      {data && (
        <Stack spacing={2}>
          <Box>
            <Summary counts={counts} active={p.kind} onPick={(kind) => set({ kind })} />
            <Stack direction="row" sx={{ gap: 1, flexWrap: 'wrap', alignItems: 'center' }}>
              <SearchField value={text} onChange={setText} placeholder="Search table or repo" width={{ xs: '100%', sm: 280 }} />
              <Segmented value={p.show} onChange={(show) => set({ show })}
                options={[['all', 'All tables'], ['open', 'With open findings']]} />
            </Stack>
          </Box>
          {p.kind === 'off' && <OffGithub writers={data.off_github} />}
          <Panel>
            <Box sx={{ display: { xs: 'none', md: 'grid' }, gridTemplateColumns: COLUMNS, columnGap: 2, px: 2, py: 1,
              bgcolor: fd.bg }}>
              {['Table', 'Kind', 'Written by', 'Findings'].map((h, i) => (
                <Typography key={h} variant="caption" sx={{ color: fd.subtle, fontWeight: 600, textAlign: i === 3 ? 'right' : 'left' }}>
                  {h}
                </Typography>
              ))}
            </Box>
            {shown.length ? shown.map((s) => <Row key={s.table} s={s} open={data.open[s.table]} />)
              : <NoMatches what="tables" onClear={clear} />}
          </Panel>
          <Typography variant="caption" sx={{ color: fd.subtle }}>
            {`Showing ${shown.length} of ${plural(tables.length, 'table')} · mapped from the ${data.org} repos and supabase-backend`}
          </Typography>
        </Stack>
      )}
    </>
  );
}

import {
  Box, Button, Link, Stack, Table, TableBody, TableCell, TableHead, TableRow, Typography,
} from '@mui/material';
import { useQuery } from 'react-query';
import { Link as RouterLink } from 'react-router-dom';
import { correctionStatus, useToggleCorrection } from '../../guard/corrections';
import { findingPath } from '../../guard/format';
import { useSearchText } from '../../guard/queries';
import useUrlParams from '../../guard/useUrlParams';
import {
  EmptyState, ErrorState, FilterMenu, Mono, NoMatches, PageHeader, Pager, Panel, Pill, RowsSkeleton, SearchField,
  Segmented, TargetLabel,
} from '../../guard/ui';
import { guardAPI } from '../../services/api';
import { fd } from '../../theme';

const DEFAULTS = { q: '', visibility: 'all', market: [], limit: 50, offset: 0 };
const VISIBILITY = [['all', 'All'], ['public', 'Public'], ['hidden', 'Hidden']];
const MARKETS = ['IDX', 'US', 'SGX'].map((value) => ({ value }));

export default function Corrections() {
  const [p, set] = useUrlParams(DEFAULTS);
  const [text, setText] = useSearchText(p.q, (q) => set({ q }));
  const toggle = useToggleCorrection();
  const params = { q: p.q || undefined, visibility: p.visibility, market: p.market[0], limit: p.limit, offset: p.offset };
  const { data, isLoading, error, refetch } = useQuery(['guard', 'corrections', params], () => guardAPI.corrections(params),
    { keepPreviousData: true });
  const filtered = p.q || p.visibility !== 'all' || p.market.length;

  return (
    <>
      <PageHeader title="Corrections" subtitle="Data fixed while resolving findings. Public IDX corrections go into the weekly treatment-log pull request for sectors.app." />
      <Stack direction="row" spacing={1} sx={{ mb: 1.5 }} alignItems="center" flexWrap="wrap" useFlexGap>
        <SearchField value={text} onChange={setText} placeholder="Search corrections" hint="" />
        <Segmented value={p.visibility} options={VISIBILITY} onChange={(v) => set({ visibility: v })} />
        <FilterMenu label="Market" single value={p.market} onChange={(v) => set({ market: v })} options={MARKETS} />
      </Stack>
      {error && <ErrorState error={error} onRetry={refetch} what="corrections" />}
      <Panel>
        {isLoading ? <RowsSkeleton /> : data && !data.corrections.length ? (
          filtered ? <NoMatches onClear={() => set({ q: '', visibility: 'all', market: [] })} what="corrections" />
            : <EmptyState tone="muted" title="No corrections yet"
              body="Open a finding and choose Resolve with correction… when the data itself was fixed."
              actions={<Button variant="outlined" size="small" component={RouterLink} to="/findings">Go to findings</Button>} />
        ) : data && (
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Date</TableCell><TableCell>What was wrong</TableCell><TableCell>Before → after</TableCell>
                <TableCell>Finding</TableCell><TableCell>By</TableCell><TableCell>Status</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {data.corrections.map((c) => {
                const [status, t] = correctionStatus(c);
                const f = c.finding;
                return (
                  <TableRow key={c.id}>
                    <TableCell sx={{ whiteSpace: 'nowrap' }}><Mono sx={{ fontSize: 12.5 }}>{c.treatment_date}</Mono></TableCell>
                    <TableCell sx={{ maxWidth: 300 }}>
                      <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>{c.item}</Typography>
                      <Typography variant="body2">{c.particulars}</Typography>
                      {c.source && <Link href={c.source} target="_blank" rel="noopener noreferrer" variant="caption">Source</Link>}
                    </TableCell>
                    <TableCell sx={{ maxWidth: 220 }}>
                      <Typography variant="body2"><Mono>{c.pre_value}</Mono>{' → '}<Mono>{c.post_value}</Mono></Typography>
                    </TableCell>
                    <TableCell sx={{ maxWidth: 280 }}>
                      {f ? (
                        <Box component={RouterLink} to={findingPath(f.fingerprint, f.check_name)}
                          sx={{ display: 'block', color: 'inherit', textDecoration: 'none', '&:hover .msg': { textDecoration: 'underline' } }}>
                          <TargetLabel target={f.target} check={f.check_name} sx={{ color: fd.mutedFg }} />
                          <Typography className="msg" variant="body2" noWrap>{f.message}</Typography>
                        </Box>
                      ) : <Typography variant="body2" color="text.secondary">No longer kept</Typography>}
                    </TableCell>
                    <TableCell sx={{ whiteSpace: 'nowrap' }}><Typography variant="body2">{c.created_by}</Typography></TableCell>
                    <TableCell sx={{ whiteSpace: 'nowrap' }}>
                      <Stack direction="row" spacing={1} alignItems="center">
                        <Pill name={t}>{status}</Pill>
                        <Button size="small" variant="text" onClick={() => toggle(c)}>{c.public ? 'Hide' : 'Show'}</Button>
                      </Stack>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        )}
      </Panel>
      {data && <Pager total={data.total} limit={p.limit} offset={p.offset} onChange={set} noun="corrections" />}
    </>
  );
}

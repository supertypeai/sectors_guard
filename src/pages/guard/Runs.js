import { KeyboardArrowDown, KeyboardArrowRight } from '@mui/icons-material';
import {
  Box, Collapse, Stack, Table, TableBody, TableCell, TableHead, TableRow, Tooltip, Typography,
} from '@mui/material';
import { Fragment } from 'react';
import { useQuery } from 'react-query';
import { durationMs, wib } from '../../guard/format';
import { useManifest } from '../../guard/queries';
import useUrlParams from '../../guard/useUrlParams';
import {
  EmptyState, ErrorState, FilterMenu, Mono, NoMatches, PageHeader, Pager, Panel, RelTime, RowsSkeleton, StatusBadge,
  TargetLabel,
} from '../../guard/ui';
import { guardAPI } from '../../services/api';
import { fd } from '../../theme';

const DEFAULTS = { target: [], status: [], limit: 50, offset: 0, open: '' };
const STATUSES = ['FAIL', 'WARN', 'ERROR', 'PASS'];

function Checks({ id }) {
  const { data, isLoading, error } = useQuery(['guard', 'run', id], () => guardAPI.run(id));
  if (isLoading) return <RowsSkeleton rows={3} cols={[140, 60, 60, 60]} />;
  if (error) return <ErrorState error={error} what="check results" />;
  if (!data.checks.length) return <Typography variant="body2" color="text.secondary" sx={{ p: 2 }}>No check results stored for this run.</Typography>;
  return (
    <Table size="small">
      <TableBody>
        {data.checks.map((c) => (
          <TableRow key={c.check_name}>
            <TableCell sx={{ pl: 6, width: 280 }}><Mono>{c.check_name}</Mono></TableCell>
            <TableCell sx={{ width: 110 }}><StatusBadge status={c.status} /></TableCell>
            <TableCell sx={{ color: fd.mutedFg, width: 140 }}>{`${c.rows_scanned.toLocaleString()} rows`}</TableCell>
            <TableCell sx={{ color: fd.mutedFg }}>{`${(c.duration_ms / 1000).toFixed(1)} s`}</TableCell>
            <TableCell sx={{ color: fd.danger, maxWidth: 420 }}>{c.error}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

export default function Runs() {
  const [p, set] = useUrlParams(DEFAULTS);
  const manifest = useManifest();
  const params = { target: p.target.join(',') || undefined, status: p.status.join(',') || undefined,
    limit: p.limit, offset: p.offset };
  const { data, isLoading, error, refetch } = useQuery(['guard', 'runs', params], () => guardAPI.runs(params),
    { keepPreviousData: true, refetchInterval: 60000 });
  const filtered = p.target.length || p.status.length;
  const clear = () => set({ target: [], status: [] });
  return (
    <>
      <PageHeader title="Runs" subtitle="Every scheduled and manual run, newest first" />
      <Stack direction="row" spacing={1} sx={{ mb: 1.5 }}>
        <FilterMenu label="Target" value={p.target} onChange={(v) => set({ target: v })}
          options={(manifest.data?.targets || []).map((t) => ({ value: t.name, mono: true }))} />
        <FilterMenu label="Status" value={p.status} onChange={(v) => set({ status: v })}
          options={STATUSES.map((s) => ({ value: s }))} />
      </Stack>
      {error && <ErrorState error={error} onRetry={refetch} what="runs" />}
      <Panel>
        {isLoading ? <RowsSkeleton /> : data && !data.runs.length ? (
          filtered ? <NoMatches onClear={clear} what="runs" />
            : <EmptyState tone="muted" title="No runs yet" body="Runs appear here once the scheduler or Run now starts one." />
        ) : data && (
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell sx={{ width: 32 }} /><TableCell>Run</TableCell><TableCell>Target</TableCell>
                <TableCell>Status</TableCell><TableCell>Started</TableCell><TableCell>Duration</TableCell>
                <TableCell align="right">Rows</TableCell><TableCell align="right">Findings</TableCell>
                <TableCell>Error</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {data.runs.map((r) => {
                const open = p.open === String(r.id);
                return (
                  <Fragment key={r.id}>
                    <TableRow hover sx={{ cursor: 'pointer', '& > td': open ? { borderBottom: 'none' } : undefined }}
                      onClick={() => set({ open: open ? '' : r.id }, { replace: true })}>
                      <TableCell sx={{ pr: 0 }}>
                        {open ? <KeyboardArrowDown sx={{ fontSize: 18 }} /> : <KeyboardArrowRight sx={{ fontSize: 18, color: fd.subtle }} />}
                      </TableCell>
                      <TableCell><Mono sx={{ color: fd.mutedFg }}>{`#${r.id}`}</Mono></TableCell>
                      <TableCell><TargetLabel target={r.target} /></TableCell>
                      <TableCell><StatusBadge status={r.status} /></TableCell>
                      <TableCell>
                        <RelTime ts={r.started_at} />
                        <Typography component="span" variant="caption" sx={{ color: fd.subtle, ml: 1 }}>{wib(r.started_at)}</Typography>
                      </TableCell>
                      <TableCell sx={{ color: fd.mutedFg }}>{durationMs(r.started_at, r.finished_at) || 'running'}</TableCell>
                      <TableCell align="right" sx={{ color: fd.mutedFg }}>{r.rows_scanned.toLocaleString()}</TableCell>
                      <TableCell align="right" sx={{ fontWeight: r.findings ? 600 : 400, color: r.findings ? fd.fg : fd.subtle }}>
                        {r.findings.toLocaleString()}
                      </TableCell>
                      <TableCell sx={{ maxWidth: 260 }}>
                        {r.error && (
                          <Tooltip title={r.error}>
                            <Typography variant="body2" noWrap sx={{ color: fd.danger }}>{r.error}</Typography>
                          </Tooltip>
                        )}
                      </TableCell>
                    </TableRow>
                    <TableRow>
                      <TableCell colSpan={9} sx={{ p: 0, borderBottom: open ? undefined : 'none' }}>
                        <Collapse in={open} unmountOnExit>
                          <Box sx={{ bgcolor: fd.bg }}><Checks id={r.id} /></Box>
                        </Collapse>
                      </TableCell>
                    </TableRow>
                  </Fragment>
                );
              })}
            </TableBody>
          </Table>
        )}
      </Panel>
      {data && <Pager total={data.total} limit={p.limit} offset={p.offset} onChange={set} noun="runs" />}
    </>
  );
}

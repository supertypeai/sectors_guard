import { Add, DeleteOutline, WarningAmber } from '@mui/icons-material';
import {
  Box, Button, IconButton, Stack, Table, TableBody, TableCell, TableHead, TableRow, Tooltip, Typography,
} from '@mui/material';
import { useState } from 'react';
import { useQuery } from 'react-query';
import { Link as RouterLink } from 'react-router-dom';
import ExceptionDrawer from '../../guard/ExceptionDrawer';
import { dateLabel, dayKey, plural } from '../../guard/format';
import useAct from '../../guard/useAct';
import {
  ConfirmDialog, EmptyState, ErrorState, Mono, PageHeader, Panel, RelTime, RowsSkeleton,
} from '../../guard/ui';
import { guardAPI } from '../../services/api';
import { fd, tone } from '../../theme';

const daysLeft = (expires) => Math.round((new Date(`${expires}T00:00:00+07:00`) - new Date(`${dayKey(Date.now())}T00:00:00+07:00`)) / 86400000);

export default function Exceptions() {
  const act = useAct();
  const [adding, setAdding] = useState(false);
  const [deleting, setDeleting] = useState(null);
  const { data, isLoading, error, refetch } = useQuery(['guard', 'exceptions'], guardAPI.exceptions);
  const rows = data?.exceptions || [];
  const active = rows.filter((r) => daysLeft(r.expires) >= 0);
  const expiring = active.filter((r) => daysLeft(r.expires) <= 14);

  const remove = (r) => act((actor) => guardAPI.deleteException(r.id, actor), {
    success: 'Exception deleted',
    undo: (row) => async (actor) => {
      await guardAPI.addException({ actor, target: row.target, check: row.check_name, match: row.match,
        reason: row.reason, expires: row.expires });
      return 'Exception restored';
    },
  });

  return (
    <>
      <PageHeader title="Exceptions" subtitle="Findings people confirmed as correct data. Matching findings are not reported until the end date."
        actions={<Button variant="contained" size="small" startIcon={<Add />} onClick={() => setAdding(true)}>Add exception</Button>} />
      {expiring.length > 0 && (
        <Stack direction="row" spacing={1.25} alignItems="center" sx={{ p: 1.5, mb: 2, borderRadius: '12px',
          bgcolor: tone('warn').bg, border: `1px solid ${tone('warn').border}` }}>
          <WarningAmber sx={{ color: fd.warnInk, fontSize: 18 }} />
          <Typography variant="body2" sx={{ color: fd.warnInk }}>
            {`${plural(expiring.length, 'exception')} ${expiring.length === 1 ? 'ends' : 'end'} within 14 days. Extend ${expiring.length === 1 ? 'it' : 'them'} by adding a new one, or let the findings come back.`}
          </Typography>
        </Stack>
      )}
      {error && <ErrorState error={error} onRetry={refetch} what="exceptions" />}
      <Panel>
        {isLoading ? <RowsSkeleton rows={4} /> : !rows.length ? (
          <EmptyState tone="muted" title="No exceptions" body="Mark a finding as expected from Findings, or add one here."
            actions={<Button variant="outlined" size="small" component={RouterLink} to="/findings">Go to findings</Button>} />
        ) : (
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Target / check</TableCell><TableCell>Applies to</TableCell><TableCell>Reason</TableCell>
                <TableCell>By</TableCell><TableCell>Ends</TableCell><TableCell align="right">Hides</TableCell><TableCell />
              </TableRow>
            </TableHead>
            <TableBody>
              {rows.map((r) => {
                const left = daysLeft(r.expires);
                return (
                  <TableRow key={r.id} sx={{ opacity: left < 0 ? 0.55 : 1 }}>
                    <TableCell><Mono sx={{ fontSize: 12.5 }}>{`${r.target} / ${r.check_name}`}</Mono></TableCell>
                    <TableCell>
                      <Stack direction="row" gap={0.5} flexWrap="wrap">
                        {Object.entries(r.match).map(([k, v]) => (
                          <Box key={k} sx={{ px: 0.75, py: 0.1, borderRadius: '6px', bgcolor: fd.muted, fontFamily: fd.mono, fontSize: 12 }}>
                            {`${k} = ${typeof v === 'object' ? JSON.stringify(v) : v}`}
                          </Box>
                        ))}
                      </Stack>
                    </TableCell>
                    <TableCell sx={{ maxWidth: 320 }}>
                      <Tooltip title={r.reason}><Typography variant="body2" noWrap>{r.reason}</Typography></Tooltip>
                    </TableCell>
                    <TableCell>
                      <Typography variant="body2">{r.actor}</Typography>
                      <RelTime ts={r.created_at} sx={{ fontSize: 11.5, color: fd.subtle }} />
                    </TableCell>
                    <TableCell sx={{ whiteSpace: 'nowrap', color: left < 0 ? fd.subtle : left <= 14 ? fd.warnInk : undefined,
                      fontWeight: left >= 0 && left <= 14 ? 600 : undefined }}>
                      {dateLabel(`${r.expires}T00:00:00+07:00`)}
                      <Typography variant="caption" sx={{ display: 'block', color: 'inherit', fontWeight: 400 }}>
                        {left < 0 ? 'ended' : left === 0 ? 'ends today' : `in ${plural(left, 'day')}`}
                      </Typography>
                    </TableCell>
                    <TableCell align="right">
                      {r.hides > 0 ? (
                        <Button component={RouterLink} size="small" variant="text"
                          to={`/findings?view=open&target=${r.target}&check=${r.check_name}`}>{plural(r.hides, 'finding')}</Button>
                      ) : <Typography variant="body2" color="text.secondary">0</Typography>}
                    </TableCell>
                    <TableCell align="right">
                      <Tooltip title="Delete"><IconButton size="small" onClick={() => setDeleting(r)}><DeleteOutline fontSize="small" /></IconButton></Tooltip>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        )}
      </Panel>
      {active.length > 0 && (
        <Typography variant="caption" sx={{ color: fd.subtle, display: 'block', mt: 1 }}>{`${plural(active.length, 'active exception')}`}</Typography>
      )}
      <ExceptionDrawer open={adding} onClose={() => setAdding(false)} />
      <ConfirmDialog open={!!deleting} danger confirm="Delete" title="Delete this exception?"
        body={deleting && `${deleting.target} / ${deleting.check_name} · ${JSON.stringify(deleting.match)}. Matching findings will be reported again from the next run.`}
        onClose={() => setDeleting(null)} onConfirm={() => remove(deleting)} />
    </>
  );
}

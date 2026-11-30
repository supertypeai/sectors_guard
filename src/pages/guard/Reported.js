import { ChatBubbleOutline, FlagOutlined } from '@mui/icons-material';
import { Box, Button, ButtonBase, Stack, Tab, Tabs, Typography } from '@mui/material';
import { useRef } from 'react';
import { useQuery } from 'react-query';
import { useSearchText } from '../../guard/queries';
import { useGuardStore } from '../../guard/store';
import { useBulk } from '../../guard/useAct';
import useKeys from '../../guard/useKeys';
import useUrlParams from '../../guard/useUrlParams';
import {
  chipSx, ClaudeBadge, EmptyState, ErrorState, Mono, NoMatches, Pager, Panel, RelTime, RowsSkeleton, SearchField,
  StateChip, StatusBadge, TargetLabel,
} from '../../guard/ui';
import { guardAPI } from '../../services/api';
import { fd } from '../../theme';
import { ACTIONS } from './Activity';
import FindingDrawer from './FindingDrawer';

const DEFAULTS = { box: 'new', mine: '', q: '', fp: '', limit: 50, offset: 0 };
const BOXES = [['new', 'New'], ['in_progress', 'In progress'], ['snoozed', 'Snoozed'], ['done', 'Done'], ['all', 'All']];
const BOX_STATE = { new: 'open', in_progress: 'acknowledged', snoozed: 'snoozed', done: 'resolved' };
const BOX_LABEL = Object.fromEntries(BOXES);
const EMPTY = {
  new: ['Nothing new', 'Reports from people and Claude land here.'],
  in_progress: ['Nobody is on anything', 'Take a report from New to show the team you are on it.'],
  snoozed: ['Nothing snoozed', 'Snoozed reports come back here when the snooze ends.'],
  done: ['Nothing closed yet', 'Closed reports are kept here.'],
  all: ['No reports yet', 'Press I anywhere, or ask Claude to report_issue, to file one.'],
};

function Row({ item, onOpen, onAct }) {
  const where = [...Object.values(item.key || {}), item.period].filter(Boolean).join(' · ');
  const last = item.last_activity;
  return (
    <Stack direction="row" spacing={1.5} alignItems="flex-start" onClick={() => onOpen(item.fingerprint)}
      sx={{ px: 2, py: 1.5, borderTop: `1px solid ${fd.borderSoft}`, cursor: 'pointer', '&:hover': { bgcolor: fd.bg } }}>
      <Box sx={{ pt: 0.25, width: 64, flexShrink: 0 }}><StatusBadge status={item.severity} /></Box>
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Typography variant="body2" sx={{ fontWeight: 600 }}>{item.message}</Typography>
        {item.details && (
          <Typography variant="body2" color="text.secondary" sx={{ display: '-webkit-box', WebkitLineClamp: 2,
            WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{item.details}</Typography>
        )}
        <Stack direction="row" spacing={1.25} alignItems="center" flexWrap="wrap" useFlexGap sx={{ mt: 0.75 }}>
          <TargetLabel target={item.target} />
          {where && <Mono sx={{ fontSize: 12, color: fd.mutedFg }}>{where}</Mono>}
          <Typography variant="caption" color="text.secondary">
            {`${item.reporter || 'Someone'} reported `}<RelTime ts={item.first_seen} />
          </Typography>
          {item.via === 'mcp' && <ClaudeBadge />}
          {item.comments > 0 && (
            <Stack direction="row" spacing={0.4} alignItems="center" sx={{ color: fd.mutedFg }}>
              <ChatBubbleOutline sx={{ fontSize: 13 }} /><Typography variant="caption">{item.comments}</Typography>
            </Stack>
          )}
          {last && last.action !== 'report' && (
            <Typography variant="caption" color="text.secondary">
              {`Last: ${last.actor} ${(ACTIONS[last.action] || [last.action])[0].toLowerCase()} `}<RelTime ts={last.at} />
            </Typography>
          )}
        </Stack>
      </Box>
      <Stack alignItems="flex-end" spacing={0.75} sx={{ flexShrink: 0 }} onClick={(e) => e.stopPropagation()}>
        <Stack direction="row" spacing={0.75} alignItems="center">
          {item.box === 'in_progress' && <Typography variant="caption" color="text.secondary">{`${item.ack_by} is on it`}</Typography>}
          {item.box !== 'new' && <StateChip state={BOX_STATE[item.box]} label={BOX_LABEL[item.box]} />}
        </Stack>
        <Stack direction="row" spacing={0.75}>
          {item.box === 'new' && <Button size="small" variant="outlined" onClick={() => onAct('ack', item)}>Take it</Button>}
          {item.box !== 'done' && <Button size="small" variant="outlined" onClick={() => onAct('resolve', item)}>Done</Button>}
          {item.box === 'done' && <Button size="small" variant="text" onClick={() => onAct('reopen', item)}>Reopen</Button>}
        </Stack>
      </Stack>
    </Stack>
  );
}

export default function Reported() {
  const [p, set] = useUrlParams(DEFAULTS);
  const [text, setText] = useSearchText(p.q, (q) => set({ q }));
  const search = useRef(null);
  const actor = useGuardStore((s) => s.actor);
  const askActor = useGuardStore((s) => s.askActor);
  const bulk = useBulk();
  const params = { box: p.box, mine: p.mine || undefined, q: p.q || undefined, limit: p.limit, offset: p.offset };
  const { data, isLoading, error, refetch } = useQuery(['guard', 'inbox', params], () => guardAPI.inbox(params),
    { keepPreviousData: true });
  useKeys({ '/': () => { search.current?.focus(); } });
  const toggleMine = async () => {
    if (p.mine) { set({ mine: '' }); return; }
    try { set({ mine: await askActor() }); } catch (_) { /* cancelled */ }
  };
  const act = (action, item) => bulk(action, [item.fingerprint]);
  const [title, body] = EMPTY[p.box] || EMPTY.all;

  return (
    <>
      <Tabs value={p.box} onChange={(_, box) => set({ box })} sx={{ mb: 1.5, borderBottom: `1px solid ${fd.borderSoft}` }}>
        {BOXES.map(([k, label]) => (
          <Tab key={k} value={k} label={(
            <Stack direction="row" spacing={0.75} alignItems="center">
              <span>{label}</span>
              {data?.counts?.[k] != null && <Mono sx={{ fontSize: 11.5, color: fd.subtle }}>{data.counts[k].toLocaleString()}</Mono>}
            </Stack>
          )} />
        ))}
      </Tabs>
      <Stack direction="row" spacing={1} sx={{ mb: 1.5 }}>
        <SearchField ref={search} value={text} onChange={setText} placeholder="Search reports" />
        <ButtonBase onClick={toggleMine} sx={chipSx(!!p.mine)}>
          {p.mine ? `Mine · ${p.mine}` : `Mine${actor ? '' : '…'}`}
        </ButtonBase>
      </Stack>
      {error && <ErrorState error={error} onRetry={refetch} what="reports" />}
      <Panel sx={{ '& > :first-of-type': { borderTop: 'none' } }}>
        {isLoading ? <RowsSkeleton /> : data && !data.items.length ? (
          p.q || p.mine ? <NoMatches onClear={() => set({ q: '', mine: '' })} what="reports" />
            : <EmptyState tone={p.box === 'new' ? 'success' : 'muted'} icon={<FlagOutlined fontSize="small" />} title={title} body={body} />
        ) : data?.items.map((i) => (
          <Row key={i.fingerprint} item={i} onOpen={(fp) => set({ fp })} onAct={act} />
        ))}
      </Panel>
      {data && <Pager total={data.total} limit={p.limit} offset={p.offset} onChange={set} noun="reports" />}
      <FindingDrawer fp={p.fp || null} onClose={() => set({ fp: '' })} onOpen={(fp) => set({ fp })} />
    </>
  );
}

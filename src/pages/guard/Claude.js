import { AutoAwesome, Check, ContentCopy, EditOutlined, VisibilityOutlined } from '@mui/icons-material';
import {
  Box, Button, FormControlLabel, IconButton, Link, Skeleton, Stack, Switch, Tooltip, Typography,
} from '@mui/material';
import { useState } from 'react';
import { useQuery } from 'react-query';
import { Link as RouterLink } from 'react-router-dom';
import { findingPath } from '../../guard/format';
import { ACTIONS } from './Activity';
import { ErrorState, Mono, PageHeader, Panel, RelTime } from '../../guard/ui';
import { getAuthToken, guardAPI, MCP_URL } from '../../services/api';
import { fd, tone } from '../../theme';

const SERVER = 'sectors-guard';

const ASKS = [
  ['Start of day', 'What changed in Guard since yesterday? Triage the queue and tell me what needs a person.'],
  ['Pick up where someone left off', 'Read the last handoff comments in Guard and continue from there.'],
  ['Verify a finding', 'Check finding <fingerprint> against the source rows and leave a comment with what you found.'],
  ['Clean up noise', 'Which checks are noisiest this week? Propose setting changes, but ask me before applying them.'],
  ['Bulk triage', 'Acknowledge every open idx_daily_data finding for symbols that were suspended, with a note why.'],
  ['Report something', 'Report an issue in Guard: BBCA.JK volume on 2026-11-25 looks 10x too high.'],
  ['Work the inbox', 'What is new in the Guard inbox? Check each report against the data and tell me which are real.'],
  ['Health of one target', 'How healthy is sgx_prices right now? Recent runs, open findings and anything regressing.'],
  ['End of session', 'Write a handoff in Guard covering what you did and what is still open.'],
];

function Code({ text, shown = text }) {
  const [done, setDone] = useState(false);
  const copy = async () => {
    try { await navigator.clipboard.writeText(text); setDone(true); setTimeout(() => setDone(false), 1500); } catch (_) { /* blocked */ }
  };
  return (
    <Stack direction="row" alignItems="flex-start" sx={{ bgcolor: fd.bg, border: `1px solid ${fd.borderSoft}`, borderRadius: '8px',
      pl: 1.5, pr: 0.5, py: 0.5 }}>
      <Mono sx={{ flex: 1, fontSize: 12.5, py: 0.75, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{shown}</Mono>
      <Tooltip title={done ? 'Copied' : 'Copy'}>
        <IconButton size="small" onClick={copy} aria-label="Copy">
          {done ? <Check sx={{ fontSize: 16, color: fd.successInk }} /> : <ContentCopy sx={{ fontSize: 16 }} />}
        </IconButton>
      </Tooltip>
    </Stack>
  );
}

const Step = ({ n, title, children }) => (
  <Stack direction="row" spacing={1.5} sx={{ py: 1.5, borderTop: n > 1 ? `1px solid ${fd.borderSoft}` : 'none' }}>
    <Box sx={{ width: 22, height: 22, borderRadius: '50%', bgcolor: fd.accent, color: fd.primary, fontSize: 12, fontWeight: 700,
      display: 'grid', placeItems: 'center', flexShrink: 0 }}>{n}</Box>
    <Box sx={{ flex: 1, minWidth: 0 }}>
      <Typography variant="subtitle2" sx={{ mb: 0.75 }}>{title}</Typography>
      {children}
    </Box>
  </Stack>
);

function Connect() {
  const [withToken, setWithToken] = useState(false);
  const token = getAuthToken() || '';
  const command = (t) => `claude mcp add --transport http ${SERVER} ${MCP_URL} \\\n  --header "Authorization: Bearer ${t}"`;
  return (
    <Panel sx={{ p: 2.5 }}>
      <Typography variant="subtitle1">Connect Claude Code</Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
        One command in your terminal. Claude then reads and works the same queue you see here.
      </Typography>
      <Step n={1} title="Add the server">
        <Code text={command(withToken ? token : '<your Guard token>')}
          shown={command(withToken ? `${token.slice(0, 4)}••••••` : '<your Guard token>')} />
        <FormControlLabel sx={{ mt: 0.5 }} label={<Typography variant="body2">Include my token in the copied command</Typography>}
          control={<Switch size="small" checked={withToken} onChange={(e) => setWithToken(e.target.checked)} disabled={!token} />} />
        <Typography variant="caption" sx={{ display: 'block', color: fd.subtle }}>
          The token is the one you signed in with. Anyone holding it can act in Guard, so keep the command private.
        </Typography>
      </Step>
      <Step n={2} title="Check it connected">
        <Typography variant="body2" color="text.secondary" sx={{ mb: 0.75 }}>
          In Claude Code run <Mono>/mcp</Mono>. You should see <Mono>{SERVER}</Mono> as connected.
        </Typography>
      </Step>
      <Step n={3} title="Start with the daily triage">
        <Code text={`/mcp__${SERVER}__daily_triage`} />
      </Step>
    </Panel>
  );
}

function Prompts({ prompts }) {
  return (
    <Panel sx={{ p: 2.5 }}>
      <Typography variant="subtitle1">Slash commands</Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>Ready-made workflows Claude Code lists under /.</Typography>
      {prompts.map((p) => (
        <Box key={p.name} sx={{ py: 1.25, borderTop: `1px solid ${fd.borderSoft}` }}>
          <Typography variant="body2" sx={{ fontWeight: 600, mb: 0.25 }}>{p.title}</Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 0.75 }}>{p.description}</Typography>
          <Code text={`/mcp__${SERVER}__${p.name}${p.arguments.map((a) => ` <${a.name}>`).join('')}`} />
        </Box>
      ))}
    </Panel>
  );
}

function Asks() {
  return (
    <Panel sx={{ p: 2.5 }}>
      <Typography variant="subtitle1">Things to ask</Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>Plain requests work. A few that map well to the tools:</Typography>
      {ASKS.map(([title, text]) => (
        <Box key={title} sx={{ py: 1, borderTop: `1px solid ${fd.borderSoft}` }}>
          <Typography variant="caption" sx={{ color: fd.subtle, fontWeight: 600 }}>{title}</Typography>
          <Code text={text} />
        </Box>
      ))}
    </Panel>
  );
}

const firstSentence = (s) => s.split(/(?<=\.)\s/)[0];

function Tools({ tools }) {
  const groups = [['Reads', VisibilityOutlined, tools.filter((t) => t.annotations?.readOnlyHint)],
    ['Changes', EditOutlined, tools.filter((t) => !t.annotations?.readOnlyHint)]];
  return (
    <Panel sx={{ p: 2.5 }}>
      <Typography variant="subtitle1">{`Tools · ${tools.length}`}</Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>
        Every change is logged with who asked and marked via Claude, and finding changes can be undone.
        Claude cannot run checks or touch the source data.
      </Typography>
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' }, gap: 2.5 }}>
        {groups.map(([label, Icon, list]) => (
          <Box key={label}>
            <Stack direction="row" spacing={0.75} alignItems="center" sx={{ mb: 0.5 }}>
              <Icon sx={{ fontSize: 15, color: fd.mutedFg }} />
              <Typography variant="overline" color="text.secondary">{`${label} · ${list.length}`}</Typography>
            </Stack>
            {list.map((t) => (
              <Tooltip key={t.name} title={t.description} placement="top-start">
                <Box sx={{ py: 0.75, borderTop: `1px solid ${fd.borderSoft}` }}>
                  <Mono sx={{ fontSize: 12.5, fontWeight: 600 }}>{t.name}</Mono>
                  <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>{firstSentence(t.description)}</Typography>
                </Box>
              </Tooltip>
            ))}
          </Box>
        ))}
      </Box>
    </Panel>
  );
}

function Recent() {
  const params = { via: 'mcp', limit: 10 };
  const { data, isLoading } = useQuery(['guard', 'activity', params], () => guardAPI.activity(params));
  return (
    <Panel sx={{ p: 2.5 }}>
      <Stack direction="row" alignItems="baseline">
        <Typography variant="subtitle1" sx={{ flex: 1 }}>What Claude did</Typography>
        <Button component={RouterLink} to="/activity?via=mcp" size="small" variant="text">All</Button>
      </Stack>
      {isLoading && <Skeleton height={80} />}
      {data && !data.events.length && (
        <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>Nothing yet. Actions taken over MCP show up here.</Typography>
      )}
      {data?.events.map((e) => (
        <Box key={e.id} sx={{ py: 0.9, borderTop: `1px solid ${fd.borderSoft}` }}>
          <Typography variant="body2" sx={{ fontWeight: 500 }}>
            {`${(ACTIONS[e.action] || [e.action])[0]}${e.target ? ` · ${e.target}` : ''}`}
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ overflowWrap: 'anywhere' }}>{e.summary}</Typography>
          <Typography variant="caption" sx={{ color: fd.subtle }}>
            {`for ${e.actor} · `}<RelTime ts={e.at} />
            {e.fingerprints?.length === 1 && (
              <>{' · '}<Link component={RouterLink} to={findingPath(e.fingerprints[0], e.check_name)}>open finding</Link></>
            )}
          </Typography>
        </Box>
      ))}
    </Panel>
  );
}

export default function Claude() {
  const info = useQuery(['guard', 'claude'], guardAPI.mcpInfo, { staleTime: 300000 });
  return (
    <>
      <PageHeader title="Claude (MCP)"
        subtitle="Triage, investigate and report from Claude Code. Agents and people share one queue and one history." />
      <Stack direction="row" spacing={1.25} alignItems="center" sx={{ p: 1.5, mb: 2.5, borderRadius: '12px',
        bgcolor: tone('primary').bg, border: `1px solid ${tone('primary').border}` }}>
        <AutoAwesome sx={{ fontSize: 18, color: fd.primary }} />
        <Typography variant="body2">
          Each session starts with <Mono>whats_changed</Mono>, which picks up exactly where the last person or agent stopped.
          Comments and handoffs stay on the findings, so the next one has the context.
        </Typography>
      </Stack>
      {info.error && <ErrorState error={info.error} onRetry={info.refetch} what="the MCP tool list" />}
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', lg: '1fr 360px' }, gap: 2, alignItems: 'start' }}>
        <Stack spacing={2} sx={{ minWidth: 0 }}>
          <Connect />
          {info.data ? <Tools tools={info.data.tools} /> : <Skeleton variant="rounded" height={300} />}
          {info.data && <Prompts prompts={info.data.prompts} />}
        </Stack>
        <Stack spacing={2} sx={{ minWidth: 0 }}>
          <Recent />
          <Asks />
        </Stack>
      </Box>
    </>
  );
}

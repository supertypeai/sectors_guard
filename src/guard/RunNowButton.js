import { PlayArrow } from '@mui/icons-material';
import { Button } from '@mui/material';
import { useState } from 'react';
import { guardAPI } from '../services/api';
import { plural } from './format';
import { ConfirmDialog } from './ui';
import useAct from './useAct';

export default function RunNowButton({ target }) {
  const act = useAct();
  const [confirm, setConfirm] = useState(false);
  const [running, setRunning] = useState(false);
  const run = async () => {
    setRunning(true);
    await act((actor) => guardAPI.runNow([target], actor), {
      success: (out) => `${target}: ${out.results[0].status} · ${plural(out.results[0].anomalies.length, 'finding')}`,
    });
    setRunning(false);
  };
  return (
    <>
      <Button size="small" variant="outlined" startIcon={<PlayArrow />} disabled={running} sx={{ whiteSpace: 'nowrap', flexShrink: 0 }}
        onClick={(e) => { e.stopPropagation(); setConfirm(true); }}>{running ? 'Running…' : 'Run now'}</Button>
      <ConfirmDialog open={confirm} title={`Run ${target} now?`}
        body="Runs every enabled check for this target against production data. It can take a minute."
        confirm="Run now" onClose={() => setConfirm(false)} onConfirm={run} />
    </>
  );
}

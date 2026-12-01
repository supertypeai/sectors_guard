import { Button, Dialog, DialogActions, DialogContent, DialogTitle, TextField, Typography } from '@mui/material';
import { useEffect, useState } from 'react';
import { useGuardStore } from './store';

export default function ActorDialog() {
  const prompt = useGuardStore((s) => s.prompt);
  const actor = useGuardStore((s) => s.actor);
  const close = useGuardStore((s) => s.closePrompt);
  const [name, setName] = useState('');
  useEffect(() => { if (prompt) setName(prompt.change ? actor : ''); }, [prompt, actor]);
  const submit = (e) => {
    e.preventDefault();
    if (name.trim()) close(name);
  };
  return (
    <Dialog open={!!prompt} onClose={() => close(null)} maxWidth="xs" fullWidth
      PaperProps={{ component: 'form', onSubmit: submit }}>
      <DialogTitle sx={{ fontSize: 16, fontWeight: 600, pb: 0.5 }}>
        {prompt?.change ? 'Change your name' : 'Who is making this change?'}
      </DialogTitle>
      <DialogContent>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
          Everyone shares one login, so your name goes on every acknowledgement, snooze and setting change.
          It is remembered on this browser.
        </Typography>
        <TextField autoFocus fullWidth size="small" label="Your name" value={name}
          onChange={(e) => setName(e.target.value)} />
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button variant="text" onClick={() => close(null)}>Cancel</Button>
        <Button type="submit" variant="contained" disabled={!name.trim()}>Continue</Button>
      </DialogActions>
    </Dialog>
  );
}

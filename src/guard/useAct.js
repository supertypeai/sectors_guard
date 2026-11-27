import { useCallback } from 'react';
import { useQueryClient } from 'react-query';
import { toast } from 'sonner';
import { guardAPI } from '../services/api';
import { errorText, plural } from './format';
import { useGuardStore } from './store';

export default function useAct() {
  const qc = useQueryClient();
  const askActor = useGuardStore((s) => s.askActor);
  return useCallback(async (fn, { success, undo } = {}) => {
    let actor;
    try { actor = await askActor(); } catch (_) { return null; }
    try {
      const out = await fn(actor);
      qc.invalidateQueries('guard');
      if (success) {
        const text = typeof success === 'function' ? success(out) : success;
        toast.success(text, undo ? {
          duration: 8000,
          action: { label: 'Undo', onClick: async () => {
            try { await undo(actor, out); qc.invalidateQueries('guard'); toast('Undone'); }
            catch (e) { toast.error(errorText(e)); }
          } },
        } : undefined);
      }
      return out;
    } catch (e) {
      toast.error(errorText(e));
      return null;
    }
  }, [qc, askActor]);
}

const VERB = { ack: 'Acknowledged', snooze: 'Snoozed', resolve: 'Resolved', reopen: 'Reopened' };

export function useBulk() {
  const act = useAct();
  return useCallback((action, fingerprints, extra = {}) => act(
    (actor) => guardAPI.bulk({ actor, action, fingerprints, ...extra }),
    {
      success: (r) => `${VERB[action]} ${plural(r.updated, 'finding')}`,
      undo: action === 'reopen' ? undefined
        : (actor) => guardAPI.bulk({ actor, action: 'reopen', fingerprints }),
    },
  ), [act]);
}

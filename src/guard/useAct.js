import { useCallback } from 'react';
import { useQueryClient } from 'react-query';
import { toast } from 'sonner';
import { guardAPI } from '../services/api';
import { errorText, plural } from './format';
import { useGuardStore } from './store';

const FRESH = ['groups', 'findings', 'finding', 'overview', 'activity', 'exceptions', 'changes', 'claude', 'inbox', 'corrections'];

export function useRefresh() {
  const qc = useQueryClient();
  return useCallback((extra = []) => [...FRESH, ...extra].forEach((k) => qc.invalidateQueries(['guard', k])), [qc]);
}

export default function useAct() {
  const refresh = useRefresh();
  const askActor = useGuardStore((s) => s.askActor);
  return useCallback(async (fn, { success, undo, refreshAlso } = {}) => {
    let actor;
    try { actor = await askActor(); } catch (_) { return null; }
    try {
      const out = await fn(actor);
      refresh(refreshAlso);
      const text = typeof success === 'function' ? success(out) : success;
      const revert = typeof undo === 'function' ? undo(out) : null;
      if (text) {
        toast.success(text, revert ? {
          duration: 8000,
          action: { label: 'Undo', onClick: async () => {
            try { toast(await revert(actor)); refresh(refreshAlso); } catch (e) { toast.error(errorText(e)); }
          } },
        } : undefined);
      }
      return out;
    } catch (e) {
      toast.error(errorText(e));
      return null;
    }
  }, [refresh, askActor]);
}

const VERB = { ack: 'Acknowledged', snooze: 'Snoozed', resolve: 'Resolved', reopen: 'Reopened' };
const ALREADY = { ack: 'already acknowledged or resolved', snooze: 'resolved', resolve: 'already resolved',
  reopen: 'already open' };

export const undoEvent = (out) => out?.event_id && (async (actor) => {
  const r = await guardAPI.undo(out.event_id, actor);
  return r.skipped.length ? `Restored ${r.restored} · ${r.skipped.length} changed since, left as is` : 'Undone';
});

export function useBulk() {
  const act = useAct();
  return useCallback(async (action, fingerprints, extra = {}) => {
    const out = await act((actor) => guardAPI.bulk({ actor, action, fingerprints, ...extra }), {
      success: (r) => r.updated
        && `${VERB[action]} ${plural(r.updated, 'finding')}${r.skipped.length ? ` · ${r.skipped.length} skipped` : ''}`,
      undo: undoEvent,
    });
    if (out && !out.updated) toast(`Nothing changed: ${plural(out.skipped.length, 'finding')} ${ALREADY[action]}`);
    return out;
  }, [act]);
}

import { useCallback } from 'react';
import { guardAPI } from '../services/api';
import useAct from './useAct';

export const correctionStatus = (c) => {
  if (!c.public) return ['Hidden', 'muted'];
  if (c.market !== 'IDX') return [`${c.market} · no public log yet`, 'muted'];
  return ['Public', 'primary'];
};

export function useToggleCorrection() {
  const act = useAct();
  return useCallback((c) => act(() => guardAPI.updateCorrection(c.id, { public: !c.public }),
    { success: c.public ? 'Hidden from the public log' : 'Shown on the public log' }), [act]);
}

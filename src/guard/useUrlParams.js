import { useCallback, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';

const KEEPS_PAGE = ['offset', 'fp', 'open'];

export default function useUrlParams(defaults) {
  const [params, setParams] = useSearchParams();
  const values = useMemo(() => Object.fromEntries(Object.entries(defaults).map(([k, d]) => {
    const raw = params.get(k);
    if (raw == null) return [k, d];
    if (Array.isArray(d)) return [k, raw ? raw.split(',') : []];
    if (typeof d === 'number') return [k, Number(raw) || 0];
    return [k, raw];
  })), [params, defaults]);

  const set = useCallback((patch, { replace = false } = {}) => {
    setParams((prev) => {
      const next = new URLSearchParams(prev);
      const resetPaging = Object.keys(patch).some((k) => !KEEPS_PAGE.includes(k));
      Object.entries(patch).forEach(([k, v]) => {
        const s = Array.isArray(v) ? v.join(',') : v == null ? '' : String(v);
        if (!s || s === String(Array.isArray(defaults[k]) ? defaults[k].join(',') : defaults[k] ?? '')) next.delete(k);
        else next.set(k, s);
      });
      if (resetPaging && !('offset' in patch)) next.delete('offset');
      return next;
    }, { replace });
  }, [setParams, defaults]);

  return [values, set];
}

import { useEffect, useState } from 'react';
import { useQuery } from 'react-query';
import { guardAPI } from '../services/api';

export const useOverview = () => useQuery(['guard', 'overview'], guardAPI.overview,
  { refetchInterval: 60000, staleTime: 30000 });

export const useInboxCounts = () => useQuery(['guard', 'inbox', 'counts'], () => guardAPI.inbox({ box: 'new', limit: 1 }),
  { refetchInterval: 60000, staleTime: 30000 });

export const useManifest = (enabled = true) => useQuery(['guard', 'manifest'], guardAPI.manifest,
  { staleTime: 60000, enabled });

export function useDebounced(value, ms = 250) {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
}

export function useSearchText(value, commit) {
  const [text, setText] = useState(value);
  const settled = useDebounced(text, 300);
  useEffect(() => { if (settled !== value) commit(settled); }, [settled]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (value !== settled) setText(value); }, [value]); // eslint-disable-line react-hooks/exhaustive-deps
  return [text, setText];
}

export const checksOf = (manifest) => (manifest?.targets || [])
  .flatMap((t) => t.checks.map((c) => ({ target: t.name, check: c.name })));

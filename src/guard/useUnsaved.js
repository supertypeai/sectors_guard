import { useEffect, useRef, useState } from 'react';
import { useGuardStore } from './store';

export function useLeaveGuard(dirty, name) {
  const setLeaveGuard = useGuardStore((s) => s.setLeaveGuard);
  useEffect(() => {
    setLeaveGuard(dirty ? name : null);
    if (!dirty) return () => setLeaveGuard(null);
    const warn = (e) => { e.preventDefault(); e.returnValue = ''; };
    window.addEventListener('beforeunload', warn);
    return () => { window.removeEventListener('beforeunload', warn); setLeaveGuard(null); };
  }, [dirty, name, setLeaveGuard]);
}

export function useDraft(server, same) {
  const [draft, setDraft] = useState(server);
  const last = useRef(server);
  useEffect(() => {
    setDraft((prev) => Object.fromEntries(Object.entries(server).map(([k, v]) => (
      [k, prev[k] && !same(prev[k], last.current[k]) ? prev[k] : v]))));
    last.current = server;
  }, [server, same]);
  return [draft, setDraft];
}

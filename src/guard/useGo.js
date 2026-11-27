import { useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useGuardStore } from './store';

export default function useGo() {
  const navigate = useNavigate();
  return useCallback((to) => {
    const s = useGuardStore.getState();
    if (s.leaveGuard) s.requestNav(to); else navigate(to);
  }, [navigate]);
}

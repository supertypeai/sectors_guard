import { useEffect, useRef } from 'react';

const typing = (el) => el && (el.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName));

export default function useKeys(map, enabled = true) {
  const ref = useRef(map);
  ref.current = map;
  useEffect(() => {
    if (!enabled) return undefined;
    let prefix = null;
    let timer = null;
    const onKey = (e) => {
      const mod = e.metaKey || e.ctrlKey;
      const key = `${mod ? 'mod+' : ''}${e.shiftKey && e.key.length > 1 ? 'shift+' : ''}${e.key.toLowerCase()}`;
      if (!mod && (typing(document.activeElement) || e.altKey)) return;
      if (document.querySelector('.MuiDialog-root, [cmdk-dialog]') && key !== 'escape' && key !== 'mod+k') return;
      const combo = prefix ? `${prefix} ${key}` : key;
      const fn = ref.current[combo] || (!prefix && ref.current[key]);
      if (!prefix && Object.keys(ref.current).some((k) => k.startsWith(`${key} `))) {
        prefix = key;
        clearTimeout(timer);
        timer = setTimeout(() => { prefix = null; }, 800);
        return;
      }
      prefix = null;
      if (fn) {
        e.preventDefault();
        fn(e);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => { window.removeEventListener('keydown', onKey); clearTimeout(timer); };
  }, [enabled]);
}

import { useEffect, useRef } from 'react';

const layers = [];
let prefix = null;
let timer = null;

const ROLES = '[role="listbox"],[role="option"],[role="menu"],[role="menuitem"],[role="combobox"]';
const ACTIVATES = 'button,a[href],[role="button"],[role="tab"],[role="checkbox"],[role="switch"],[role="link"]';

const typing = (el) => el && (el.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName)
  || !!el.closest?.(ROLES));

const blocked = () => {
  if (document.querySelector('[cmdk-dialog]')) return true;
  const open = [...document.querySelectorAll('.MuiModal-root')].filter((m) => !m.classList.contains('MuiModal-hidden'));
  return open.length > 0 && !open[open.length - 1].hasAttribute('data-keys');
};

const run = (fn, e) => {
  if (fn(e) === false) return false;
  e.preventDefault();
  return true;
};

function onKey(e) {
  if (e.defaultPrevented || e.isComposing) return;
  const mod = e.metaKey || e.ctrlKey;
  const key = `${mod ? 'mod+' : ''}${e.shiftKey && e.key.length > 1 ? 'shift+' : ''}${e.key.toLowerCase()}`;
  if (key !== 'mod+k') {
    if (mod || e.altKey || typing(e.target) || blocked()) { prefix = null; return; }
    if (key === 'enter' && e.target.closest?.(ACTIVATES)) return;
  }
  const maps = layers.map((l) => l.current).reverse();
  if (prefix) {
    const combo = `${prefix} ${key}`;
    prefix = null;
    clearTimeout(timer);
    const fn = maps.find((m) => m[combo])?.[combo];
    if (fn) run(fn, e);
    return;
  }
  if (maps.some((m) => Object.keys(m).some((k) => k.startsWith(`${key} `)))) {
    prefix = key;
    timer = setTimeout(() => { prefix = null; }, 800);
    return;
  }
  maps.some((m) => m[key] && run(m[key], e));
}

export default function useKeys(map, enabled = true) {
  const ref = useRef(map);
  ref.current = map;
  useEffect(() => {
    if (!enabled) return undefined;
    layers.push(ref);
    if (layers.length === 1) window.addEventListener('keydown', onKey);
    return () => {
      layers.splice(layers.indexOf(ref), 1);
      if (!layers.length) window.removeEventListener('keydown', onKey);
    };
  }, [enabled]);
}

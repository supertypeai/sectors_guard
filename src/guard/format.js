const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const WIB = 'Asia/Jakarta';

export const errorText = (e) => {
  const d = e?.response?.data?.detail;
  if (!d) return e?.message || 'Request failed';
  return typeof d === 'string' ? d : d.map?.((x) => x.msg).join('; ') || JSON.stringify(d);
};

export const plural = (n, word, many = `${word}s`) => `${n.toLocaleString()} ${n === 1 ? word : many}`;

export const relTime = (ts, now = Date.now()) => {
  if (!ts) return '';
  const s = Math.round((now - new Date(ts).getTime()) / 1000);
  const future = s < 0;
  const a = Math.abs(s);
  const [n, unit] = a < 60 ? [0, 'now'] : a < 3600 ? [Math.round(a / 60), 'min'] : a < 86400
    ? [Math.round(a / 3600), 'h'] : [Math.round(a / 86400), 'd'];
  if (unit === 'now') return 'just now';
  return future ? `in ${n} ${unit}` : `${n} ${unit} ago`;
};

const fmt = (opts) => new Intl.DateTimeFormat('en-GB', { timeZone: WIB, ...opts });
const hm = fmt({ hour: '2-digit', minute: '2-digit', hour12: false });
const full = fmt({ weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false });
const dayFmt = fmt({ weekday: 'short', day: 'numeric', month: 'short' });
const dateFmt = fmt({ day: 'numeric', month: 'short', year: 'numeric' });

export const wib = (ts) => (ts ? `${hm.format(new Date(ts))} WIB` : '');
export const fullTime = (ts) => (ts ? `${full.format(new Date(ts))} WIB` : '');
export const dayLabel = (ts) => (ts ? dayFmt.format(new Date(ts)) : '');
export const dateLabel = (ts) => (ts ? dateFmt.format(new Date(ts)) : '');
export const dayKey = (ts) => new Date(ts).toLocaleDateString('en-CA', { timeZone: WIB });

export const schedule = (t) => {
  const hours = t.hours_wib.map((h) => `${String(h).padStart(2, '0')}:00`).join(', ');
  return `${hours} WIB${t.weekdays.length ? ` · ${t.weekdays.map((d) => DAYS[d]).join(', ')}` : ' · daily'}`;
};

export const keyLabel = (f) => {
  const k = f.key || {};
  const main = k.symbol || k.ticker || k.id || k.record_id || k.metric_key || k.sector || k.field
    || Object.values(k).find((v) => typeof v === 'string') || f.fingerprint.slice(0, 8);
  return f.period ? `${main} · ${f.period}` : String(main);
};

export const durationMs = (a, b) => {
  if (!a || !b) return '';
  const s = (new Date(b) - new Date(a)) / 1000;
  return s < 60 ? `${s.toFixed(1)} s` : `${Math.round(s / 60)} min`;
};

export const REPORTED = 'reported';
export const GENERAL = 'general';
export const REPORTED_PATH = '/findings?source=reported';
export const findingPath = (fp, check) => (check === REPORTED ? `${REPORTED_PATH}&box=all&fp=${fp}`
  : `/findings?view=open&fp=${fp}`);

export const isSnoozed =(f, now = Date.now()) => !!f.muted_until && new Date(f.muted_until).getTime() > now;

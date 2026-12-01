const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const WIB_OFFSET = 7;
const pad = (n) => String(n).padStart(2, '0');
const step = (f) => f.match(/^\*\/(\d+)$/)?.[1];

const expand = (f) => {
  const out = [];
  for (const part of f.split(',')) {
    const m = part.match(/^(\d+)(?:-(\d+))?$/);
    if (!m) return null;
    for (let i = Number(m[1]); i <= Number(m[2] ?? m[1]); i += 1) out.push(i);
  }
  return out;
};

const dayNames = (days) => (days.length === 7 ? 'Daily' : days.join() === '1,2,3,4,5' ? 'Weekdays'
  : days.join() === '0,6' ? 'Weekends' : days.map((d) => DAYS[d]).join(', '));

export function describeCron(cron) {
  const raw = `${cron} UTC`;
  const [mi, h, dom, mon, dow] = cron.trim().split(/\s+/);
  if (mon !== '*') return raw;
  const everyDay = dom === '*' && dow === '*';
  if (h === '*' && step(mi)) return everyDay ? `Every ${step(mi)} min` : raw;
  const minute = /^\d+$/.test(mi) ? Number(mi) : null;
  if (minute == null) return raw;
  if (h === '*') return everyDay ? `Hourly at :${pad(minute)}` : raw;
  if (step(h)) return everyDay ? `Every ${step(h)} hours` : raw;
  const hours = expand(h);
  if (!hours) return raw;
  const local = hours.map((x) => x + WIB_OFFSET);
  const shift = local[0] >= 24 ? 1 : 0;
  const times = `${local.map((x) => `${pad(x % 24)}:${pad(minute)}`).join(', ')} WIB`;
  if (everyDay) return `Daily · ${times}`;
  if (local.some((x) => (x >= 24 ? 1 : 0) !== shift)) return raw;
  if (dom === '*') {
    const days = expand(dow);
    if (!days) return raw;
    const shifted = [...new Set(days.map((d) => (d + shift) % 7))].sort();
    return `${dayNames(shifted)} · ${times}`;
  }
  const dates = dow === '*' && expand(dom);
  if (!dates) return raw;
  return `Monthly on day ${dates.map((d) => d + shift).join(', ')} · ${times}`;
}

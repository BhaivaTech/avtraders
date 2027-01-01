// src/utils/analyticsRange.js
// Date ranges for the admin Analytics page. Days are counted in Indian time
// (day number = whole days since 1 Jan 1970 in IST), whatever time zone the
// web server or the database runs in.

const DAY = 86400;
export const IST_OFFSET = 19800; // +05:30

export const RANGES = ['7d', '30d', '90d', '12m'];

export const dayNumber = (date) => Math.floor((date.getTime() / 1000 + IST_OFFSET) / DAY);
/** Unix seconds at which an Indian day starts. */
export const dayStart = (day) => day * DAY - IST_OFFSET;
const isoDay = (day) => new Date(day * DAY * 1000).toISOString().slice(0, 10);

/**
 * Splits a range ending today into columns: days for 7d/30d, weeks for 90d,
 * calendar months for 12m. prevStart is the start of the equally long period before it.
 */
export function buildRange(range, now = new Date()) {
  const today = dayNumber(now);
  const buckets = [];

  if (range === '12m') {
    const d = new Date(today * DAY * 1000);
    for (let i = 11; i >= 0; i--) {
      const from = Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - i, 1) / 1000 / DAY;
      const next = Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - i + 1, 1) / 1000 / DAY;
      buckets.push({ from, to: Math.min(next - 1, today) });
    }
  } else {
    const [count, size] = { '7d': [7, 1], '30d': [30, 1], '90d': [13, 7] }[range];
    for (let i = count - 1; i >= 0; i--) {
      const to = today - i * size;
      buckets.push({ from: to - size + 1, to });
    }
  }

  const start = buckets[0].from;
  const days = today - start + 1;
  return { unit: range === '12m' ? 'month' : range === '90d' ? 'week' : 'day', buckets, start, prevStart: start - days, days };
}

/** Adds up rows of { day, ...numbers } into the range's columns and into totals. */
export function sumIntoRange({ buckets, start }, rows, keys) {
  const zero = () => Object.fromEntries(keys.map((k) => [k, 0]));
  const columns = buckets.map((b) => ({ from: isoDay(b.from), to: isoDay(b.to), ...zero() }));
  const totals = zero();
  const previous = zero();
  for (const row of rows) {
    const day = Number(row.day);
    const column = day < start ? null : columns[buckets.findIndex((b) => day >= b.from && day <= b.to)];
    if (day >= start && !column) continue; // dated in the future
    for (const k of keys) {
      const n = Number(row[k] || 0);
      if (column) { column[k] += n; totals[k] += n; } else previous[k] += n;
    }
  }
  return { columns, totals, previous };
}

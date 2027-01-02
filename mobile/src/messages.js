// Turns server chat rows into what the screens show. No React here, so it can be tested alone.

export function parseMeta(meta) {
  if (meta && typeof meta === 'object') return meta;
  try { return JSON.parse(meta || '{}') || {}; } catch { return {}; }
}

export function paymentState(meta) {
  const s = String(meta.payment_status || '').toUpperCase();
  if (['PAID', 'COMPLETED', 'SUCCESS'].includes(s)) return 'paid';
  if (['PENDING', 'PROCESSING', 'INITIATED'].includes(s)) return 'pending';
  return 'unpaid';
}

const SPRAY = [['date', 'Last spray'], ['chemical', 'Medicine used'], ['dosage', 'Dose']];

export function toBubble(row) {
  const meta = parseMeta(row.meta);
  const isQuote = meta.amount !== undefined && meta.amount !== null;
  return {
    id: row.id,
    from: row.sender_role,
    text: row.text || '',
    at: row.created_at,
    file: row.file_path || null,
    kind: row.file_path ? (row.kind || 'other') : null,
    seconds: Number(row.duration_seconds) || 0,
    fileName: meta.original_name || row.original_name || null,
    quote: isQuote ? { amount: Number(meta.amount), state: paymentState(meta) } : null,
    spray: meta.spray ? SPRAY.filter(([k]) => meta.spray[k]).map(([k, label]) => [label, meta.spray[k]]) : [],
  };
}

const sameDay = (a, b) => a.toDateString() === b.toDateString();

export function dayLabel(value, now = new Date()) {
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '';
  if (sameDay(d, now)) return 'Today';
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (sameDay(d, yesterday)) return 'Yesterday';
  return `${d.getDate()} ${['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][d.getMonth()]} ${d.getFullYear()}`;
}

export function timeLabel(value) {
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '';
  const h = d.getHours();
  return `${h % 12 || 12}:${String(d.getMinutes()).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`;
}

/** Seconds as minutes and seconds: 75 becomes 1:15. */
export const clock = (seconds) => `${Math.floor((seconds || 0) / 60)}:${String(Math.floor((seconds || 0) % 60)).padStart(2, '0')}`;

/** Newest first (for an inverted list), marking the first message of each day. */
export function toList(rows, now) {
  let previous = null;
  return rows.map((row) => {
    const b = toBubble(row);
    const day = dayLabel(b.at, now);
    b.day = day !== previous ? day : null;
    previous = day;
    return b;
  }).reverse();
}

/** Splits text into plain parts and http(s) links. */
export const textParts = (text) => text.split(/(https?:\/\/[^\s<>"]+)/g).filter(Boolean)
  .map((t) => ({ text: t, link: /^https?:\/\//.test(t) }));

export function rupees(amount) {
  const n = Number(amount || 0);
  return `₹${n.toLocaleString('en-IN', { minimumFractionDigits: Number.isInteger(n) ? 0 : 2, maximumFractionDigits: 2 })}`;
}

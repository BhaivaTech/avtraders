// Words and dates on the admin screens. No React here, so it can be tested alone.
import { dayLabel, timeLabel } from '../messages.js';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export const dateTime = (value, now) => [dayLabel(value, now), timeLabel(value)].filter(Boolean).join(', ');
export const plural = (n, one, many) => `${Number(n).toLocaleString('en-IN')} ${Number(n) === 1 ? one : many}`;

/** What happened with a farmer's ebooks, counted once per ebook: [[tone, words], ...]. */
export function ebookTags({ bought, not_downloaded: waiting, pending, failed }) {
  const tags = [];
  if (pending) tags.push(['warn', `${pending} payment not finished`]);
  if (failed) tags.push(['bad', `${failed} payment failed`]);
  if (bought && !waiting) tags.push(['good', `${bought} bought · downloaded`]);
  else if (bought) tags.push(['warn', `${bought} bought · ${waiting === bought ? '' : `${waiting} `}not downloaded`]);
  return tags.length ? tags : [['off', 'No ebook order yet']];
}

/** What happened with one ebook order: [tone, words]. */
export function orderTag({ status, download_count: downloads }) {
  if (status === 'pending') return ['warn', 'Payment not finished'];
  if (status === 'failed') return ['bad', 'Payment failed'];
  return downloads ? ['good', 'Paid, downloaded'] : ['warn', 'Paid, not downloaded'];
}

/** What one chart column covers. `from` and `to` are Indian days like 2027-01-31. */
export function columnLabel({ from, to }, unit) {
  const [year, month, day] = from.split('-').map(Number);
  if (unit === 'month') return `${MONTHS[month - 1]} ${year}`;
  const first = `${day} ${MONTHS[month - 1]}`;
  if (unit === 'day') return first;
  const [, lastMonth, lastDay] = to.split('-').map(Number);
  return `${first} to ${lastDay} ${MONTHS[lastMonth - 1]}`;
}

/** The real type of a dealer's file. The name it was uploaded with can be wrong. */
export function fileType(bytes) {
  const starts = (...head) => head.every((b, i) => bytes[i] === b);
  if (starts(0x25, 0x50, 0x44, 0x46)) return ['application/pdf', 'pdf'];
  if (starts(0xff, 0xd8, 0xff)) return ['image/jpeg', 'jpg'];
  if (starts(0x89, 0x50, 0x4e, 0x47)) return ['image/png', 'png'];
  return null;
}

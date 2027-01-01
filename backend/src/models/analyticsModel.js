// src/models/analyticsModel.js
// Numbers for the admin Analytics page.
// Money counts successful payments only. Ebook sales are read through their
// payment row, so the ebook figures always add up with the total.
import { pool } from '../config/db.js';
import { IST_OFFSET, buildRange, dayStart, sumIntoRange } from '../utils/analyticsRange.js';

const istDay = (column) => `FLOOR((UNIX_TIMESTAMP(${column}) + ${IST_OFFSET}) / 86400)`;

export async function getAnalytics(rangeName, now = new Date()) {
  const range = buildRange(rangeName, now);
  const from = dayStart(range.start);
  const prev = dayStart(range.prevStart);

  const [[messages], [payments], [writers], [farmers], [statuses], [books], [waiting]] = await Promise.all([
    pool.query(
      `SELECT ${istDay('created_at')} AS day,
              SUM(sender_role = 'farmer') AS farmer_messages,
              SUM(sender_role IN ('admin', 'dealer')) AS replies
       FROM messages WHERE created_at >= FROM_UNIXTIME(?) GROUP BY day`,
      [prev]
    ),
    pool.query(
      `SELECT ${istDay('p.created_at')} AS day,
              SUM(p.amount) AS revenue,
              COUNT(*) AS paid,
              SUM(IF(o.id IS NULL, 0, p.amount)) AS ebook_revenue,
              COUNT(o.id) AS ebook_copies
       FROM payments p LEFT JOIN ebook_orders o ON o.payment_id = p.id
       WHERE p.status = 'success' AND p.created_at >= FROM_UNIXTIME(?) GROUP BY day`,
      [prev]
    ),
    pool.query(
      `SELECT COUNT(DISTINCT IF(m.created_at >= FROM_UNIXTIME(?), c.user_id, NULL)) AS current_count,
              COUNT(DISTINCT IF(m.created_at <  FROM_UNIXTIME(?), c.user_id, NULL)) AS previous_count
       FROM messages m JOIN chats c ON c.id = m.chat_id
       WHERE m.sender_role = 'farmer' AND m.created_at >= FROM_UNIXTIME(?)`,
      [from, from, prev]
    ),
    pool.query(
      `SELECT ${istDay('created_at')} AS day, COUNT(*) AS new_farmers
       FROM users WHERE role = 'farmer' AND created_at >= FROM_UNIXTIME(?) GROUP BY day`,
      [prev]
    ),
    pool.query(
      `SELECT status, COUNT(*) AS count, COALESCE(SUM(amount), 0) AS amount
       FROM payments WHERE created_at >= FROM_UNIXTIME(?) GROUP BY status`,
      [from]
    ),
    pool.query(
      `SELECT e.id, e.crop, e.title, e.status,
              COUNT(p.id) AS copies, COALESCE(SUM(p.amount), 0) AS revenue
       FROM ebooks e
       LEFT JOIN ebook_orders o ON o.ebook_id = e.id
       LEFT JOIN payments p ON p.id = o.payment_id AND p.status = 'success' AND p.created_at >= FROM_UNIXTIME(?)
       GROUP BY e.id, e.crop, e.title, e.status
       HAVING copies > 0 OR e.status = 'published'
       ORDER BY copies DESC, revenue DESC, e.id`,
      [from]
    ),
    pool.query(
      `SELECT COUNT(*) AS count
       FROM ebook_orders o JOIN payments p ON p.id = o.payment_id
       WHERE p.status = 'success' AND p.created_at >= FROM_UNIXTIME(?) AND o.download_count = 0`,
      [from]
    ),
  ]);

  const m = sumIntoRange(range, messages, ['farmer_messages', 'replies']);
  const p = sumIntoRange(range, payments, ['revenue', 'paid', 'ebook_revenue', 'ebook_copies']);
  const f = sumIntoRange(range, farmers, ['new_farmers']);

  const status = { success: { count: 0, amount: 0 }, pending: { count: 0, amount: 0 }, failed: { count: 0, amount: 0 } };
  for (const row of statuses) {
    if (status[row.status]) status[row.status] = { count: Number(row.count), amount: Number(row.amount) };
  }

  return {
    range: rangeName,
    unit: range.unit,
    days: range.days,
    columns: m.columns.map((c, i) => ({ ...c, ...p.columns[i] })),
    totals: { ...m.totals, ...p.totals, ...f.totals, active_farmers: Number(writers[0].current_count) },
    previous: { ...m.previous, ...p.previous, ...f.previous, active_farmers: Number(writers[0].previous_count) },
    payments: status,
    ebooks: {
      not_downloaded: Number(waiting[0].count),
      books: books.map((b) => ({ ...b, copies: Number(b.copies), revenue: Number(b.revenue) })),
    },
  };
}

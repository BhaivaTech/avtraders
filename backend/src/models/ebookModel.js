// src/models/ebookModel.js
// All DB queries for the 'ebooks' and 'ebook_orders' tables.

import { pool } from '../config/db.js';

/* ---------------------------- Catalogue ---------------------------- */

export async function listEbooks({ includeHidden = false } = {}) {
  const [rows] = await pool.query(
    `SELECT * FROM ebooks ${includeHidden ? '' : "WHERE status <> 'hidden'"} ORDER BY id`
  );
  return rows;
}

export async function getEbook(id) {
  const [[row]] = await pool.query('SELECT * FROM ebooks WHERE id = ?', [id]);
  return row || null;
}

export async function insertEbook(book) {
  const [r] = await pool.query(
    `INSERT INTO ebooks (slug, crop, title, subtitle, price, cover_url, file_name, original_name, file_name_kn, original_name_kn, status)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [book.slug, book.crop, book.title, book.subtitle, book.price, book.cover_url,
      book.file_name, book.original_name, book.file_name_kn, book.original_name_kn, book.status]
  );
  return r.insertId;
}

export async function updateEbook(id, book) {
  await pool.query(
    `UPDATE ebooks SET crop = ?, title = ?, subtitle = ?, price = ?, cover_url = ?,
       file_name = ?, original_name = ?, file_name_kn = ?, original_name_kn = ?, status = ?
     WHERE id = ?`,
    [book.crop, book.title, book.subtitle, book.price, book.cover_url,
      book.file_name, book.original_name, book.file_name_kn, book.original_name_kn, book.status, id]
  );
}

/* ----------------------------- Orders ------------------------------ */

/** Creates the payment row and its ebook order together. */
export async function createEbookOrder({ ebookId, userId, mobile, amount, ownerPassword }) {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [pay] = await conn.query(
      "INSERT INTO payments (chat_id, provider, status, amount, meta) VALUES (NULL, 'phonepe', 'pending', ?, JSON_OBJECT())",
      [amount]
    );
    const [order] = await conn.query(
      'INSERT INTO ebook_orders (ebook_id, user_id, mobile, amount, payment_id, owner_password) VALUES (?, ?, ?, ?, ?, ?)',
      [ebookId, userId, mobile, amount, pay.insertId, ownerPassword]
    );
    await conn.commit();
    return { paymentId: pay.insertId, orderId: order.insertId };
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}

/** Copies the payment's state to its ebook order. A paid order never goes back. */
export async function syncEbookOrder(paymentId) {
  await pool.query(
    `UPDATE ebook_orders o JOIN payments p ON p.id = o.payment_id
     SET o.paid_at = COALESCE(o.paid_at, UTC_TIMESTAMP()), o.status = 'paid'
     WHERE p.id = ? AND p.status = 'success'`,
    [paymentId]
  );
  await pool.query(
    `UPDATE ebook_orders o JOIN payments p ON p.id = o.payment_id
     SET o.status = p.status
     WHERE p.id = ? AND p.status IN ('pending','failed') AND o.status <> 'paid'`,
    [paymentId]
  );
}

export async function countPaidOrders() {
  const [[row]] = await pool.query("SELECT COUNT(*) AS n FROM ebook_orders WHERE status = 'paid'");
  return Number(row.n);
}

export async function hasPaidEbook(userId, ebookId) {
  const [[row]] = await pool.query(
    "SELECT id FROM ebook_orders WHERE user_id = ? AND ebook_id = ? AND status = 'paid' LIMIT 1",
    [userId, ebookId]
  );
  return !!row;
}

/** Recent unconfirmed orders, whose real state should be checked with PhonePe. */
export async function listPendingOrders(userId, ebookId = null) {
  const [rows] = await pool.query(
    `SELECT o.id, o.ebook_id, o.amount, o.payment_id, p.meta
     FROM ebook_orders o JOIN payments p ON p.id = o.payment_id
     WHERE o.user_id = ? AND o.status = 'pending' AND o.created_at > NOW() - INTERVAL 7 DAY
       ${ebookId ? 'AND o.ebook_id = ?' : ''}
     ORDER BY o.id DESC LIMIT 5`,
    ebookId ? [userId, ebookId] : [userId]
  );
  return rows;
}

export async function listFarmerOrders(userId) {
  const [rows] = await pool.query(
    `SELECT o.id, o.ebook_id, o.mobile, o.amount, o.status, o.paid_at, o.created_at,
            e.crop, e.title, e.subtitle, e.cover_url, e.file_name, e.file_name_kn
     FROM ebook_orders o JOIN ebooks e ON e.id = o.ebook_id
     WHERE o.user_id = ? AND (o.status = 'paid' OR (o.status = 'pending' AND o.created_at > NOW() - INTERVAL 7 DAY))
     ORDER BY o.id DESC`,
    [userId]
  );
  return rows;
}

export async function getPaidOrderForUser(orderId, userId) {
  const [[row]] = await pool.query(
    `SELECT o.id, o.mobile, o.owner_password, e.crop, e.title, e.file_name, e.file_name_kn
     FROM ebook_orders o JOIN ebooks e ON e.id = o.ebook_id
     WHERE o.id = ? AND o.user_id = ? AND o.status = 'paid'`,
    [orderId, userId]
  );
  return row || null;
}

export async function recordDownload(orderId) {
  await pool.query(
    'UPDATE ebook_orders SET download_count = download_count + 1, last_download_at = UTC_TIMESTAMP() WHERE id = ?',
    [orderId]
  );
}

export async function listBuyers({ page = 1, limit = 50, status = 'paid', downloaded, ebookId, q } = {}) {
  const where = [];
  const params = [];
  if (ebookId) { where.push('o.ebook_id = ?'); params.push(ebookId); }
  if (q) {
    const like = `%${q.replace(/[\\%_]/g, '\\$&')}%`;
    where.push('(o.mobile LIKE ? OR u.name LIKE ? OR p.txn_id LIKE ?)');
    params.push(like, like, like);
  }
  const filters = () => (where.length ? `WHERE ${where.join(' AND ')}` : '');
  const tables = `FROM ebook_orders o
     JOIN ebooks e ON e.id = o.ebook_id
     LEFT JOIN users u ON u.id = o.user_id
     LEFT JOIN payments p ON p.id = o.payment_id`;
  // Counted before the status and download filters, so every button keeps its own number.
  const [[counts]] = await pool.query(
    `SELECT COALESCE(SUM(o.status = 'paid'), 0) AS bought,
            COALESCE(SUM(o.status = 'paid' AND o.download_count > 0), 0) AS downloaded ${tables} ${filters()}`,
    params
  );
  if (status !== 'all') { where.push('o.status = ?'); params.push(status); }
  if (downloaded === 'yes') where.push('o.download_count > 0');
  if (downloaded === 'no') where.push('o.download_count = 0');
  const from = `${tables} ${filters()}`;
  const [rows] = await pool.query(
    `SELECT o.id, o.mobile, u.name AS farmer_name, e.crop, e.title, o.amount, o.status,
            o.paid_at, o.created_at, o.download_count, o.last_download_at, p.txn_id
     ${from} ORDER BY o.id DESC LIMIT ? OFFSET ?`,
    [...params, limit, (page - 1) * limit]
  );
  const [[sum]] = await pool.query(
    `SELECT COUNT(*) AS total, COALESCE(SUM(CASE WHEN o.status = 'paid' THEN o.amount ELSE 0 END), 0) AS revenue ${from}`,
    params
  );
  return {
    rows, total: Number(sum.total), revenue: Number(sum.revenue), page, limit,
    bought: Number(counts.bought), downloaded: Number(counts.downloaded),
  };
}

/** One row per farmer who paid for an ebook: how many they bought and how many they never opened. */
export async function summariseBuyers() {
  const [rows] = await pool.query(
    `SELECT u.id AS user_id, u.name, u.mobile, u.blocked, COUNT(*) AS bought, SUM(o.download_count = 0) AS not_downloaded
     FROM ebook_orders o JOIN users u ON u.id = o.user_id
     WHERE o.status = 'paid' GROUP BY u.id, u.name, u.mobile, u.blocked`
  );
  return rows.map((r) => ({ ...r, bought: Number(r.bought), not_downloaded: Number(r.not_downloaded) }));
}

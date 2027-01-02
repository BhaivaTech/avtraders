// src/models/userModel.js
// All DB queries for 'users' and 'farmer_profiles' tables.

import { pool } from '../config/db.js';
import { normalizeMobile10 } from '../utils/msisdn.js';

/* ------------------------------------------------------------------ */
/*  Users                                                                */
/* ------------------------------------------------------------------ */

export async function findUserByMobile(mobile) {
  const [rows] = await pool.query(
    'SELECT id, name, address, role, is_verified, blocked, mobile, whatsapp FROM users WHERE mobile=? LIMIT 1',
    [mobile]
  );
  return rows[0] || null;
}

export async function findUserById(id) {
  const [rows] = await pool.query(
    'SELECT id, name, mobile, whatsapp FROM users WHERE id=? LIMIT 1',
    [id]
  );
  return rows[0] || null;
}

export async function checkUserExists(mobile) {
  const [rows] = await pool.query(
    'SELECT id, name, address, role, is_verified, blocked FROM users WHERE mobile=? LIMIT 1',
    [mobile]
  );
  return { exists: rows.length > 0, user: rows[0] || null };
}

export async function createUser(mobile, role, name, address) {
  await pool.query(
    'INSERT INTO users (mobile, role, name, address, is_verified) VALUES (?,?,?,?,1)',
    [mobile, role, name || null, address || null]
  );
}

export async function updateUser(id, name, address, role) {
  await pool.query(
    'UPDATE users SET name=COALESCE(?, name), address=COALESCE(?, address), role=COALESCE(?, role), is_verified=1 WHERE id=?',
    [name || null, address || null, role || null, id]
  );
}

export async function updateUserNameWhatsapp(id, name, whatsapp, conn = pool) {
  await conn.query(
    'UPDATE users SET name = ?, whatsapp = ? WHERE id = ?',
    [name, whatsapp || null, id]
  );
}

export async function getFullUserByMobile(mobile) {
  const [rows] = await pool.query(
    'SELECT id, role, name, address, mobile, is_verified, blocked FROM users WHERE mobile=? LIMIT 1',
    [mobile]
  );
  return rows[0] || null;
}

/* ------------------------------------------------------------------ */
/*  Farmers list (ADMIN)                                                 */
/* ------------------------------------------------------------------ */

// Each farmer's ebooks, counted once per ebook by its newest order. A failed try that
// was paid later counts only as bought, so nobody is called about a payment they made.
const FARMER_EBOOKS = `
  SELECT user_id,
         SUM(state = 'paid') AS bought,
         SUM(state = 'paid' AND downloads = 0) AS not_downloaded,
         SUM(state = 'pending') AS pending,
         SUM(state = 'failed') AS failed,
         MAX(last_order_at) AS last_order_at
  FROM (
    SELECT user_id, SUM(download_count) AS downloads, MAX(created_at) AS last_order_at,
           IF(SUM(status = 'paid') > 0, 'paid', SUBSTRING_INDEX(GROUP_CONCAT(status ORDER BY id DESC), ',', 1)) AS state
    FROM ebook_orders GROUP BY user_id, ebook_id
  ) AS per_ebook
  GROUP BY user_id`;

const FARMER_FILTERS = {
  bought: 'e.bought > 0',
  not_downloaded: 'e.not_downloaded > 0',
  pending: 'e.pending > 0',
  failed: 'e.failed > 0',
  no_order: 'e.user_id IS NULL',
  blocked: 'u.blocked = 1',
};

/** Everyone who ever logged in as a farmer, newest activity first, with or without messages or orders. */
export async function listFarmers({ page = 1, limit = 50, show, q } = {}) {
  const where = ["u.role = 'farmer'"];
  const params = [];
  if (q) {
    const like = `%${q.replace(/[\\%_]/g, '\\$&')}%`;
    where.push('(u.name LIKE ? OR fp.full_name LIKE ? OR u.mobile LIKE ? OR fp.village LIKE ?)');
    params.push(like, like, like, like);
  }
  const from = `FROM users u
     LEFT JOIN farmer_profiles fp ON fp.user_id = u.id
     LEFT JOIN (${FARMER_EBOOKS}) e ON e.user_id = u.id`;
  // Counted before the filter, so every button keeps its own number.
  const [[counted]] = await pool.query(
    `SELECT COUNT(*) AS \`all\`,
            ${Object.entries(FARMER_FILTERS).map(([key, rule]) => `COALESCE(SUM(${rule}), 0) AS ${key}`).join(', ')}
     ${from} WHERE ${where.join(' AND ')}`,
    params
  );
  const counts = Object.fromEntries(Object.entries(counted).map(([key, n]) => [key, Number(n)]));
  if (FARMER_FILTERS[show]) where.push(FARMER_FILTERS[show]);
  const [rows] = await pool.query(
    `SELECT u.id, COALESCE(NULLIF(fp.full_name, ''), u.name) AS name, u.mobile, u.blocked, u.created_at AS joined_at,
            fp.village, fp.taluk, fp.district,
            COALESCE(e.bought, 0) AS bought, COALESCE(e.not_downloaded, 0) AS not_downloaded,
            COALESCE(e.pending, 0) AS pending, COALESCE(e.failed, 0) AS failed,
            (SELECT c.id FROM chats c
             WHERE c.user_id = u.id AND EXISTS (SELECT 1 FROM messages m WHERE m.chat_id = c.id AND m.deleted_for_admin = 0)
             ORDER BY c.id DESC LIMIT 1) AS chat_id
     ${from} WHERE ${where.join(' AND ')}
     ORDER BY GREATEST(u.created_at, COALESCE(e.last_order_at, u.created_at)) DESC, u.id DESC
     LIMIT ? OFFSET ?`,
    [...params, limit, (page - 1) * limit]
  );
  return {
    rows: rows.map((r) => ({
      ...r, blocked: !!r.blocked, bought: Number(r.bought), not_downloaded: Number(r.not_downloaded),
      pending: Number(r.pending), failed: Number(r.failed),
    })),
    total: counts[FARMER_FILTERS[show] ? show : 'all'], counts, page, limit,
  };
}

/* ------------------------------------------------------------------ */
/*  Farmer Profiles                                                      */
/* ------------------------------------------------------------------ */

export async function getFarmerProfile(userId) {
  const [rows] = await pool.query(
    `SELECT id, user_id, full_name, mobile, whatsapp, village, taluk,
            district, pincode, land_size, crops_text, created_at, updated_at
     FROM farmer_profiles WHERE user_id=? LIMIT 1`,
    [userId]
  );
  return rows[0] || null;
}

export async function upsertFarmerProfile(userId, mobile, data, conn = pool) {
  const { full_name, whatsapp, village, taluk, district, pincode, land_size, crops_text } = data;
  await conn.query(
    `INSERT INTO farmer_profiles
       (user_id, full_name, mobile, whatsapp, village, taluk, district, pincode, land_size, crops_text)
     VALUES (?,?,?,?,?,?,?,?,?,?)
     ON DUPLICATE KEY UPDATE
       full_name  = VALUES(full_name),
       whatsapp   = VALUES(whatsapp),
       village    = VALUES(village),
       taluk      = VALUES(taluk),
       district   = VALUES(district),
       pincode    = VALUES(pincode),
       land_size  = VALUES(land_size),
       crops_text = VALUES(crops_text)`,
    [userId, full_name, mobile, whatsapp || null, village, taluk, district, pincode, land_size || null, crops_text || null]
  );
}

export async function getFarmerProfileWithUser(userId) {
  const [rows] = await pool.query(
    `SELECT 
       u.id AS user_id,
       COALESCE(fp.full_name, u.name) AS full_name,
       u.mobile,
       COALESCE(fp.whatsapp, u.whatsapp) AS whatsapp,
       fp.village,
       fp.taluk,
       fp.district,
       fp.pincode,
       fp.land_size,
       fp.crops_text
     FROM users u
     LEFT JOIN farmer_profiles fp ON fp.user_id = u.id
     WHERE u.id = ?
     ORDER BY fp.id DESC
     LIMIT 1`,
    [userId]
  );
  return rows[0] || null;
}

export async function getFarmerProfileByMobile(mobile) {
  const [rows] = await pool.query(
    `SELECT 
       u.id AS user_id,
       COALESCE(fp.full_name, u.name)    AS full_name,
       u.name                            AS account_name,
       u.mobile,
       COALESCE(fp.whatsapp, u.whatsapp) AS whatsapp,
       fp.village,
       fp.taluk,
       fp.district,
       fp.pincode,
       fp.land_size,
       fp.crops_text
     FROM users u
     LEFT JOIN farmer_profiles fp ON fp.user_id = u.id
     WHERE u.mobile = ?
     ORDER BY fp.id DESC
     LIMIT 1`,
    [mobile]
  );
  return rows[0] || null;
}

// src/models/appDeviceModel.js
// Phones that receive notifications from the farmer and admin Android apps.

import { pool } from '../config/db.js';
import { ROLE_PERMISSIONS, hasPermission } from '../config/rbac.js';

/** One row per phone token; logging in as someone else on that phone moves it. */
export async function saveDevice({ token, app, userId = null, adminEmail = null }) {
  await pool.query(
    `INSERT INTO app_devices (token, app, user_id, admin_email) VALUES (?,?,?,?)
     ON DUPLICATE KEY UPDATE app = VALUES(app), user_id = VALUES(user_id),
                             admin_email = VALUES(admin_email), last_seen_at = NOW()`,
    [token, app, userId, adminEmail]
  );
}

export async function removeDevice(token, { userId = null, adminEmail = null }) {
  await pool.query(
    'DELETE FROM app_devices WHERE token = ? AND (user_id = ? OR admin_email = ?)',
    [token, userId, adminEmail]
  );
}

export async function dropToken(token) {
  await pool.query('DELETE FROM app_devices WHERE token = ?', [token]);
}

export async function farmerTokensForChat(chatId) {
  const [rows] = await pool.query(
    `SELECT d.token FROM chats c
       JOIN users u ON u.id = c.user_id AND u.blocked = 0
       JOIN app_devices d ON d.user_id = u.id AND d.app = 'farmer'
      WHERE c.id = ?`,
    [chatId]
  );
  return rows.map((r) => r.token);
}

/** Phones of active admins whose role may read chats. */
export async function adminTokensForChats() {
  const roles = Object.keys(ROLE_PERMISSIONS).filter((r) => hasPermission(r, 'chats'));
  const [rows] = await pool.query(
    `SELECT d.token FROM app_devices d
       JOIN admin_users a ON a.email = d.admin_email AND a.is_active = 1
      WHERE d.app = 'admin' AND a.role IN (?)`,
    [roles]
  );
  return rows.map((r) => r.token);
}

export async function chatSummary(chatId) {
  const [rows] = await pool.query(
    'SELECT c.id, u.name, u.mobile FROM chats c JOIN users u ON u.id = c.user_id WHERE c.id = ? LIMIT 1',
    [chatId]
  );
  return rows[0] || null;
}

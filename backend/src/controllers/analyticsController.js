// src/controllers/analyticsController.js
import { getAnalytics } from '../models/analyticsModel.js';
import { RANGES } from '../utils/analyticsRange.js';
import logger from '../utils/logger.js';

/*  GET /api/admin/analytics?range=7d|30d|90d|12m  */
export async function adminAnalytics(req, res) {
  const range = RANGES.includes(req.query.range) ? req.query.range : '90d';
  try {
    return res.json({ ok: true, analytics: await getAnalytics(range) });
  } catch (err) {
    logger.error({ err }, '[admin] analytics failed');
    return res.status(500).json({ ok: false, message: 'Failed to load analytics' });
  }
}

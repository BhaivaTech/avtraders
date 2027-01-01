// src/routes/app.js
// Endpoints used only by the Android apps.
import express from 'express';
import { z } from 'zod';
import { ensureAdminSession, requireFarmerOrAdminSession, requirePermission } from '../middlewares/auth.js';
import { validateBody } from '../middlewares/validate.js';
import { chatSummary, removeDevice, saveDevice } from '../models/appDeviceModel.js';

const router = express.Router();
const deviceSchema = z.object({ token: z.string().trim().min(20).max(512).regex(/^\S+$/) });

const owner = (req) => (req.session.admin
  ? { app: 'admin', adminEmail: req.session.adminEmail }
  : { app: 'farmer', userId: req.session.farmer?.id || req.session.user?.id });
const handle = (fn) => (req, res, next) => fn(req, res).catch(next);

router.use(requireFarmerOrAdminSession);

router.post('/device', validateBody(deviceSchema), handle(async (req, res) => {
  await saveDevice({ token: req.body.token, ...owner(req) });
  res.json({ ok: true });
}));

router.post('/device/remove', validateBody(deviceSchema), handle(async (req, res) => {
  await removeDevice(req.body.token, owner(req));
  res.json({ ok: true });
}));

// Admin app: who a chat belongs to, when it is opened from a notification
router.get('/chat/:id', ensureAdminSession, requirePermission('chats'), handle(async (req, res) => {
  const chat = await chatSummary(Number(req.params.id) || 0);
  if (!chat) return res.status(404).json({ ok: false, message: 'This chat no longer exists.' });
  return res.json({ ok: true, chat });
}));

export default router;

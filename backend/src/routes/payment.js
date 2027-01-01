// src/routes/payment.js
import express from 'express';
import {
  createPayment,
  iframeToken,
  phonePeReturn,
  webhook,
  getPaymentStatus,
  debugConfig,
} from '../controllers/paymentController.js';
import { ensureAdminSession, requireFarmerOrAdminSession } from '../middlewares/auth.js';
import { validateBody } from '../middlewares/validate.js';
import { createPaymentSchema } from '../validations/schemas.js';

const router = express.Router();

router.post('/create', requireFarmerOrAdminSession, validateBody(createPaymentSchema), createPayment);
router.get('/iframe-token', requireFarmerOrAdminSession, iframeToken);
router.all('/phonepe/return', phonePeReturn);
// JSON is parsed by server.js; raw() covers any other content type.
router.post('/webhook', express.raw({ type: '*/*', limit: '1mb' }), webhook);
router.get('/status/:paymentId', requireFarmerOrAdminSession, getPaymentStatus);
// Protected: admin session required to view payment config
router.get('/debug/config', ensureAdminSession, debugConfig);

export default router;

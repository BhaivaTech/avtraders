// src/routes/auth.js
import express from 'express';
import {
  checkExists,
  sendOtp,
  verifyOtp,
  getFarmerProfileSelf,
  saveFarmerProfileSelf,
  me,
  logout,
} from '../controllers/authController.js';
import { requireFarmerSession } from '../middlewares/auth.js';
import { validateBody } from '../middlewares/validate.js';
import { farmerOtpSendByMobileLimiter, farmerOtpVerifyByMobileLimiter } from '../middlewares/rateLimiter.js';
import {
  sendOtpSchema,
  verifyOtpSchema,
  saveFarmerProfileSchema,
} from '../validations/schemas.js';

const router = express.Router();
const otpSendLimiter = farmerOtpSendByMobileLimiter();

router.get('/exists/:mobile', checkExists);
router.post(
  '/send-otp',
  validateBody(sendOtpSchema),
  otpSendLimiter,
  sendOtp
);
router.post(
  '/resend-otp',
  validateBody(sendOtpSchema),
  otpSendLimiter,
  sendOtp
);
router.post(
  '/verify-otp',
  validateBody(verifyOtpSchema),
  farmerOtpVerifyByMobileLimiter(),
  verifyOtp
);
router.get('/farmer-profile', requireFarmerSession, getFarmerProfileSelf);
router.post('/farmer-profile', requireFarmerSession, validateBody(saveFarmerProfileSchema), saveFarmerProfileSelf);
router.get('/me', me);
router.post('/logout', requireFarmerSession, logout);

export default router;

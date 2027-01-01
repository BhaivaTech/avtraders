// src/routes/ebooks.js
import express from 'express';
import { ensureAdminSession, requireFarmerSession, requirePermission } from '../middlewares/auth.js';
import { adminMutationLimiter } from '../middlewares/rateLimiter.js';
import { ebookUpload } from '../middlewares/upload.js';
import * as c from '../controllers/ebookController.js';

const router = express.Router();
const { handle } = c;

router.get('/', handle(c.listShop));

// Farmer: buy and download
router.get('/mine', requireFarmerSession, handle(c.listMine));
router.post('/:id/buy', requireFarmerSession, handle(c.buyEbook));
router.post('/orders/:id/prepare', requireFarmerSession, handle(c.prepareDownload));
router.get('/orders/:id/download', requireFarmerSession, handle(c.downloadEbook));

// Admin: catalogue ('ebooks') and who bought what ('payments')
router.get('/admin', ensureAdminSession, requirePermission('payments'), handle(c.adminList));
router.get('/admin/buyers', ensureAdminSession, requirePermission('payments'), handle(c.adminBuyers));
router.get('/admin/buyers/summary', ensureAdminSession, requirePermission('payments'), handle(c.adminBuyerSummary));
const canEdit = [ensureAdminSession, requirePermission('ebooks'), adminMutationLimiter(), ebookUpload];
router.post('/admin', canEdit, handle(c.adminSave));
router.put('/admin/:id', canEdit, handle(c.adminSave));

export default router;

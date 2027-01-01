// src/controllers/paymentController.js
// Business logic for payment (PhonePe) endpoints.

import { phonepeApi } from '../routes/phonepe-api.js';
import {
  insertPayment,
  updatePaymentMeta,
  getPaymentWithOwner,
  getPaymentMetaById,
  findPaymentByMerchantOrderId,
} from '../models/paymentModel.js';
import { syncQuotationPaymentState, getQuotationById } from '../models/quotationModel.js';
import { parseMeta, settlePayment, syncPaymentTargets } from '../services/paymentSettlement.js';
import { pool } from '../config/db.js';

const T = (v) => (typeof v === 'string' ? v.trim() : '');
const FRONT_BASE = T(process.env.PUBLIC_BASE_URL || 'http://localhost:5173');
const BACK_BASE = T(process.env.BACKEND_BASE_URL || 'http://localhost:5100');

const toPaise = (inr) => Math.round(Number(inr) * 100);
function makeMerchantOrderId(paymentId) { return `AV${Date.now()}_${paymentId}`.slice(0, 34); }

function assertPaymentAccess(req, paymentRow) {
  if (req.session?.admin) return;
  const userId = req.session?.farmer?.id || req.session?.user?.id;
  if (!userId || Number(paymentRow.owner_id) !== Number(userId)) {
    const err = new Error('NOT_AUTHORIZED');
    err.status = 403;
    throw err;
  }
}

/* ------------------------------------------------------------------ */
/*  POST /api/payment/create                                             */
/* ------------------------------------------------------------------ */
export async function createPayment(req, res) {
  try {
    const { chat_id, amount, mode } = req.body || {};
    const quotationIdRaw = req.body?.quotation_id ?? req.body?.quote_id ?? null;
    const quotationId = quotationIdRaw ? Number(quotationIdRaw) : null;

    if (!chat_id || amount === undefined || amount === null) {
      return res.status(400).json({ ok: false, error: 'chat_id and amount required' });
    }
    const numAmount = Number(amount);
    if (!Number.isFinite(numAmount) || numAmount <= 0) {
      return res.status(400).json({ ok: false, error: 'invalid_amount', detail: `Amount must be a positive number. Got: ${amount}` });
    }

    const [[chat]] = await pool.query('SELECT user_id AS owner_id FROM chats WHERE id=?', [chat_id]);
    if (!chat) return res.status(404).json({ ok: false, error: 'Chat not found' });
    assertPaymentAccess(req, chat);
    if (!quotationId) return res.status(400).json({ ok: false, error: 'Quotation not found. Refresh the chat and try again.' });
    const quote = await getQuotationById(quotationId);
    if (!quote || Number(quote.chat_id) !== Number(chat_id)) return res.status(400).json({ ok: false, error: 'Quotation does not belong to this chat' });
    if (quote.status === 'PAID') return res.status(409).json({ ok: false, error: 'This quotation is already paid' });
    if (Math.round(Number(quote.amount)*100) !== Math.round(numAmount*100)) return res.status(400).json({ ok: false, error: 'Payment amount does not match the quotation' });

    const amountPaise = toPaise(numAmount);
    const paymentId = await insertPayment(chat_id, numAmount);
    const merchantOrderId = makeMerchantOrderId(paymentId);
    const redirectUrl = `${BACK_BASE}/api/payment/phonepe/return?pid=${paymentId}&mo=${encodeURIComponent(merchantOrderId)}`;

    const pay = await phonepeApi.createOrder({ merchantOrderId, amountPaise, redirectUrl, metaInfo: { udf1: String(chat_id), quotation_id: quotationId ? String(quotationId) : undefined } });

    const ppRedirect = pay?.redirectUrl || null;
    const meta = { merchantOrderId, redirectUrl: ppRedirect, orderId: pay?.orderId || null, state: pay?.state || 'PENDING', expireAt: pay?.expireAt || null, quotation_id: quotationId || null };
    await updatePaymentMeta(paymentId, 'pending', meta);
    await syncQuotationPaymentState(paymentId);

    if ((mode || 'REDIRECT').toUpperCase() === 'IFRAME') {
      const tokenUrl = `${BACK_BASE}/api/payment/iframe-token?pid=${paymentId}`;
      return res.json({ ok: true, payment_id: paymentId, provider: 'phonepe', tokenUrl, merchantOrderId });
    }
    return res.json({ ok: true, payment_id: paymentId, provider: 'phonepe', redirectUrl: ppRedirect, checkoutUrl: ppRedirect, merchantOrderId });
  } catch (err) {
    if (err?.status === 403) return res.status(403).json({ ok: false, error: 'Not authorized for this chat' });
    const status = err?.status || err?.response?.status || 500;
    const detail = err?.data || err?.response?.data || err?.message || null;
    console.error('PhonePe /create error:', { status, detail });
    return res.status(500).json({ ok: false, error: `phonepe_http_${status}`, detail });
  }
}

/* ------------------------------------------------------------------ */
/*  GET /api/payment/iframe-token                                        */
/* ------------------------------------------------------------------ */
export async function iframeToken(req, res) {
  try {
    const pid = Number(req.query.pid);
    const row = await getPaymentWithOwner(pid);
    if (!row) return res.status(404).json({ ok: false });
    assertPaymentAccess(req, row);
    const meta = parseMeta(row?.meta);
    if (!meta?.redirectUrl) return res.status(404).json({ ok: false });
    return res.json({ ok: true, redirectUrl: String(meta.redirectUrl) });
  } catch (e) {
    if (e.status === 403) return res.status(403).json({ ok: false, message: e.message });
    console.error('iframe-token error:', e?.message || e);
    return res.status(500).json({ ok: false });
  }
}

/* ------------------------------------------------------------------ */
/*  ALL /api/payment/phonepe/return                                      */
/* ------------------------------------------------------------------ */
export async function phonePeReturn(req, res) {
  try {
    const paymentId = Number(req.query.pid || req.body?.pid);
    const merchantOrderId = String(req.query.mo || req.body?.mo || '');
    if (!paymentId || !merchantOrderId) return res.redirect(`${FRONT_BASE}/payment-result?pid=0&status=error`);

    const row = await getPaymentMetaById(paymentId);
    const oldMeta = parseMeta(row?.meta);
    if (!row || oldMeta.merchantOrderId !== merchantOrderId) return res.redirect(`${FRONT_BASE}/payment-result?pid=0&status=error`);

    const { status: final } = await settlePayment(paymentId, oldMeta);

    return res.redirect(`${FRONT_BASE}/payment-result?pid=${paymentId}&status=${final}`);
  } catch (err) {
    console.error('PhonePe return status error:', err?.response?.data || err?.message || err);
    return res.redirect(`${FRONT_BASE}/payment-result?pid=0&status=error`);
  }
}

/* ------------------------------------------------------------------ */
/*  POST /api/payment/webhook                                            */
/* ------------------------------------------------------------------ */
/**
 * The message is only a hint that an order changed. Its contents are never
 * trusted: the real state is always read back from PhonePe, so a forged call
 * cannot mark anything as paid.
 */
export async function webhook(req, res) {
  let body = req.body;
  if (Buffer.isBuffer(body) || typeof body === 'string') {
    try { body = JSON.parse(body.toString('utf8')); } catch { return res.status(400).json({ ok: false, error: 'invalid_json' }); }
  }
  // v1 sends { response: base64(JSON) }; v2 sends { event, payload }.
  let data = body?.payload;
  if (!data && typeof body?.response === 'string') {
    try { data = JSON.parse(Buffer.from(body.response, 'base64').toString('utf8'))?.data; } catch { /* ignored below */ }
  }
  const merchantOrderId = data?.merchantOrderId || data?.merchantTransactionId;
  if (typeof merchantOrderId !== 'string') return res.status(200).json({ ok: true });

  try {
    const row = await findPaymentByMerchantOrderId(merchantOrderId);
    if (row && row.status !== 'success') await settlePayment(row.id, row.meta);
    return res.status(200).json({ ok: true });
  } catch (e) {
    console.error('webhook error:', e?.message || e);
    // Not a 200, so PhonePe sends it again.
    return res.status(503).json({ ok: false });
  }
}

/* ------------------------------------------------------------------ */
/*  GET /api/payment/status/:paymentId                                   */
/* ------------------------------------------------------------------ */
export async function getPaymentStatus(req, res) {
  try {
    const id = Number(req.params.paymentId);
    const p = await getPaymentWithOwner(id);
    if (!p) return res.status(404).json({ ok: false });
    assertPaymentAccess(req, p);

    const meta = parseMeta(p.meta);
    const merchantOrderId = meta?.merchantOrderId;

    if (p.status === 'pending' && merchantOrderId) {
      const settled = await settlePayment(id, meta);
      p.status = settled.status;
      p.txn_id = settled.txnId;
      p.meta = JSON.stringify(settled.meta);
    } else {
      await syncPaymentTargets(id);
    }
    res.json({ ok: true, payment: p });
  } catch (e) {
    console.error('status error:', e?.message || e);
    res.status(500).json({ ok: false });
  }
}

/* ------------------------------------------------------------------ */
/*  GET /api/payment/debug/config                                        */
/* ------------------------------------------------------------------ */
export function debugConfig(_req, res) {
  res.json({ ok: true, config: phonepeApi.configPreview() });
}

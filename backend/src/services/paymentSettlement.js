// src/services/paymentSettlement.js
// Records a payment's state as reported by PhonePe itself, and passes it on
// to whatever the payment was for (a quotation or an ebook order).

import { phonepeApi } from '../routes/phonepe-api.js';
import { updatePaymentStatus } from '../models/paymentModel.js';
import { syncQuotationPaymentState } from '../models/quotationModel.js';
import { syncEbookOrder } from '../models/ebookModel.js';

export const parseMeta = (raw) => {
  if (raw && typeof raw === 'object') return raw;
  try { return JSON.parse(raw || '{}') || {}; } catch { return {}; }
};

export function resolveState(state) {
  const s = (state || '').toUpperCase();
  if (s === 'COMPLETED' || s === 'SUCCESS') return 'success';
  if (s === 'FAILED' || s === 'DECLINED' || s === 'CANCELLED') return 'failed';
  return 'pending';
}

export async function syncPaymentTargets(paymentId) {
  await syncQuotationPaymentState(paymentId);
  await syncEbookOrder(paymentId);
}

/** Asks PhonePe for the order's state and saves it. Returns { status, txnId, meta }. */
export async function settlePayment(paymentId, rawMeta) {
  const oldMeta = parseMeta(rawMeta);
  const st = await phonepeApi.getOrderStatus(oldMeta.merchantOrderId);
  const status = resolveState(st?.state);
  const txnId = st?.paymentDetails?.[0]?.transactionId || st?.transactionId || null;
  const meta = { ...oldMeta, statusPayload: st };
  await updatePaymentStatus(paymentId, status, txnId, meta);
  await syncPaymentTargets(paymentId);
  return { status, txnId, meta };
}

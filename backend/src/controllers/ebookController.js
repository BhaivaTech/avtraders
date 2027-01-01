// src/controllers/ebookController.js
// Ebook shop, the farmer's purchased books, and admin management.

import crypto from 'crypto';
import fs from 'fs/promises';
import { z } from 'zod';
import { pool } from '../config/db.js';
import logger from '../utils/logger.js';
import { phonepeApi } from '../routes/phonepe-api.js';
import { updatePaymentMeta } from '../models/paymentModel.js';
import { parseMeta, settlePayment, syncPaymentTargets } from '../services/paymentSettlement.js';
import { assertPdfCanBeLocked, getLockedCopy } from '../services/ebookPdf.js';
import * as ebooks from '../models/ebookModel.js';
import { paymentReturnUrl } from '../utils/siteAddress.js';

const fail = (status, message, error) => Object.assign(new Error(message), { status, code: error });
const farmerId = (req) => req.session?.farmer?.id || req.session?.user?.id || null;
const toId = (value) => {
  const id = Number(value);
  if (!Number.isInteger(id) || id <= 0) throw fail(404, 'Not found');
  return id;
};

/** Sends thrown errors to the client without leaking internal details. */
export const handle = (fn) => async (req, res) => {
  try {
    await fn(req, res);
  } catch (err) {
    if (!err.status || err.status >= 500) logger.error({ err }, '[ebooks] request failed');
    if (res.headersSent) return res.end();
    const known = !!err.status;
    res.status(known ? err.status : 500).json({
      ok: false,
      error: known && typeof err.code === 'string' ? err.code : undefined,
      message: known ? err.message : 'Something went wrong. Please try again.',
    });
  }
};

/* ------------------------------ Shop ------------------------------- */

// One purchase includes every language edition of the book.
const EDITIONS = {
  en: { label: 'English', file: 'file_name', original: 'original_name', field: 'pdf' },
  kn: { label: 'Kannada', file: 'file_name_kn', original: 'original_name_kn', field: 'pdf_kn' },
};
const languagesOf = (book) => Object.keys(EDITIONS).filter((lang) => book[EDITIONS[lang].file]);

const canBuy = (book) => book.status === 'published' && languagesOf(book).length > 0 && Number(book.price) > 0;

// Copies the clinic had already sold before website orders were counted.
const COPIES_SOLD_BEFORE = 50;

export async function listShop(req, res) {
  const userId = farmerId(req);
  const [books, orders] = await Promise.all([
    ebooks.listEbooks(),
    userId ? ebooks.listFarmerOrders(userId) : [],
  ]);
  const owned = new Set(orders.filter((o) => o.status === 'paid').map((o) => o.ebook_id));
  res.set('Cache-Control', 'private, no-store');
  res.json({
    ok: true,
    logged_in: !!userId,
    copies_sold: COPIES_SOLD_BEFORE + await ebooks.countPaidOrders(),
    ebooks: books.map((b) => ({
      id: b.id, slug: b.slug, crop: b.crop, title: b.title, subtitle: b.subtitle, cover: b.cover_url,
      available: canBuy(b),
      price: canBuy(b) ? Number(b.price) : null,
      languages: canBuy(b) ? languagesOf(b) : [],
      owned: owned.has(b.id),
    })),
  });
}

export async function buyEbook(req, res) {
  const userId = farmerId(req);
  const book = await ebooks.getEbook(toId(req.params.id));
  if (!book || !canBuy(book)) throw fail(404, 'This ebook is not on sale');

  const [[user]] = await pool.query('SELECT mobile, blocked FROM users WHERE id = ?', [userId]);
  if (!user || user.blocked) throw fail(403, 'This account cannot buy ebooks. Please contact support.');
  const mobile = String(user.mobile || '').replace(/\D/g, '').slice(-10);
  if (mobile.length !== 10) throw fail(400, 'Your account has no valid mobile number');

  // An earlier attempt may have been paid without us hearing back. Check
  // before charging again, and reuse a payment page that is still open.
  let reusable = null;
  for (const order of await ebooks.listPendingOrders(userId, book.id)) {
    const meta = parseMeta(order.meta);
    if (!meta.redirectUrl) continue; // the farmer never got a payment page
    let state;
    try {
      state = await settlePayment(order.payment_id, meta);
    } catch {
      throw fail(503, 'We could not check your earlier payment. Please try again in a minute.');
    }
    const open = state.status === 'pending' && Number(meta.expireAt) > Date.now() + 60_000;
    if (open && meta.redirectUrl && Number(order.amount) === Number(book.price)) reusable ||= { order, meta };
  }
  if (await ebooks.hasPaidEbook(userId, book.id)) throw fail(409, 'You already own this ebook', 'already_owned');
  if (reusable) return res.json({ ok: true, payment_id: reusable.order.payment_id, redirectUrl: reusable.meta.redirectUrl });

  const amount = Number(book.price);
  const { paymentId, orderId } = await ebooks.createEbookOrder({
    ebookId: book.id, userId, mobile, amount, ownerPassword: crypto.randomBytes(16).toString('hex'),
  });
  const merchantOrderId = `AVE${Date.now()}_${paymentId}`;
  const meta = { merchantOrderId, ebook_order_id: orderId };
  // Saved before calling PhonePe, so the order can be traced whatever happens next.
  await updatePaymentMeta(paymentId, 'pending', meta);

  let pay;
  try {
    pay = await phonepeApi.createOrder({
      merchantOrderId,
      amountPaise: Math.round(amount * 100),
      redirectUrl: paymentReturnUrl(req, paymentId, merchantOrderId),
      metaInfo: { udf1: `ebook_order_${orderId}` },
    });
  } catch {
    await updatePaymentMeta(paymentId, 'failed', meta);
    await syncPaymentTargets(paymentId);
    throw fail(502, 'Could not open the payment page. You have not been charged. Please try again.');
  }
  await updatePaymentMeta(paymentId, 'pending', {
    ...meta, redirectUrl: pay.redirectUrl, orderId: pay.orderId || null, expireAt: pay.expireAt || null,
  });
  res.json({ ok: true, payment_id: paymentId, redirectUrl: pay.redirectUrl });
}

/* --------------------------- My ebooks ----------------------------- */

export async function listMine(req, res) {
  const userId = farmerId(req);
  const pending = await ebooks.listPendingOrders(userId);
  await Promise.all(pending.map((o) => {
    const meta = parseMeta(o.meta);
    return meta.merchantOrderId
      ? settlePayment(o.payment_id, meta).catch((err) => logger.warn({ err: err.message, order: o.id }, '[ebooks] payment check failed'))
      : null;
  }));
  const rows = await ebooks.listFarmerOrders(userId);
  const paid = new Set(rows.filter((o) => o.status === 'paid').map((o) => o.ebook_id));
  res.set('Cache-Control', 'private, no-store');
  res.json({
    ok: true,
    ebooks: rows
      .filter((o) => o.status === 'paid' || !paid.has(o.ebook_id))
      .map((o) => ({
        order_id: o.id, crop: o.crop, title: o.title, subtitle: o.subtitle, cover: o.cover_url,
        status: o.status, amount: Number(o.amount), purchased_at: o.paid_at || o.created_at, mobile: o.mobile,
        languages: languagesOf(o),
      })),
  });
}

async function lockedCopyFor(req) {
  const order = await ebooks.getPaidOrderForUser(toId(req.params.id), farmerId(req));
  if (!order) throw fail(404, 'Ebook not found in your purchases');
  const { lang } = req.query;
  if (!languagesOf(order).includes(lang)) throw fail(404, 'This ebook is not available in that language');
  const { file, label } = EDITIONS[lang];
  return { order, label, file: await getLockedCopy({ ...order, file_name: order[file] }) };
}

/** Builds the locked copy first, so the download itself starts at once. */
export async function prepareDownload(req, res) {
  await lockedCopyFor(req);
  res.json({ ok: true });
}

export async function downloadEbook(req, res) {
  const { order, label, file } = await lockedCopyFor(req);
  const name = `${order.crop} - ${order.title} (${label})`.replace(/[\\/:*?"<>|]/g, '').trim();
  res.set('Cache-Control', 'private, no-store');
  await new Promise((resolve, reject) => {
    // `dotfiles` only matters if the private folder sits under a dot-directory.
    res.download(file, `${name}.pdf`, { cacheControl: false, dotfiles: 'allow' }, (err) => (err ? reject(err) : resolve()));
  });
  // Phones fetch in several ranges; count the download once.
  if (req.method === 'GET' && (!req.headers.range || /^bytes=0-/.test(req.headers.range))) await ebooks.recordDownload(order.id);
}

/* ------------------------------ Admin ------------------------------ */

const ebookSchema = z.object({
  crop: z.string().trim().min(1, 'Crop is required').max(120),
  title: z.string().trim().min(1, 'Title is required').max(180),
  subtitle: z.string().trim().max(255).default(''),
  price: z.coerce.number('Enter a valid price').min(0, 'Price cannot be negative').max(100000, 'Price is too high')
    .refine((n) => Math.abs(n * 100 - Math.round(n * 100)) < 1e-6, 'Price can have at most 2 decimals'),
  status: z.enum(['coming_soon', 'published', 'hidden']),
});

const adminView = (b) => ({
  id: b.id, crop: b.crop, title: b.title, subtitle: b.subtitle, price: Number(b.price), cover: b.cover_url,
  status: b.status, pdf_name: b.file_name ? b.original_name : null, pdf_kn_name: b.file_name_kn ? b.original_name_kn : null,
});

export async function adminList(_req, res) {
  const rows = await ebooks.listEbooks({ includeHidden: true });
  res.json({ ok: true, ebooks: rows.map(adminView) });
}

export async function adminSave(req, res) {
  const pdfs = Object.values(EDITIONS).map((edition) => ({ ...edition, upload: req.files?.[edition.field]?.[0] }));
  const cover = req.files?.cover?.[0];
  try {
    const current = req.params.id ? await ebooks.getEbook(toId(req.params.id)) : null;
    if (req.params.id && !current) throw fail(404, 'Ebook not found');
    const parsed = ebookSchema.safeParse(req.body || {});
    if (!parsed.success) throw fail(400, parsed.error.issues[0].message);

    const book = {
      ...parsed.data,
      cover_url: cover ? `/uploads/ebook-covers/${cover.filename}` : current?.cover_url || '',
    };
    for (const { file, original, upload } of pdfs) {
      book[file] = upload ? upload.filename : current?.[file] || null;
      // Multer reads names as latin1; restore Kannada and other UTF-8 names.
      book[original] = upload ? Buffer.from(upload.originalname, 'latin1').toString('utf8').slice(0, 255) : current?.[original] || null;
    }
    if (book.status === 'published') {
      if (!languagesOf(book).length) throw fail(400, 'Upload the English or Kannada PDF before putting this ebook on sale');
      if (book.price < 1) throw fail(400, 'Set a price of at least ₹1 before putting this ebook on sale');
    }
    if (!book.cover_url) throw fail(400, 'Upload a cover image');
    for (const { label, upload } of pdfs) if (upload) await assertPdfCanBeLocked(upload.filename, label);

    let id = current?.id;
    if (current) await ebooks.updateEbook(id, book);
    else {
      const base = book.crop.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'ebook';
      id = await ebooks.insertEbook({ ...book, slug: `${base}-${crypto.randomBytes(3).toString('hex')}` });
    }
    res.json({ ok: true, ebook: adminView(await ebooks.getEbook(id)) });
  } catch (err) {
    await Promise.all([...pdfs.map((p) => p.upload), cover].filter(Boolean).map((f) => fs.rm(f.path, { force: true })));
    throw err;
  }
}

export async function adminBuyers(req, res) {
  const { status, downloaded, q, ebook_id: ebookId } = req.query;
  const result = await ebooks.listBuyers({
    page: Math.max(1, parseInt(req.query.page, 10) || 1),
    limit: Math.min(200, Math.max(1, parseInt(req.query.limit, 10) || 50)),
    status: ['paid', 'pending', 'failed', 'all'].includes(status) ? status : 'paid',
    downloaded: ['yes', 'no'].includes(downloaded) ? downloaded : undefined,
    ebookId: Number(ebookId) || null,
    q: typeof q === 'string' ? q.trim().slice(0, 100) : '',
  });
  res.json({ ok: true, ...result });
}

export async function adminBuyerSummary(req, res) {
  res.json({ ok: true, buyers: await ebooks.summariseBuyers() });
}

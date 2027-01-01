// The site answers both with and without "www", and a login only counts on the
// address where it was made. A buyer must therefore come back from PhonePe to
// the same address they left from.

const clean = (v, fallback) => (v || fallback).trim().replace(/\/+$/, '');
const backBase = () => clean(process.env.BACKEND_BASE_URL, 'http://localhost:5100');
const frontBase = () => clean(process.env.PUBLIC_BASE_URL, 'http://localhost:5173');

function sameSite(a, b) {
  try {
    const [x, y] = [new URL(a), new URL(b)];
    const bare = (u) => u.host.replace(/^www\./, '');
    return x.protocol === y.protocol && bare(x) === bare(y);
  } catch {
    return false;
  }
}

/** Where PhonePe sends the buyer after paying: our own address, www as the buyer used it. */
export function paymentReturnUrl(req, paymentId, merchantOrderId) {
  const origin = req.headers?.origin;
  const base = origin && sameSite(origin, backBase()) ? new URL(origin).origin : backBase();
  return `${base}/api/payment/phonepe/return?pid=${paymentId}&mo=${encodeURIComponent(merchantOrderId)}`;
}

/** The result page; relative when site and API share an address, so the browser stays where it is. */
export function paymentResultUrl(paymentId, status) {
  const path = `/payment-result?pid=${paymentId}&status=${status}`;
  return sameSite(frontBase(), backBase()) ? path : `${frontBase()}${path}`;
}

# PhonePe payment confirmation

`POST /api/payment/webhook` tells us that an order changed. Its contents are
never trusted: the controller takes only the merchant order ID, asks PhonePe
for the order's real state (`settlePayment` in
`src/services/paymentSettlement.js`), and saves that. A forged call therefore
cannot mark anything as paid, and no signature check is needed.

- If PhonePe cannot be reached, the webhook answers 503 so PhonePe sends it again.
- The webhook and return URL are exempt from CSRF (`src/middlewares/csrf.js`).
- The same check runs when the buyer returns from PhonePe, on the payment
  result page, and when a farmer opens My ebooks.

## Setup

In the PhonePe dashboard, set the webhook URL to
`https://<your-domain>/api/payment/webhook` for order completed and failed events.

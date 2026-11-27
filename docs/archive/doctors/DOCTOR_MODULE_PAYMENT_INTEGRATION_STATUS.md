# Payment integration status

`activePaymentProvider()` in `src/server/services/payment-service.ts` returns `RAZORPAY` only when the key id starts with `rzp_` and the secret is longer than 8 characters. Otherwise it returns `SANDBOX`.

Checkout now shows the professional, mode, and time when the order has a booking. The confirm button is enabled only for sandbox orders that are not already paid. The page states that sandbox confirmation does not collect a live card payment.

No Razorpay payment, refund, or payout was executed. Commission figures on the earnings page are sums of stored commission rows. They are not bank settlements.

Missing for live collection: production Razorpay key id, key secret, webhook secret, and a verified webhook endpoint. Those values were not added.

# Women Doctors payment flow

Doctor appointments use the existing payment order, not a doctor-specific checkout.

- The booking service stores the fee in paise before the browser sees a checkout page.
- Razorpay is used only when `RAZORPAY_KEY_ID` starts with `rzp_` and the secret is long enough. Otherwise the sandbox provider is used.
- Sandbox confirmation requires the HMAC of the order id with `SANDBOX_PAYMENT_SECRET`.
- A webhook or sandbox confirmation is idempotent on the provider event id.
- A successful paid order creates one commission row for that order. The rate is the platform `commission_bps` setting at that moment. Later setting changes do not rewrite the row.
- Refunds use the existing refund path and release the slot hold when the booking is refunded.
- Doctor earnings and admin commission pages read those commission rows. They do not invent a chart when there are no rows.

This pass did not execute a new sandbox payment. An earlier development booking was paid through the same checkout before this module UI was expanded.

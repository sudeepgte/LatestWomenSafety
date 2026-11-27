# Payments

Orders are created on the server in integer paise. The provider is RAZORPAY only when the key starts with `rzp_` and a secret is configured. Otherwise the provider is SANDBOX.

Sandbox confirmation posts the order id and an HMAC of that id made with `SANDBOX_PAYMENT_SECRET`. The browser cannot mark an order paid by itself.

Razorpay checkout verification checks the order id, payment id, and signature. The webhook checks the signature and the amount. `PaymentEvent.providerEventId` is unique, so a repeated webhook does not apply the payment twice.

Refunds for Razorpay use `providerPaymentId`. A missing payment id stops the refund. Full refunds can mark the booking REFUNDED. Commission uses basis points and integer division.

Investment pledges do not create a payment order. Proposal unlock is a separate sandbox order of 49900 paise and is not an investment.

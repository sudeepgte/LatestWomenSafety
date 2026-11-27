# API

All JSON APIs are under `/api/*` and return:

```json
{ "success": true, "message": "Operation completed successfully", "data": {} }
```

Errors return `success: false`, a safe `error`, a `code`, and `correlationId`. Mutating browser calls must send `x-fdf-requested-with: fdf` or a matching Origin.

Important families:

- `/api/auth/*` registration, login, OTP, password reset, profile
- `/api/doctors`, `/api/marketplace/providers`, `/api/fitness/*`, `/api/glow/*`, `/api/martial-arts/*`, `/api/women-events/*`
- `/api/entrepreneur/*`, `/api/investor/*`
- `/api/payments/sandbox/confirm` and `/api/payments/razorpay/webhook`
- `/api/notifications`, `/api/conversations`, `/api/reviews`, `/api/uploads`, `/api/files/:id`
- `/api/admin/*`

`GET /api/fitness/trainer/package/delete/:id` returns 405. Package removal is a POST. Investor order creation accepts POST on both `/api/investor/proposal/:id/create-order` and `/api/investor/proposals/:id/create-order`.

An OpenAPI document has not been generated yet.

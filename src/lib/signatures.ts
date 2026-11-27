import { createHmac, timingSafeEqual } from "node:crypto";

export function hmacSha256(secret: string, payload: string): string {
  return createHmac("sha256", secret).update(payload).digest("hex");
}

export function signaturesMatch(expectedHex: string, receivedHex: string): boolean {
  const expected = Buffer.from(expectedHex, "hex");
  const received = Buffer.from(receivedHex, "hex");
  if (expected.length === 0 || expected.length !== received.length) return false;
  return timingSafeEqual(expected, received);
}

export function razorpayPaymentSignature(secret: string, orderId: string, paymentId: string): string {
  return hmacSha256(secret, `${orderId}|${paymentId}`);
}

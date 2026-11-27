import { createHash, randomBytes, randomInt, timingSafeEqual } from "node:crypto";

function pepper(): string {
  const secret = process.env.AUTH_SECRET;
  if (!secret || secret.length < 16) {
    throw new Error("AUTH_SECRET must be set to a string of at least 16 characters.");
  }
  return secret;
}

export function hashSecret(value: string): string {
  return createHash("sha256").update(`${pepper()}:${value}`).digest("hex");
}

export function secretsMatch(storedHash: string, value: string): boolean {
  const candidate = Buffer.from(hashSecret(value), "hex");
  const stored = Buffer.from(storedHash, "hex");
  if (candidate.length !== stored.length) return false;
  return timingSafeEqual(candidate, stored);
}

export function randomToken(bytes = 32): string {
  return randomBytes(bytes).toString("base64url");
}

export function randomOtp(): string {
  return randomInt(0, 1_000_000).toString().padStart(6, "0");
}

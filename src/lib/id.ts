/**
 * Browser-compatible and environment-safe unique ID generator.
 *
 * 1. Uses native `crypto.randomUUID()` if available and in a secure context.
 * 2. Falls back to RFC 4122 v4 UUID generated with `crypto.getRandomValues()` if available.
 * 3. Falls back to a high-entropy pseudo-random UUID based on performance.now(), timestamp, and Math.random().
 */
export function generateUniqueId(): string {
  // 1. Native crypto.randomUUID (supported in Node.js 16.7+, Chrome 92+ HTTPS, Safari 15.4+ HTTPS, Firefox 95+ HTTPS)
  if (
    typeof crypto !== "undefined" &&
    typeof crypto.randomUUID === "function"
  ) {
    try {
      return crypto.randomUUID();
    } catch {
      // Fall through to fallback if it throws
    }
  }

  // 2. Fallback using crypto.getRandomValues (supported in almost all browsers, even over HTTP)
  if (
    typeof crypto !== "undefined" &&
    typeof crypto.getRandomValues === "function"
  ) {
    try {
      const bytes = new Uint8Array(16);
      crypto.getRandomValues(bytes);
      // Per RFC 4122 section 4.4:
      // Set the 4 most significant bits of the 7th byte to 0100 (version 4)
      bytes[6] = (bytes[6] & 0x0f) | 0x40;
      // Set the 2 most significant bits of the 9th byte to 10 (variant RFC 4122)
      bytes[8] = (bytes[8] & 0x3f) | 0x80;

      const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
      return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20, 32)}`;
    } catch {
      // Fall through to fallback
    }
  }

  // 3. Fallback using timestamp, high-resolution timer (if available), and Math.random()
  let d = Date.now();
  let d2 =
    typeof performance !== "undefined" && typeof performance.now === "function"
      ? Math.floor(performance.now() * 1000)
      : 0;

  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    let r = Math.random() * 16;
    if (d > 0) {
      r = (d + r) % 16 | 0;
      d = Math.floor(d / 16);
    } else if (d2 > 0) {
      r = (d2 + r) % 16 | 0;
      d2 = Math.floor(d2 / 16);
    }
    return (c === "x" ? r : (r & 0x3) | 0x8).toString(16);
  });
}

export const safeRandomUUID = generateUniqueId;
export const generateIdempotencyKey = generateUniqueId;

const EMAIL_IN_KEY = /[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/i;

type RateLimitEnv = {
  APP_ENV?: string;
  NODE_ENV?: string;
  RATE_LIMIT_TEST_BYPASS?: string;
  RATE_LIMIT_BYPASS_EMAILS?: string;
};

/**
 * Development-only escape hatch for explicitly listed test emails.
 * Production always rate limits. A suffix such as "test@" or an IP fragment is not enough.
 */
export function rateLimitBypassAllowed(key: string, env: RateLimitEnv = process.env): boolean {
  const appEnv = (env.APP_ENV || env.NODE_ENV || "").toLowerCase();
  if (appEnv === "production") return false;
  if (env.RATE_LIMIT_TEST_BYPASS !== "true") return false;
  const allow = new Set(
    (env.RATE_LIMIT_BYPASS_EMAILS || "")
      .split(",")
      .map((item) => item.trim().toLowerCase())
      .filter((item) => item.includes("@") && !item.includes("*") && !item.includes(" ")),
  );
  if (allow.size === 0) return false;
  const match = key.match(EMAIL_IN_KEY);
  if (!match) return false;
  return allow.has(match[0].toLowerCase());
}

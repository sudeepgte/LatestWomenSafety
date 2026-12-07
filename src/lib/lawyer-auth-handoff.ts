const LAWYER_PENDING_EMAIL_KEY = "fdf_lawyer_pending_login_email";
const HANDOFF_TTL_MS = 15 * 60 * 1000;

type StoredEmailHandoff = {
  email: string;
  ts: number;
};

/**
 * Temporarily stores the newly registered lawyer email in sessionStorage
 * so the login page can prefill it without exposing it in URL query params.
 * Never stores passwords or tokens.
 */
export function setPendingLawyerLoginEmail(email: string): void {
  if (typeof window === "undefined") return;
  const cleanEmail = email.trim().toLowerCase();
  if (!cleanEmail) return;
  try {
    const payload: StoredEmailHandoff = { email: cleanEmail, ts: Date.now() };
    window.sessionStorage.setItem(LAWYER_PENDING_EMAIL_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage quota or private browsing errors
  }
}

/**
 * Reads and immediately clears the temporary registered lawyer email.
 * Returns an empty string if missing, expired, or invalid.
 */
export function consumePendingLawyerLoginEmail(): string {
  if (typeof window === "undefined") return "";
  try {
    const raw = window.sessionStorage.getItem(LAWYER_PENDING_EMAIL_KEY);
    window.sessionStorage.removeItem(LAWYER_PENDING_EMAIL_KEY);
    if (!raw) return "";
    const parsed = JSON.parse(raw) as Partial<StoredEmailHandoff>;
    if (
      typeof parsed.email !== "string" ||
      typeof parsed.ts !== "number" ||
      Date.now() - parsed.ts > HANDOFF_TTL_MS
    ) {
      return "";
    }
    return parsed.email.trim().toLowerCase();
  } catch {
    try {
      window.sessionStorage.removeItem(LAWYER_PENDING_EMAIL_KEY);
    } catch {
      // Ignore
    }
    return "";
  }
}

import { verificationCopy } from "@/config/status";

const tones: Record<string, React.CSSProperties> = {
  success: { color: "var(--success)", background: "var(--success-bg)", borderColor: "var(--success-border)" },
  warning: { color: "var(--warning)", background: "var(--warning-bg)", borderColor: "var(--warning-border)" },
  error: { color: "var(--error)", background: "var(--error-bg)", borderColor: "var(--error-border)" },
  info: { color: "var(--info)", background: "var(--info-bg)", borderColor: "var(--info-border)" },
  changes: { color: "var(--changes-requested)", background: "var(--changes-requested-bg)", borderColor: "var(--changes-requested-border)" },
  neutral: { color: "var(--text-gray)", background: "var(--bg-page)", borderColor: "var(--border-color)" },
};

export function StatusBadge({ status }: { status?: string | null }) {
  const copy = verificationCopy(status);
  return (
    <span className="inline-flex items-center rounded-full border px-3 py-1 text-xs font-semibold" style={tones[copy.tone]}>
      {copy.label}
    </span>
  );
}

export function VerificationBanner({ status, note }: { status?: string | null; note?: string | null }) {
  const copy = verificationCopy(status);
  return (
    <div className="rounded-2xl border p-5" style={tones[copy.tone]}>
      <p className="text-base font-semibold">{copy.label}</p>
      <p className="mt-1 text-sm">{copy.detail}</p>
      {note ? <p className="mt-3 text-sm">Review note: {note}</p> : null}
    </div>
  );
}

import type { ReactNode } from "react";

export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  actions?: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="max-w-3xl">
        {eyebrow ? <p className="text-xs font-bold tracking-[0.16em] text-[var(--primary-button)]">{eyebrow}</p> : null}
        <h1 className="page-title mt-1">{title}</h1>
        {description ? <p className="mt-2 max-w-2xl text-sm leading-6 text-[var(--text-gray)] md:text-[15px]">{description}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap gap-2">{actions}</div> : null}
    </div>
  );
}

export function MetricCard({ label, value, hint }: { label: string; value: ReactNode; hint?: string }) {
  return (
    <article className="surface p-5">
      <p className="text-sm font-medium text-[var(--text-gray)]">{label}</p>
      <p className="mt-2 text-[1.75rem] font-bold leading-none tracking-tight text-[var(--navy)]">{value}</p>
      {hint ? <p className="mt-2 text-xs leading-5 text-muted">{hint}</p> : null}
    </article>
  );
}

export function EmptyState({ title, body, action }: { title: string; body: string; action?: ReactNode }) {
  return (
    <div className="surface mt-4 px-6 py-10 text-center">
      <h2 className="text-lg font-semibold text-[var(--navy)]">{title}</h2>
      <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-muted">{body}</p>
      {action ? <div className="mt-5 flex justify-center">{action}</div> : null}
    </div>
  );
}

const tones: Record<string, string> = {
  success: "border-[var(--success-border)] bg-[var(--success-bg)] text-[var(--success)]",
  warning: "border-[var(--warning-border)] bg-[var(--warning-bg)] text-[var(--warning)]",
  error: "border-[var(--error-border)] bg-[var(--error-bg)] text-[var(--error)]",
  info: "border-[var(--info-border)] bg-[var(--info-bg)] text-[var(--info)]",
  changes: "border-[var(--changes-requested-border)] bg-[var(--changes-requested-bg)] text-[var(--changes-requested)]",
  neutral: "border-line bg-[var(--bg-page)] text-[var(--text-gray)]",
};

const bookingTone: Record<string, string> = {
  PENDING: "warning",
  PENDING_PAYMENT: "warning",
  CONFIRMED: "success",
  IN_PROGRESS: "info",
  COMPLETED: "success",
  CANCELLED: "neutral",
  REJECTED: "error",
  RESCHEDULED: "changes",
  NO_SHOW: "error",
  REFUNDED: "info",
};

export function humanStatus(status: string) {
  return status.replaceAll("_", " ").toLowerCase().replace(/\b\w/g, (letter) => letter.toUpperCase());
}

export function BookingPill({ status }: { status: string }) {
  return (
    <span className={`inline-flex rounded-full border px-2.5 py-1 text-xs font-semibold ${tones[bookingTone[status] || "neutral"]}`}>
      {humanStatus(status)}
    </span>
  );
}

export function modeLabel(mode?: string | null) {
  if (mode === "BOTH") return "Online and in person";
  if (mode === "ONLINE") return "Online";
  if (mode === "IN_PERSON") return "In person";
  return "Consultation";
}

export function initials(name: string) {
  return name
    .replace(/^Dr\.?\s*/i, "")
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");
}

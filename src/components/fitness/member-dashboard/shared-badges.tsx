"use client";

import { useEffect, useState } from "react";
import QRCode from "qrcode";
import {
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  FileDown,
  ShieldCheck,
  X,
  XCircle,
} from "lucide-react";
import {
  evaluateMembershipEligibility,
  type SerializedMembership,
} from "@/lib/fitness-member-dashboard";
import { formatPaise } from "@/lib/money";
import { useToasts } from "@/components/ui/toast";

export function TrainerAvatar({ name, photoUrl, size = "md" }: { name: string; photoUrl?: string | null; size?: "sm" | "md" }) {
  const dims = size === "sm" ? "h-8 w-8 text-[11px]" : "h-10 w-10 text-xs";
  const initials = name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || "")
    .join("") || "FC";

  if (photoUrl) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={photoUrl}
        alt={name}
        className={`${dims} shrink-0 rounded-full object-cover border border-rose-200 bg-rose-50`}
      />
    );
  }
  return (
    <span
      className={`${dims} inline-flex shrink-0 items-center justify-center rounded-full bg-[var(--rose-soft)] border border-[var(--rose-border)] font-black text-[var(--primary-button)]`}
    >
      {initials}
    </span>
  );
}

export function MembershipStatusPill({ membership }: { membership: SerializedMembership }) {
  const elig = evaluateMembershipEligibility(membership);
  const styles: Record<string, string> = {
    success: "bg-emerald-50 text-emerald-700 border-emerald-200",
    warning: "bg-amber-50 text-amber-800 border-amber-200",
    error: "bg-rose-50 text-rose-700 border-rose-200",
    neutral: "bg-slate-100 text-slate-600 border-slate-200",
  };
  const dotColors: Record<string, string> = {
    success: "bg-emerald-600",
    warning: "bg-amber-500",
    error: "bg-rose-600",
    neutral: "bg-slate-400",
  };
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${styles[elig.tone]}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${dotColors[elig.tone]}`} />
      {elig.badgeLabel}
    </span>
  );
}

export function BookingStatusPill({ status }: { status: string }) {
  const map: Record<string, { label: string; cls: string }> = {
    PENDING: { label: "Awaiting Coach Approval", cls: "bg-amber-50 text-amber-800 border-amber-200" },
    PENDING_PAYMENT: { label: "Payment Pending", cls: "bg-amber-50 text-amber-800 border-amber-200" },
    CONFIRMED: { label: "Confirmed", cls: "bg-emerald-50 text-emerald-700 border-emerald-200" },
    IN_PROGRESS: { label: "In Progress", cls: "bg-sky-50 text-sky-700 border-sky-200" },
    COMPLETED: { label: "Completed", cls: "bg-emerald-50 text-emerald-800 border-emerald-200" },
    CANCELLED: { label: "Cancelled", cls: "bg-slate-100 text-slate-600 border-slate-200" },
    REJECTED: { label: "Declined", cls: "bg-rose-50 text-rose-700 border-rose-200" },
    REFUNDED: { label: "Refunded", cls: "bg-slate-100 text-slate-600 border-slate-200" },
    NO_SHOW: { label: "No Show", cls: "bg-rose-50 text-rose-700 border-rose-200" },
  };
  const meta = map[status] ?? { label: status.replaceAll("_", " "), cls: "bg-slate-100 text-slate-600 border-slate-200" };
  return (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${meta.cls}`}>
      {meta.label}
    </span>
  );
}

export function AttendanceStatusPill({ status }: { status: string }) {
  if (status === "PRESENT") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[10px] font-bold uppercase text-emerald-700">
        <CheckCircle2 className="h-3 w-3" /> Present
      </span>
    );
  }
  if (status === "LATE") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[10px] font-bold uppercase text-amber-800">
        <Clock className="h-3 w-3" /> Late
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-[10px] font-bold uppercase text-rose-700">
      <XCircle className="h-3 w-3" /> {status}
    </span>
  );
}

export function PassQrPreviewModal({
  membership,
  onClose,
}: {
  membership: SerializedMembership | null;
  onClose: () => void;
}) {
  const [qrDataUrl, setQrDataUrl] = useState("");
  const [copied, setCopied] = useState(false);
  const push = useToasts((s) => s.push);

  useEffect(() => {
    if (!membership) return;
    let cancelled = false;
    void QRCode.toDataURL(membership.reference, {
      width: 320,
      margin: 2,
      color: { dark: "#0F172A", light: "#FFFFFF" },
    })
      .then((url) => {
        if (!cancelled) setQrDataUrl(url);
      })
      .catch(() => {
        if (!cancelled) push("Unable to render QR pass preview.", "err");
      });

    const onKey = (ev: KeyboardEvent) => {
      if (ev.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      cancelled = true;
      window.removeEventListener("keydown", onKey);
    };
  }, [membership, onClose, push]);

  if (!membership) return null;
  const elig = evaluateMembershipEligibility(membership);

  function copyCode() {
    if (!membership) return;
    void navigator.clipboard?.writeText(membership.reference);
    setCopied(true);
    push(`Package code ${membership.reference} copied!`, "ok");
    setTimeout(() => setCopied(false), 1800);
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-[2px]"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-label={`Digital Fitness Pass for ${membership.packageName}`}
    >
      <div className="relative w-full max-w-md rounded-3xl border border-slate-200 bg-white shadow-2xl overflow-hidden">
        <div className="bg-[var(--navy)] px-6 py-5 text-white flex items-start justify-between gap-3">
          <div>
            <span className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-rose-200">
              <ShieldCheck className="h-3 w-3" /> Fight D Fear Digital Pass
            </span>
            <h3 className="mt-2 text-lg font-black text-white">{membership.packageName}</h3>
            <p className="text-xs text-slate-300">Coach {membership.trainerName}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Digital Pass"
            className="rounded-lg p-1.5 text-slate-300 hover:bg-white/10 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-6 text-center space-y-4">
          <div className="flex flex-wrap items-center justify-center gap-2">
            <MembershipStatusPill membership={membership} />
            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[10px] font-bold text-slate-700">
              {elig.isUnlimited ? "Unlimited Sessions" : `${elig.remainingSessions} / ${membership.sessionsTotal} Credits Left`}
            </span>
          </div>

          <div className="mx-auto flex w-fit items-center justify-center rounded-2xl border border-slate-200 bg-white p-4 shadow-inner">
            {qrDataUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={qrDataUrl} alt={`QR Code ${membership.reference}`} className="h-48 w-48 object-contain" />
            ) : (
              <div className="flex h-48 w-48 items-center justify-center text-xs text-slate-400">Generating QR…</div>
            )}
          </div>

          <div className="rounded-xl border border-rose-200 bg-[var(--rose-soft)] p-3 flex items-center justify-between gap-3">
            <div className="text-left">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Official Package Code</p>
              <p className="font-mono text-sm font-black tracking-wider text-[var(--navy)]">{membership.reference}</p>
            </div>
            <button
              type="button"
              onClick={copyCode}
              className="inline-flex items-center gap-1.5 rounded-xl bg-white px-3 py-1.5 text-xs font-bold text-[var(--navy)] border border-slate-200 hover:bg-slate-50"
            >
              {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? "Copied" : "Copy"}
            </button>
          </div>

          <p className="text-xs text-slate-500">
            {elig.reasonMessage}
            {membership.expiresAt ? ` Valid until ${new Date(membership.expiresAt).toLocaleDateString("en-IN")}.` : ""}
          </p>

          <div className="flex items-center gap-2 pt-1">
            {qrDataUrl ? (
              <a
                href={qrDataUrl}
                download={`${membership.reference}-DigitalPass.png`}
                className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[var(--primary-button)] py-2.5 text-xs font-bold text-white hover:bg-[var(--primary-button-hover)]"
              >
                <Download className="h-3.5 w-3.5" /> Save Pass PNG
              </a>
            ) : null}
            {membership.paymentOrder && membership.invoice ? (
              <a
                href={`/api/payments/orders/${membership.paymentOrder.id}/invoice`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 px-3.5 py-2.5 text-xs font-semibold text-[var(--navy)] hover:bg-slate-50"
              >
                <FileDown className="h-3.5 w-3.5 text-[var(--primary-button)]" /> Invoice
              </a>
            ) : null}
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
            >
              Close
            </button>
          </div>

          {membership.paymentOrder ? (
            <p className="text-[11px] text-slate-400">
              Paid {formatPaise(membership.paymentOrder.amountMinor)} ·{" "}
              {membership.paymentOrder.provider === "SANDBOX" ? "Sandbox Checkout" : "Razorpay"}
            </p>
          ) : null}
        </div>
      </div>
    </div>
  );
}

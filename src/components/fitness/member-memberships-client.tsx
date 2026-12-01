"use client";

import { useState } from "react";
import QRCode from "qrcode";
import {
  QrCode as QrIcon,
  Copy,
  Check,
  Calendar,
  Clock,
  Sparkles,
  ShieldCheck,
  AlertCircle,
  ExternalLink,
  ChevronRight,
  Download,
} from "lucide-react";
import Link from "next/link";
import { formatPaise } from "@/lib/money";
import { useToasts } from "@/components/ui/toast";

export interface MemberMembershipItem {
  id: string;
  packageId: string;
  packageName: string;
  category: string;
  trainerName: string;
  trainerUserId: string;
  sessionsTotal: number;
  sessionsUsed: number;
  status: string;
  startsAt: string | null;
  expiresAt: string | null;
  reference: string;
  qrEnabled: boolean;
  priceMinor: number;
}

interface MemberMembershipsClientProps {
  memberships: MemberMembershipItem[];
}

export function MemberMembershipsClient({ memberships }: MemberMembershipsClientProps) {
  const [selectedQr, setSelectedQr] = useState<MemberMembershipItem | null>(null);
  const [qrDataUrl, setQrDataUrl] = useState<string>("");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const push = useToasts((state) => state.push);

  const handleCopy = (m: MemberMembershipItem) => {
    navigator.clipboard.writeText(m.reference);
    setCopiedId(m.id);
    setTimeout(() => setCopiedId(null), 2000);
    push(`Package code ${m.reference} copied to clipboard!`, "ok");
  };

  const handleShowQr = async (m: MemberMembershipItem) => {
    setSelectedQr(m);
    try {
      const url = await QRCode.toDataURL(m.reference, {
        width: 320,
        margin: 2,
        color: { dark: "#0F172A", light: "#FFFFFF" },
      });
      setQrDataUrl(url);
    } catch (err) {
      console.error(err);
      push("Failed to generate QR preview", "err");
    }
  };

  if (memberships.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-200 bg-white p-8 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-50 text-[var(--primary-button)] mb-3">
          <QrIcon className="h-6 w-6" />
        </div>
        <h3 className="text-sm font-bold text-slate-900">No Active Memberships</h3>
        <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
          You haven&apos;t enrolled in any fitness packages yet. Explore approved coaches to get unlimited access and session passes.
        </p>
        <Link
          href="/fitness"
          className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-[var(--primary-button)] px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-[var(--primary-button-hover)] transition"
        >
          Find a Fitness Coach
          <ChevronRight className="h-4 w-4" />
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        {memberships.map((m) => {
          const isUnlimited = m.sessionsTotal === 0;
          const remainingSessions = isUnlimited ? "Unlimited" : Math.max(0, m.sessionsTotal - m.sessionsUsed);
          const isActive = m.status === "ACTIVE" || m.status === "CONFIRMED";
          const isAwaitingAcceptance = m.status === "PAID_PENDING_ACCEPTANCE" || m.status === "PENDING_PAYMENT";

          let statusBadgeClass = "bg-slate-100 text-slate-700";
          let statusText = m.status;
          if (isActive) {
            statusBadgeClass = "bg-emerald-50 text-emerald-700 border border-emerald-200";
            statusText = "Active Membership";
          } else if (isAwaitingAcceptance) {
            statusBadgeClass = "bg-amber-50 text-amber-700 border border-amber-200";
            statusText = "Paid · Awaiting Trainer Acceptance";
          } else if (m.status === "EXHAUSTED") {
            statusBadgeClass = "bg-slate-100 text-slate-500 border border-slate-200";
            statusText = "Sessions Exhausted";
          } else if (m.status === "REJECTED") {
            statusBadgeClass = "bg-rose-50 text-rose-700 border border-rose-200";
            statusText = "Declined · Refunded";
          }

          return (
            <div
              key={m.id}
              className="flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition hover:shadow-sm"
            >
              <div>
                {/* Header status */}
                <div className="flex items-center justify-between gap-2 mb-2">
                  <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${statusBadgeClass}`}>
                    <span className={`h-1.5 w-1.5 rounded-full ${isActive ? "bg-emerald-600" : isAwaitingAcceptance ? "bg-amber-500" : "bg-slate-400"}`} />
                    {statusText}
                  </span>

                  <span className="text-[11px] font-semibold text-slate-500">
                    {m.category}
                  </span>
                </div>

                <h3 className="text-base font-bold text-slate-900">{m.packageName}</h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Coach: <strong className="text-slate-800">{m.trainerName}</strong>
                </p>

                {/* Metrics */}
                <div className="mt-4 grid grid-cols-2 gap-2 rounded-xl bg-slate-50 p-2.5 text-xs border border-slate-100">
                  <div>
                    <span className="text-[10px] uppercase font-bold text-slate-400 block">Credits Left</span>
                    <span className="text-sm font-extrabold text-slate-900">
                      {isUnlimited ? "Unlimited" : `${remainingSessions} / ${m.sessionsTotal}`}
                    </span>
                  </div>

                  <div>
                    <span className="text-[10px] uppercase font-bold text-slate-400 block">Expires</span>
                    <span className="text-xs font-semibold text-slate-700">
                      {m.expiresAt ? new Date(m.expiresAt).toLocaleDateString() : isAwaitingAcceptance ? "Upon Acceptance" : "Not Set"}
                    </span>
                  </div>
                </div>

                {/* Attendance Code Box */}
                {isActive && (
                  <div className="mt-4 flex items-center justify-between rounded-xl border border-rose-100 bg-rose-50/50 px-3 py-2">
                    <div>
                      <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                        Your Check-in Code
                      </span>
                      <span className="font-mono text-xs font-bold text-slate-900">
                        {m.reference}
                      </span>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => handleCopy(m)}
                        title="Copy Code"
                        className="rounded-lg p-1.5 text-slate-500 hover:bg-white hover:text-slate-800 transition"
                      >
                        {copiedId === m.id ? (
                          <Check className="h-3.5 w-3.5 text-emerald-600" />
                        ) : (
                          <Copy className="h-3.5 w-3.5" />
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => handleShowQr(m)}
                        title="Display Scannable QR Code"
                        className="inline-flex items-center gap-1 rounded-lg bg-white px-2 py-1 text-[11px] font-bold text-[var(--primary-button)] hover:bg-rose-50 transition border border-rose-200/60 shadow-2xs"
                      >
                        <QrIcon className="h-3.5 w-3.5" />
                        Show QR
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Footer */}
              <div className="mt-5 pt-3 border-t border-slate-100 flex items-center justify-between">
                <span className="text-[11px] text-slate-400 font-medium">
                  {formatPaise(m.priceMinor)}
                </span>

                {isActive && (
                  <Link
                    href={`/fitness/trainer/${m.trainerUserId}#book`}
                    className="inline-flex items-center gap-1 text-xs font-bold text-[var(--primary-button)] hover:underline"
                  >
                    Book Next Session
                    <ChevronRight className="h-3.5 w-3.5" />
                  </Link>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* QR Code Enlarged Modal */}
      {selectedQr && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
          <div className="relative w-full max-w-sm rounded-3xl bg-white p-6 shadow-2xl text-center">
            <h3 className="text-base font-bold text-slate-900">{selectedQr.packageName}</h3>
            <p className="text-xs text-[var(--primary-button)] font-semibold mt-0.5">
              Coach {selectedQr.trainerName}
            </p>

            <div className="mx-auto my-5 flex w-fit items-center justify-center rounded-2xl border border-slate-200 bg-white p-4 shadow-inner">
              {qrDataUrl ? (
                <img
                  src={qrDataUrl}
                  alt={`QR for ${selectedQr.packageName}`}
                  className="h-48 w-48 object-contain"
                />
              ) : (
                <div className="h-48 w-48 flex items-center justify-center text-xs text-slate-400">
                  Generating QR...
                </div>
              )}
            </div>

            <div className="rounded-xl bg-slate-50 p-2.5 text-center mb-5 border border-slate-100">
              <span className="text-[10px] uppercase font-bold text-slate-400 block">Present this code at check-in</span>
              <span className="font-mono text-sm font-black text-slate-900 tracking-wider">
                {selectedQr.reference}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <a
                href={qrDataUrl}
                download={`${selectedQr.reference}-QR.png`}
                className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--primary-button)] py-2.5 text-xs font-bold text-white shadow-sm hover:bg-[var(--primary-button-hover)] transition"
              >
                <Download className="h-3.5 w-3.5" />
                Download Pass
              </a>
              <button
                type="button"
                onClick={() => setSelectedQr(null)}
                className="rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-semibold text-slate-600 hover:bg-slate-50 transition"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

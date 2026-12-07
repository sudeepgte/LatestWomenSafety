"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { CheckCircle2, ChevronDown, ChevronRight, LifeBuoy, ShieldAlert, ShieldCheck, Sparkles, UserCheck } from "lucide-react";
import { GLOW_AVAILABILITY_CHANNEL } from "@/components/glow/glow-online-toggle";

export function GlowSidebarStudioCard({
  isVerified,
  isIndependent,
  completionPercent,
  verificationStatus,
  acceptingBookings,
}: {
  isVerified: boolean;
  isIndependent: boolean;
  completionPercent: number;
  verificationStatus: string;
  acceptingBookings: boolean;
}) {
  const [liveAccepting, setLiveAccepting] = useState(acceptingBookings);

  useEffect(() => {
    setLiveAccepting(acceptingBookings);
  }, [acceptingBookings]);

  useEffect(() => {
    let ch: BroadcastChannel | null = null;
    try {
      if (typeof BroadcastChannel !== "undefined") {
        ch = new BroadcastChannel(GLOW_AVAILABILITY_CHANNEL);
        ch.onmessage = (event) => {
          if (typeof event.data?.accepting === "boolean") setLiveAccepting(event.data.accepting);
        };
      }
    } catch {
      // ignore
    }
    return () => ch?.close();
  }, []);
  const statusLabel = isVerified
    ? isIndependent
      ? "Verified Stylist"
      : "Verified Salon"
    : verificationStatus === "PENDING_REVIEW"
      ? "Under Review"
      : verificationStatus === "CHANGES_REQUESTED"
        ? "Updates Needed"
        : verificationStatus === "REJECTED"
          ? "Not Approved"
          : verificationStatus === "SUSPENDED"
            ? "Suspended"
            : "Profile Incomplete";

  return (
    <div
      className={`rounded-2xl border p-3 ${
        isVerified ? "border-emerald-200 bg-emerald-50/70" : "border-[#fecdd3] bg-[#fff1f2]/80"
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#0f172a]">
          {isVerified ? (
            <CheckCircle2 className="h-3.5 w-3.5 text-[#059669]" />
          ) : (
            <Sparkles className="h-3.5 w-3.5 text-[#e11d48]" />
          )}
          {statusLabel}
        </span>
        <span className="text-[11px] font-extrabold text-[#0f172a]">{completionPercent}%</span>
      </div>
      <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white/80">
        <div
          className={`h-full rounded-full transition-all duration-500 ${isVerified ? "bg-[#059669]" : "bg-[#f43f5e]"}`}
          style={{ width: `${Math.min(100, Math.max(0, completionPercent))}%` }}
        />
      </div>
      {isVerified ? (
        <div className="mt-2 flex items-center justify-between text-[11px]">
          <span className={liveAccepting ? "font-semibold text-[#059669]" : "font-semibold text-[#64748b]"}>
            {liveAccepting ? "Accepting bookings" : "Bookings paused"}
          </span>
          <Link href="/salons/profile" className="font-bold text-[#0f172a] hover:text-[#e11d48]">
            Profile
          </Link>
        </div>
      ) : (
        <Link
          href={verificationStatus === "PENDING_REVIEW" ? "/salons/verification-status" : "/salons/profile-completion"}
          className="mt-2 inline-flex items-center gap-1 text-[11px] font-bold text-[#e11d48] hover:underline"
        >
          {verificationStatus === "PENDING_REVIEW" ? "View review status" : "Complete profile"}
          <ChevronRight className="h-3 w-3" />
        </Link>
      )}
    </div>
  );
}

export function GlowNavProfile({
  name,
  roleLabel,
  avatarUrl,
  email,
  isVerified,
  completionPercent,
}: {
  name: string;
  roleLabel: string;
  avatarUrl: string | null;
  email: string;
  isVerified: boolean;
  completionPercent: number;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  const initials =
    name
      .split(" ")
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase())
      .join("") || "GS";

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="flex items-center gap-2 rounded-xl border border-[#e2e8f0] bg-white px-2.5 py-1.5 text-left transition hover:border-[#fecdd3] hover:bg-[#fff1f2]/40"
      >
        <div className="grid h-8 w-8 shrink-0 place-items-center overflow-hidden rounded-lg bg-[#fff1f2] text-xs font-black text-[#e11d48]">
          {avatarUrl ? <img src={avatarUrl} alt={name} className="h-full w-full object-cover" /> : initials}
        </div>
        <div className="hidden min-w-0 sm:block">
          <p className="max-w-[140px] truncate text-xs font-bold text-[#0f172a]">{name}</p>
          <p className="max-w-[140px] truncate text-[11px] text-[#64748b]">
            {roleLabel} · {completionPercent}%
          </p>
        </div>
        <ChevronDown className="h-3.5 w-3.5 text-[#64748b]" />
      </button>

      {open ? (
        <div className="absolute right-0 z-50 mt-2 w-60 rounded-2xl border border-[#e2e8f0] bg-white p-2 shadow-xl">
          <div className="border-b border-[#f1f5f9] px-2.5 py-2">
            <p className="truncate text-xs font-bold text-[#0f172a]">{name}</p>
            <p className="truncate text-[11px] text-[#64748b]">{email}</p>
            <span
              className={`mt-1.5 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                isVerified ? "bg-emerald-50 text-[#059669]" : "bg-[#fff1f2] text-[#e11d48]"
              }`}
            >
              {isVerified ? <ShieldCheck className="h-3 w-3" /> : <ShieldAlert className="h-3 w-3" />}
              {isVerified ? "Verified Partner" : "Verification Pending"}
            </span>
          </div>
          <div className="mt-1.5 space-y-0.5 text-xs font-semibold text-[#334155]">
            <Link
              href="/salons/profile"
              onClick={() => setOpen(false)}
              className="flex items-center gap-2 rounded-xl px-2.5 py-2 hover:bg-[#fff1f2] hover:text-[#e11d48]"
            >
              <UserCheck className="h-3.5 w-3.5" />
              My Profile &amp; Settings
            </Link>
            <Link
              href="/salons/verification-status"
              onClick={() => setOpen(false)}
              className="flex items-center gap-2 rounded-xl px-2.5 py-2 hover:bg-[#fff1f2] hover:text-[#e11d48]"
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              Verification Status
            </Link>
            <Link
              href="/salons/help"
              onClick={() => setOpen(false)}
              className="flex items-center gap-2 rounded-xl px-2.5 py-2 hover:bg-[#fff1f2] hover:text-[#e11d48]"
            >
              <LifeBuoy className="h-3.5 w-3.5" />
              Help &amp; Support
            </Link>
          </div>
        </div>
      ) : null}
    </div>
  );
}

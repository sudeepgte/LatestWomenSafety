"use client";

import Link from "next/link";
import { useState } from "react";
import { AlertTriangle, CheckCircle2, ShieldAlert, X, XCircle } from "lucide-react";
import { api } from "@/lib/api-client";

export function LawyerStatusPopups({
  profileComplete,
  verificationStatus,
  reviewNote,
  approvalPopupSeen,
}: {
  profileComplete: boolean;
  verificationStatus?: string | null;
  reviewNote?: string | null;
  approvalPopupSeen?: boolean;
}) {
  const [dismissIncomplete, setDismissIncomplete] = useState(false);
  const [dismissDecision, setDismissDecision] = useState(Boolean(approvalPopupSeen));

  async function ackDecision() {
    setDismissDecision(true);
    try {
      await api("/api/lawyer/provider/approval-ack", { method: "POST" });
    } catch {
      // ignore
    }
  }

  // 1. Incomplete Profile Popup
  if (!profileComplete && !dismissIncomplete && verificationStatus !== "PENDING_REVIEW") {
    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="lawyer-incomplete-title"
        className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
      >
        <div className="surface relative w-full max-w-md rounded-2xl border border-[var(--rose-border)] bg-white p-6 shadow-xl">
          <button
            type="button"
            onClick={() => setDismissIncomplete(true)}
            aria-label="Close"
            className="absolute right-4 top-4 rounded-lg p-1.5 text-muted hover:bg-[var(--bg-page)]"
          >
            <X className="h-4 w-4" />
          </button>
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[var(--rose-soft)] text-[var(--primary-button)]">
            <ShieldAlert className="h-6 w-6" />
          </div>
          <h2 id="lawyer-incomplete-title" className="mt-4 text-center text-xl font-bold text-[var(--navy)]">
            Complete Your Professional Profile
          </h2>
          <p className="mt-2 text-center text-sm leading-6 text-[var(--text-gray)]">
            Welcome to your Lawyer Dashboard. Please complete your professional profile and submit it for verification before accessing dashboard features.
          </p>
          <div className="mt-6 flex flex-col gap-2.5 sm:flex-row">
            <Link
              href="/lawyer/profile-completion"
              className="bg-brand flex-1 justify-center min-h-[44px] text-sm font-bold"
            >
              Complete Profile
            </Link>
            <button
              type="button"
              onClick={() => setDismissIncomplete(true)}
              className="btn-secondary flex-1 justify-center min-h-[44px] text-sm font-semibold"
            >
              Maybe Later
            </button>
          </div>
        </div>
      </div>
    );
  }

  // 2. Approved / Rejected / Changes Requested Popups
  if (!dismissDecision && (verificationStatus === "APPROVED" || verificationStatus === "REJECTED" || verificationStatus === "CHANGES_REQUESTED")) {
    const isApproved = verificationStatus === "APPROVED";
    const isRejected = verificationStatus === "REJECTED";

    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="lawyer-decision-title"
        className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
      >
        <div className="surface relative w-full max-w-md rounded-2xl border border-[var(--rose-border)] bg-white p-6 shadow-xl">
          <button
            type="button"
            onClick={() => void ackDecision()}
            aria-label="Close"
            className="absolute right-4 top-4 rounded-lg p-1.5 text-muted hover:bg-[var(--bg-page)]"
          >
            <X className="h-4 w-4" />
          </button>

          <div
            className={`mx-auto flex h-12 w-12 items-center justify-center rounded-full ${
              isApproved
                ? "bg-emerald-50 text-emerald-600"
                : isRejected
                  ? "bg-red-50 text-red-600"
                  : "bg-amber-50 text-amber-600"
            }`}
          >
            {isApproved ? (
              <CheckCircle2 className="h-7 w-7" />
            ) : isRejected ? (
              <XCircle className="h-7 w-7" />
            ) : (
              <AlertTriangle className="h-7 w-7" />
            )}
          </div>

          <h2 id="lawyer-decision-title" className="mt-4 text-center text-xl font-bold text-[var(--navy)]">
            {isApproved
              ? "Profile Approved Successfully!"
              : isRejected
                ? "Profile Verification Rejected"
                : "Changes Requested"}
          </h2>

          <p className="mt-2 text-center text-sm leading-6 text-[var(--text-gray)]">
            {isApproved
              ? "Congratulations! Your professional profile has been verified and approved by our team. You can now access your lawyer dashboard features and manage your consultations and appointments."
              : isRejected
                ? "Your professional profile could not be approved at this time. Please review the reason provided by our team and update your details."
                : "Our team has reviewed your professional profile and requested a few changes. Please review the comments, update the required details, and resubmit your profile for verification."}
          </p>

          {!isApproved && reviewNote ? (
            <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
              <span className="font-bold">Admin Feedback:</span> {reviewNote}
            </div>
          ) : null}

          <div className="mt-6 flex flex-col gap-2.5 sm:flex-row">
            {!isApproved ? (
              <Link
                href="/lawyer/profile-completion"
                onClick={() => void ackDecision()}
                className="bg-brand flex-1 justify-center min-h-[44px] text-sm font-bold"
              >
                Update Profile
              </Link>
            ) : null}
            <button
              type="button"
              onClick={() => void ackDecision()}
              className={`${isApproved ? "bg-brand" : "btn-secondary"} flex-1 justify-center min-h-[44px] text-sm font-bold`}
            >
              {isApproved ? "Continue to Dashboard" : "Close"}
            </button>
          </div>
        </div>
      </div>
    );
  }

  return null;
}

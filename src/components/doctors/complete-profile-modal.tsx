"use client";

import Link from "next/link";
import { CheckCircle2, ArrowRight } from "lucide-react";

export function CompleteProfileModal() {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="complete-doctor-profile-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0f172a]/55 p-4 backdrop-blur-xs"
    >
      <div className="surface w-full max-w-md rounded-2xl border border-[var(--rose-border)] bg-white p-6 shadow-2xl">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[var(--rose-soft)] text-[var(--primary-button)]">
          <CheckCircle2 className="h-7 w-7" />
        </div>
        <h2
          id="complete-doctor-profile-title"
          className="mt-4 text-center text-xl font-bold text-[var(--navy)]"
        >
          Complete Your Doctor Profile
        </h2>
        <p className="mt-2.5 text-center text-sm leading-6 text-[var(--text-gray)]">
          Welcome! Before accessing other dashboard features, please complete your doctor profile. Adding your professional details helps patients understand your qualifications and experience.
        </p>
        <div className="mt-6">
          <Link
            href="/doctors/profile-completion"
            className="bg-brand inline-flex w-full min-h-[44px] items-center justify-center gap-2 text-sm font-bold shadow-sm"
          >
            <span>Complete My Profile</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </div>
    </div>
  );
}

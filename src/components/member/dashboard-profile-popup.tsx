"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ShieldAlert, X } from "lucide-react";

const DISMISS_KEY = "fdf_member_profile_popup_dismissed";

export function DashboardProfilePopup({ isComplete }: { isComplete: boolean }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (isComplete) {
      try {
        sessionStorage.removeItem(DISMISS_KEY);
      } catch {
        // ignore
      }
      return;
    }
    try {
      if (sessionStorage.getItem(DISMISS_KEY) !== "1") {
        setOpen(true);
      }
    } catch {
      setOpen(true);
    }
  }, [isComplete]);

  function handleMaybeLater() {
    try {
      sessionStorage.setItem(DISMISS_KEY, "1");
    } catch {
      // ignore
    }
    setOpen(false);
  }

  if (!open || isComplete) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="complete-user-profile-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
    >
      <div className="surface relative w-full max-w-md rounded-2xl border border-[var(--rose-border)] bg-white p-6 shadow-xl">
        <button
          type="button"
          onClick={handleMaybeLater}
          aria-label="Close"
          className="absolute right-4 top-4 rounded-lg p-1.5 text-muted hover:bg-[var(--bg-page)]"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[var(--rose-soft)] text-[var(--primary-button)]">
          <ShieldAlert className="h-6 w-6" />
        </div>

        <h2 id="complete-user-profile-title" className="mt-4 text-center text-xl font-bold text-[var(--navy)]">
          Complete Your Profile
        </h2>
        <p className="mt-2 text-center text-sm leading-6 text-[var(--text-gray)]">
          Your account has been created successfully. Please complete your profile and emergency contact details to help us provide a better and safer experience.
        </p>

        <div className="mt-6 flex flex-col gap-2.5 sm:flex-row">
          <button
            type="button"
            onClick={() => {
              setOpen(false);
              router.push("/profile");
            }}
            className="bg-brand flex-1 justify-center min-h-[44px] text-sm font-bold"
          >
            Complete Profile
          </button>
          <button
            type="button"
            onClick={handleMaybeLater}
            className="btn-secondary flex-1 justify-center min-h-[44px] text-sm font-semibold"
          >
            Maybe Later
          </button>
        </div>
      </div>
    </div>
  );
}

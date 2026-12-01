"use client";

import { useEffect, useState } from "react";
import { Heart } from "lucide-react";

const STORAGE_KEY = "fdf_wishlist_events";

function readWishlist(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((v): v is string => typeof v === "string") : [];
  } catch {
    return [];
  }
}

export function EventWishlistButton({
  eventId,
  variant = "icon",
}: {
  eventId: string;
  variant?: "icon" | "button";
}) {
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    setSaved(readWishlist().includes(eventId));
  }, [eventId]);

  function toggle() {
    const current = readWishlist();
    const next = current.includes(eventId)
      ? current.filter((id) => id !== eventId)
      : [...current, eventId];
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota errors
    }
    setSaved(next.includes(eventId));
  }

  if (variant === "button") {
    return (
      <button
        type="button"
        onClick={toggle}
        aria-pressed={saved}
        className={`w-full inline-flex items-center justify-center gap-2 rounded-xl border px-4 py-2.5 text-xs font-bold transition ${
          saved
            ? "border-[var(--rose-border)] bg-[var(--rose-soft)] text-[var(--primary-button)]"
            : "border-line bg-white text-[var(--navy)] hover:bg-slate-50"
        }`}
      >
        <Heart className={`h-4 w-4 ${saved ? "fill-[var(--primary-button)] text-[var(--primary-button)]" : ""}`} />
        {saved ? "Saved to Wishlist" : "Add to Wishlist"}
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={saved ? "Remove from wishlist" : "Add to wishlist"}
      aria-pressed={saved}
      className={`grid h-9 w-9 place-items-center rounded-full border backdrop-blur-sm transition shadow-xs ${
        saved
          ? "border-[var(--rose-border)] bg-[var(--rose-soft)] text-[var(--primary-button)]"
          : "border-white/60 bg-white/90 text-slate-600 hover:text-[var(--primary-button)]"
      }`}
    >
      <Heart className={`h-4 w-4 ${saved ? "fill-[var(--primary-button)]" : ""}`} />
    </button>
  );
}

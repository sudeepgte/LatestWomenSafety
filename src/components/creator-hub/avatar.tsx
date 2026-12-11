"use client";

import { useEffect, useState } from "react";

export function getInitials(name?: string | null): string {
  const parts = (name || "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return "M";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ""}${parts[1][0] ?? ""}`.toUpperCase();
}

export function formatRelativeTime(dateInput: string | Date): string {
  const date = typeof dateInput === "string" ? new Date(dateInput) : dateInput;
  const diffSec = Math.max(0, Math.floor((Date.now() - date.getTime()) / 1000));
  if (diffSec < 60) return "now";
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 7) return `${diffDay}d`;
  return date.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
}

const SIZE_MAP = {
  xs: "h-7 w-7 text-[10px]",
  sm: "h-8 w-8 text-[11px]",
  md: "h-9 w-9 text-xs",
  lg: "h-12 w-12 text-sm",
  xl: "h-14 w-14 text-sm",
  "2xl": "h-20 w-20 sm:h-28 sm:w-28 text-xl sm:text-2xl",
  profile: "h-[84px] w-[84px] text-xl sm:h-[104px] sm:w-[104px] lg:h-32 lg:w-32 lg:text-2xl",
  edit: "h-[80px] w-[80px] text-xl",
} as const;

export function CreatorAvatar({
  src,
  name,
  size = "md",
  className = "",
}: {
  src?: string | null;
  name?: string | null;
  size?: keyof typeof SIZE_MAP;
  className?: string;
}) {
  const sizeCls = SIZE_MAP[size];
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (src && !failed) {
    return (
      <img
        src={src}
        alt={name || "Member avatar"}
        onError={() => setFailed(true)}
        className={`${sizeCls} shrink-0 rounded-full border border-[#E2E8F0] object-cover ${className}`}
      />
    );
  }
  return (
    <span
      className={`grid ${sizeCls} shrink-0 place-items-center rounded-full border border-[#FECDD3] bg-[#FFF1F2] font-bold text-[#E11D48] ${className}`}
    >
      {getInitials(name)}
    </span>
  );
}

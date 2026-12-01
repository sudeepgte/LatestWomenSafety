"use client";

import { useState, useRef, useEffect } from "react";
import Link from "next/link";
import { User, LogOut, Settings, ChevronDown, CheckCircle2, ShieldCheck } from "lucide-react";
import { LogoutButton } from "@/components/forms/logout-button";

interface TrainerNavProfileProps {
  name: string;
  roleLabel: string;
  avatarUrl?: string | null;
  email?: string;
  isVerified?: boolean;
}

export function TrainerNavProfile({
  name,
  roleLabel,
  avatarUrl,
  email,
  isVerified = false,
}: TrainerNavProfileProps) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (ref.current && !ref.current.contains(event.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const initials = name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className="flex items-center gap-2.5 rounded-full p-1 pl-2 text-left hover:bg-slate-100 transition focus:outline-none"
        aria-expanded={open}
        aria-label="Trainer profile menu"
      >
        <div className="hidden sm:block text-right">
          <div className="flex items-center justify-end gap-1">
            <span className="text-xs font-bold text-slate-900 line-clamp-1">{name}</span>
            {isVerified && <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />}
          </div>
          <span className="text-[10px] text-slate-500 font-medium block">{roleLabel}</span>
        </div>

        {avatarUrl ? (
          <img
            src={avatarUrl}
            alt={name}
            className="h-8 w-8 rounded-full border border-slate-200 object-cover shadow-2xs"
          />
        ) : (
          <div className="grid h-8 w-8 place-items-center rounded-full bg-[var(--navy)] text-xs font-bold text-white shadow-2xs">
            {initials || "T"}
          </div>
        )}

        <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
      </button>

      {open && (
        <div className="absolute right-0 top-full mt-2 w-56 rounded-2xl border border-slate-200/90 bg-white py-2 shadow-xl z-50 animate-in fade-in slide-in-from-top-1">
          <div className="px-4 py-2 border-b border-slate-100">
            <p className="text-xs font-bold text-slate-900">{name}</p>
            {email && <p className="text-[11px] text-slate-500 truncate">{email}</p>}
            <div className="mt-1 flex items-center gap-1.5">
              <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[9px] font-bold ${
                isVerified ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"
              }`}>
                {isVerified ? "Verified Coach" : "Pending Verification"}
              </span>
            </div>
          </div>

          <div className="py-1">
            <Link
              href="/fitness/trainer/profile"
              onClick={() => setOpen(false)}
              className="flex items-center gap-2.5 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 hover:text-[var(--primary-button)] transition"
            >
              <User className="h-4 w-4 text-slate-400" />
              <span>Edit Coach Profile</span>
            </Link>

            <Link
              href="/fitness/trainer/profile-completion"
              onClick={() => setOpen(false)}
              className="flex items-center gap-2.5 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 hover:text-[var(--primary-button)] transition"
            >
              <Settings className="h-4 w-4 text-slate-400" />
              <span>Studio Credentials</span>
            </Link>
          </div>

          <div className="border-t border-slate-100 pt-1 px-2">
            <LogoutButton
              className="w-full justify-start text-xs text-rose-600 hover:bg-rose-50"
              redirectTo="/fitness/trainer/login"
            />
          </div>
        </div>
      )}
    </div>
  );
}

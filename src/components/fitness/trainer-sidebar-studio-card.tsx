import Link from "next/link";
import { ShieldCheck, AlertCircle, ArrowUpRight, CheckCircle2 } from "lucide-react";

interface TrainerSidebarStudioCardProps {
  trainerId: string;
  isVerified: boolean;
  completionPercent: number;
  onlineActive: boolean;
}

export function TrainerSidebarStudioCard({
  trainerId,
  isVerified,
  completionPercent,
  onlineActive,
}: TrainerSidebarStudioCardProps) {
  return (
    <div className="rounded-2xl border border-rose-100 bg-rose-50/50 p-3 text-xs shadow-2xs">
      <div className="flex items-center justify-between gap-1 mb-1.5">
        <span className="font-bold text-[10px] uppercase tracking-wider text-[var(--primary-button)]">
          Coach Studio
        </span>
        <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[9px] font-bold ${
          isVerified ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"
        }`}>
          {isVerified ? (
            <>
              <ShieldCheck className="h-2.5 w-2.5 text-emerald-600" />
              Verified
            </>
          ) : (
            "Pending"
          )}
        </span>
      </div>

      <div className="space-y-1 text-[11px] text-slate-600 mb-2">
        <div className="flex justify-between items-center">
          <span>Profile Readiness</span>
          <span className="font-bold text-slate-800">{completionPercent}%</span>
        </div>
        <div className="h-1.5 w-full rounded-full bg-rose-100 overflow-hidden">
          <div
            className="h-full bg-[var(--primary-button)] rounded-full transition-all duration-300"
            style={{ width: `${Math.min(100, Math.max(10, completionPercent))}%` }}
          />
        </div>
      </div>

      {completionPercent < 100 ? (
        <Link
          href="/fitness/trainer/profile-completion"
          className="flex items-center justify-between w-full rounded-xl bg-white px-2.5 py-1.5 text-[11px] font-bold text-[var(--primary-button)] border border-rose-200/80 hover:bg-rose-50 transition"
        >
          <span>Complete Profile</span>
          <ArrowUpRight className="h-3 w-3" />
        </Link>
      ) : (
        <Link
          href={`/fitness/trainer/${trainerId}`}
          target="_blank"
          className="flex items-center justify-between w-full rounded-xl bg-white px-2.5 py-1.5 text-[11px] font-bold text-slate-700 border border-slate-200 hover:bg-slate-50 transition"
        >
          <span>View Public Store</span>
          <ArrowUpRight className="h-3 w-3 text-slate-400" />
        </Link>
      )}
    </div>
  );
}

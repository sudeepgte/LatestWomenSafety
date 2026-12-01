"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { formatPaise } from "@/lib/money";
import { Check, ShieldCheck, ArrowRight, RefreshCw, Zap } from "lucide-react";
import { api } from "@/lib/api-client";
import { useToasts } from "@/components/ui/toast";

interface PackageCardProps {
  trainerUserId: string;
  pack: {
    id: string;
    name: string;
    category: string;
    description: string;
    priceMinor: number;
    sessions: number;
    validityDays: number;
    deliveryMode: string;
    benefits?: string | null;
    cancellationPolicy: string;
    refundPolicy: string;
  };
}

export function PublicPackageCard({ trainerUserId, pack }: PackageCardProps) {
  const [pending, setPending] = useState(false);
  const router = useRouter();
  const push = useToasts((state) => state.push);
  const isUnlimited = pack.sessions === 0;

  async function handleBook() {
    setPending(true);
    try {
      const res = await api<{ purchaseId: string; bookingId?: string; payment?: { id: string } }>("/api/fitness/member/book", {
        method: "POST",
        body: JSON.stringify({
          trainerUserId,
          kind: "PACKAGE",
          packageId: pack.id,
          acknowledgements: true,
        }),
      });

      if (res.payment?.id) {
        push("Redirecting to secure checkout...", "ok");
        router.push(`/payments/checkout?orderId=${res.payment.id}`);
      } else {
        push("Package booked successfully! Awaiting trainer acceptance.", "ok");
        router.push("/fitness/my-bookings");
      }
    } catch (err: unknown) {
      const apiErr = err as { status?: number; code?: string; message?: string };
      if (apiErr?.status === 401 || apiErr?.code === "UNAUTHORIZED") {
        push("Please sign in as a member to book this package.", "err");
        router.push(`/login?redirect=/fitness/trainer/${trainerUserId}#packages`);
        return;
      }
      push((err instanceof Error ? err.message : apiErr?.message) || "Unable to proceed with package booking.", "err");
      setPending(false);
    }
  }

  return (
    <div className="flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs transition hover:shadow-md hover:border-rose-200">
      <div>
        <div className="flex items-center justify-between gap-2 mb-2">
          <span className="rounded-full bg-rose-50 px-2.5 py-0.5 text-[10px] font-bold text-[var(--primary-button)] uppercase tracking-wider border border-rose-100">
            {pack.category}
          </span>
          <span className="text-[11px] font-medium text-slate-500">
            {pack.deliveryMode}
          </span>
        </div>

        <h3 className="text-lg font-bold text-slate-900 line-clamp-1">{pack.name}</h3>
        <p className="text-xs text-slate-500 mt-1.5 line-clamp-2 leading-relaxed">
          {pack.description}
        </p>

        {/* Price & Features */}
        <div className="mt-4 flex items-baseline gap-2">
          <span className="text-2xl font-black text-slate-900">
            {formatPaise(pack.priceMinor)}
          </span>
          <span className="text-xs text-slate-500 font-medium">
            / {pack.validityDays} days validity
          </span>
        </div>

        <div className="mt-3 space-y-1.5 text-xs text-slate-600">
          <div className="flex items-center gap-2">
            <Check className="h-4 w-4 text-emerald-600 shrink-0" />
            <span>
              {isUnlimited ? (
                <strong className="text-slate-900">Unlimited sessions</strong>
              ) : (
                <>
                  <strong className="text-slate-900">{pack.sessions} Sessions</strong> included
                </>
              )}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <Check className="h-4 w-4 text-emerald-600 shrink-0" />
            <span>Valid for {pack.validityDays} days from coach acceptance</span>
          </div>

          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-emerald-600 shrink-0" />
            <span>Includes digital package attendance QR upon approval</span>
          </div>
        </div>
      </div>

      <div className="mt-6 pt-4 border-t border-slate-100">
        <button
          type="button"
          onClick={handleBook}
          disabled={pending}
          className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--primary-button)] py-2.5 px-4 text-xs font-bold text-white shadow-sm hover:bg-[var(--primary-button-hover)] active:scale-95 transition disabled:opacity-50"
        >
          {pending ? (
            <>
              <RefreshCw className="h-3.5 w-3.5 animate-spin" />
              Processing...
            </>
          ) : (
            <>
              Book Package
              <ArrowRight className="h-3.5 w-3.5" />
            </>
          )}
        </button>
      </div>
    </div>
  );
}

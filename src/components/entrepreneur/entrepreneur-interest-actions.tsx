"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { CheckCircle2, FileSignature } from "lucide-react";
import { api } from "@/lib/api-client";
import { useToasts } from "@/components/ui/toast";

export function EntrepreneurInterestActions({
  interestId,
  consentEntrepreneur,
  agreementId,
  agreementStatus,
  entrepreneurSignedAt,
}: {
  interestId: string;
  consentEntrepreneur: boolean;
  agreementId?: string | null;
  agreementStatus?: string | null;
  entrepreneurSignedAt?: string | Date | null;
}) {
  const router = useRouter();
  const push = useToasts((s) => s.push);
  const [busy, setBusy] = useState(false);

  async function handleConsent(consent: boolean) {
    setBusy(true);
    try {
      await api(`/api/entrepreneur/interests/${interestId}/consent`, {
        method: "POST",
        body: JSON.stringify({ consent }),
      });
      push(consent ? "Introduction consent confirmed." : "Consent withdrawn.");
      router.refresh();
    } catch (e) {
      push(e instanceof Error ? e.message : "Action failed.", "err");
    } finally {
      setBusy(false);
    }
  }

  async function handleSign() {
    if (!agreementId) return;
    setBusy(true);
    try {
      await api(`/api/entrepreneur/agreements/${agreementId}/sign`, { method: "POST" });
      push("Agreement signed successfully.");
      router.refresh();
    } catch (e) {
      push(e instanceof Error ? e.message : "Could not sign agreement.", "err");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      {!consentEntrepreneur ? (
        <button
          type="button"
          disabled={busy}
          onClick={() => handleConsent(true)}
          className="inline-flex items-center gap-1 rounded-full border border-[#fecdd3] bg-[#FFF1F5] px-3 py-1.5 text-xs font-semibold text-[#E91E63] hover:bg-[#ffe4e6]"
        >
          <CheckCircle2 className="h-3.5 w-3.5" />
          Consent to Introduction
        </button>
      ) : (
        <span className="rounded-full bg-[#f0fdf4] px-3 py-1 text-[11px] font-semibold text-[#16A36A]">
          Consent Granted ✓
        </span>
      )}

      {agreementId && !entrepreneurSignedAt && agreementStatus !== "CANCELLED" && (
        <button
          type="button"
          disabled={busy}
          onClick={handleSign}
          className="inline-flex items-center gap-1 rounded-full bg-[#E91E63] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#d81b60]"
        >
          <FileSignature className="h-3.5 w-3.5" />
          Sign Agreement
        </button>
      )}
    </div>
  );
}

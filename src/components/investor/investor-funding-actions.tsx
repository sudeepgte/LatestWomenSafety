"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { AlertTriangle, CheckCircle2, CreditCard, FileSignature } from "lucide-react";
import { api } from "@/lib/api-client";
import { useToasts } from "@/components/ui/toast";

export function InvestorInterestRowActions({
  interestId,
  consentInvestor,
  agreementId,
  agreementStatus,
  investorSignedAt,
}: {
  interestId: string;
  consentInvestor: boolean;
  agreementId?: string | null;
  agreementStatus?: string | null;
  investorSignedAt?: string | Date | null;
}) {
  const router = useRouter();
  const push = useToasts((s) => s.push);
  const [busy, setBusy] = useState(false);

  async function grantConsent() {
    setBusy(true);
    try {
      await api(`/api/investor/interests/${interestId}/consent`, {
        method: "POST",
        body: JSON.stringify({ consent: true }),
      });
      push("Consent confirmed.");
      router.refresh();
    } catch (e) {
      push(e instanceof Error ? e.message : "Failed.", "err");
    } finally {
      setBusy(false);
    }
  }

  async function signAgreement() {
    if (!agreementId) return;
    setBusy(true);
    try {
      await api(`/api/investor/agreements/${agreementId}/sign`, { method: "POST" });
      push("Agreement signed!");
      router.refresh();
    } catch (e) {
      push(e instanceof Error ? e.message : "Could not sign agreement.", "err");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      {!consentInvestor && (
        <button
          type="button"
          disabled={busy}
          onClick={grantConsent}
          className="inline-flex items-center gap-1 rounded-full border border-[#fecdd3] bg-[#FFF1F5] px-3 py-1.5 text-xs font-semibold text-[#E91E63]"
        >
          <CheckCircle2 className="h-3.5 w-3.5" />
          Confirm Introduction Consent
        </button>
      )}
      {agreementId && !investorSignedAt && agreementStatus !== "CANCELLED" && (
        <button
          type="button"
          disabled={busy}
          onClick={signAgreement}
          className="inline-flex items-center gap-1 rounded-full bg-[#E91E63] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#d81b60]"
        >
          <FileSignature className="h-3.5 w-3.5" />
          Sign Agreement
        </button>
      )}
    </div>
  );
}

export function InvestorFundingPayButton({
  transactionId,
  transactionRef,
  status,
  amountFormatted,
  proposalTitle,
}: {
  transactionId: string;
  transactionRef: string;
  status: string;
  amountFormatted: string;
  proposalTitle: string;
}) {
  const router = useRouter();
  const push = useToasts((s) => s.push);
  const [busy, setBusy] = useState(false);
  const [checkoutData, setCheckoutData] = useState<{
    providerOrderId: string;
    callbackToken: string;
    liveMode: boolean;
  } | null>(null);

  async function initiate() {
    setBusy(true);
    try {
      const res = await api<{ providerOrderId: string; callbackToken: string; liveMode: boolean }>(
        `/api/investor/funding/${transactionId}/initiate`,
        { method: "POST" },
      );
      setCheckoutData(res);
    } catch (e) {
      push(e instanceof Error ? e.message : "Could not initiate payment.", "err");
    } finally {
      setBusy(false);
    }
  }

  async function completeCallback(success: boolean) {
    if (!checkoutData) return;
    setBusy(true);
    try {
      await api("/api/investor/funding/callback", {
        method: "POST",
        body: JSON.stringify({
          transactionRef,
          providerOrderId: checkoutData.providerOrderId,
          providerPaymentId: `pay_${Date.now().toString(36)}`,
          signature: checkoutData.callbackToken,
          success,
          failureReason: success ? undefined : "Investor cancelled escrow checkout.",
        }),
      });
      push(success ? "Payment verified & held in escrow!" : "Payment marked failed.", success ? "ok" : "err");
      setCheckoutData(null);
      router.refresh();
    } catch (e) {
      push(e instanceof Error ? e.message : "Verification failed.", "err");
    } finally {
      setBusy(false);
    }
  }

  async function raiseRefund() {
    const reason = window.prompt("Enter reason for refund / dispute (min 10 characters):");
    if (!reason || reason.trim().length < 10) return;
    setBusy(true);
    try {
      await api(`/api/investor/funding/${transactionId}/refund-dispute`, {
        method: "POST",
        body: JSON.stringify({ type: "REFUND", reason: reason.trim() }),
      });
      push("Refund request submitted for Admin Maker-Checker review.");
      router.refresh();
    } catch (e) {
      push(e instanceof Error ? e.message : "Could not submit refund request.", "err");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <div className="flex flex-wrap gap-2">
        {["FUNDING_APPROVED", "PAYMENT_FAILED"].includes(status) && (
          <button
            type="button"
            disabled={busy}
            onClick={initiate}
            className="inline-flex items-center gap-1 rounded-full bg-[#E91E63] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#d81b60]"
          >
            <CreditCard className="h-3.5 w-3.5" />
            Proceed to Investment
          </button>
        )}
        {["ESCROW_FUNDED", "SETTLEMENT_PENDING"].includes(status) && (
          <button
            type="button"
            disabled={busy}
            onClick={raiseRefund}
            className="inline-flex items-center gap-1 rounded-full border border-[#fecaca] bg-[#fef2f2] px-3 py-1.5 text-xs font-semibold text-[#DC2626]"
          >
            <AlertTriangle className="h-3.5 w-3.5" />
            Request Refund
          </button>
        )}
      </div>

      {checkoutData && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-2xl border border-[#E8EAF0] bg-white p-6 shadow-xl">
            <h3 className="text-lg font-bold text-[#172033]">Escrow Investment Checkout</h3>
            <p className="mt-1 text-xs text-[#64748B]">
              {checkoutData.liveMode
                ? "Proceed with regulated escrow provider."
                : "Sandbox Escrow Mode (LIVE_INVESTMENT_APPROVED=false). No real money is moved."}
            </p>
            <div className="mt-4 space-y-2 rounded-xl border border-[#E8EAF0] bg-[#F8FAFC] p-4 text-xs">
              <div className="flex justify-between">
                <span className="text-[#64748B]">Proposal</span>
                <strong className="text-[#172033]">{proposalTitle}</strong>
              </div>
              <div className="flex justify-between">
                <span className="text-[#64748B]">Transaction Ref</span>
                <strong>{transactionRef}</strong>
              </div>
              <div className="flex justify-between">
                <span className="text-[#64748B]">Provider Order</span>
                <strong>{checkoutData.providerOrderId}</strong>
              </div>
              <div className="flex justify-between">
                <span className="text-[#64748B]">Total Payable</span>
                <strong className="text-[#E91E63]">{amountFormatted}</strong>
              </div>
            </div>
            <p className="mt-3 text-[11px] text-[#64748B]">
              Risk Disclosure: Startup &amp; small-business investments carry capital risk. Returns are not guaranteed.
            </p>
            <div className="mt-5 flex gap-3">
              <button
                type="button"
                disabled={busy}
                onClick={() => completeCallback(false)}
                className="flex-1 rounded-full border border-[#E8EAF0] px-4 py-2 text-xs font-semibold text-[#DC2626]"
              >
                Simulate Failure
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => completeCallback(true)}
                className="flex-1 rounded-full bg-[#16A36A] px-4 py-2 text-xs font-semibold text-white"
              >
                Verify Escrow Payment
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

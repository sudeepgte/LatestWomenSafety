"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Bookmark, CheckCircle2, Eye, FileText, Handshake, Send, X } from "lucide-react";
import { api } from "@/lib/api-client";
import { formatPaise } from "@/lib/money";
import { useToasts } from "@/components/ui/toast";

export function InvestorProposalActions({
  proposalId,
  businessName,
  proposalTitle,
  fundingMinor,
  pitchDeckFileId,
  initialShortlisted,
  defaultApproach,
  hasActiveInterest,
}: {
  proposalId: string;
  businessName: string;
  proposalTitle: string;
  fundingMinor: number;
  pitchDeckFileId?: string | null;
  initialShortlisted: boolean;
  defaultApproach: string;
  hasActiveInterest: boolean;
}) {
  const router = useRouter();
  const push = useToasts((s) => s.push);

  const [shortlisted, setShortlisted] = useState(initialShortlisted);
  const [shortlisting, setShortlisting] = useState(false);
  const [showInterestModal, setShowInterestModal] = useState(false);
  const [showSuccessModal, setShowSuccessModal] = useState(false);
  const [showPitchDeckModal, setShowPitchDeckModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState("");

  async function toggleShortlist() {
    setShortlisting(true);
    try {
      const res = await api<{ shortlisted: boolean }>(`/api/investor/proposals/${proposalId}/shortlist`, {
        method: "POST",
      });
      setShortlisted(res.shortlisted);
      push(res.shortlisted ? "Proposal saved to shortlist." : "Removed from shortlist.");
      router.refresh();
    } catch (e) {
      push(e instanceof Error ? e.message : "Could not update shortlist.", "err");
    } finally {
      setShortlisting(false);
    }
  }

  async function confirmInterest() {
    if (submitting) return;
    setError(null);
    setSubmitting(true);
    try {
      await api(`/api/investor/proposals/${proposalId}/interest`, {
        method: "POST",
        body: JSON.stringify({
          investmentApproach: defaultApproach || "Other / To Be Discussed",
          message: message.trim() || "Interested in exploring this business proposal.",
          preferredDiscussionMethod: "In-Person (Admin Mediated)",
        }),
      });
      setShowInterestModal(false);
      setShowSuccessModal(true);
      router.refresh();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Could not submit interest.";
      setError(msg);
      push(msg, "err");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        {pitchDeckFileId ? (
          <button
            type="button"
            onClick={() => setShowPitchDeckModal(true)}
            className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-white px-4 text-xs font-semibold text-[#0F172A] hover:bg-[#F8FAFC] transition"
          >
            <Eye className="h-4 w-4 text-[#F43F5E]" /> Preview Pitch Deck
          </button>
        ) : null}

        <button
          type="button"
          disabled={shortlisting}
          onClick={toggleShortlist}
          className={`inline-flex h-10 items-center gap-1.5 rounded-xl border px-4 text-xs font-semibold transition ${
            shortlisted
              ? "border-[#FECDD3] bg-[#FFF1F2] text-[#E11D48]"
              : "border-[#E2E8F0] bg-white text-[#334155] hover:bg-[#F8FAFC]"
          }`}
        >
          <Bookmark className="h-3.5 w-3.5" />
          {shortlisted ? "Saved" : "Save Opportunity"}
        </button>

        {!hasActiveInterest ? (
          <button
            type="button"
            onClick={() => setShowInterestModal(true)}
            className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#F43F5E] px-6 text-xs font-semibold text-white shadow-xs hover:bg-[#E11D48] transition"
          >
            <Handshake className="h-4 w-4" /> I&apos;m Interested
          </button>
        ) : null}
      </div>

      {hasActiveInterest ? (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-xs text-emerald-800">
          You already have an active interest submitted for this proposal. Track its review status in{" "}
          <strong>My Interests</strong>.
        </div>
      ) : null}

      {/* Express Interest Confirmation Dialog */}
      {showInterestModal ? (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/50 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-md rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-xl space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-[#0F172A]">Express Interest in This Business</h3>
                <p className="mt-1 text-xs text-[#64748B]">
                  Your interest will be shared with the Fight D Fear administration team, who will coordinate the next steps.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowInterestModal(false)}
                className="grid h-8 w-8 place-items-center rounded-lg text-[#64748B] hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 text-xs">
              <div className="flex justify-between gap-2">
                <span className="text-[#64748B]">Business</span>
                <span className="font-semibold text-[#0F172A]">{businessName}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#64748B]">Proposal</span>
                <span className="font-semibold text-[#0F172A] text-right">{proposalTitle}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#64748B]">Requested Funding</span>
                <span className="font-bold text-[#F43F5E]">{formatPaise(fundingMinor)}</span>
              </div>
            </div>

            {error ? (
              <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                {error}
              </div>
            ) : null}

            <div>
              <label className="block text-xs font-semibold text-[#334155]">
                Message to Admin Team <span className="text-[#94A3B8]">(Optional)</span>
              </label>
              <textarea
                rows={3}
                maxLength={1000}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Share any specific questions or preferred introduction timeline..."
                className="mt-1.5 w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-xs text-[#0F172A] focus:border-[#F43F5E] focus:outline-none focus:ring-2 focus:ring-[#F43F5E]/15"
              />
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-1">
              <button
                type="button"
                disabled={submitting}
                onClick={() => setShowInterestModal(false)}
                className="rounded-xl border border-[#E2E8F0] bg-white px-4 py-2 text-xs font-semibold text-[#334155] hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={confirmInterest}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#F43F5E] px-4 py-2 text-xs font-semibold text-white hover:bg-[#E11D48] disabled:opacity-60"
              >
                <Send className="h-3.5 w-3.5" /> {submitting ? "Submitting..." : "Confirm Interest"}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {/* Interest Success Popup */}
      {showSuccessModal ? (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/50 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-md rounded-2xl border border-[#E2E8F0] bg-white p-6 text-center shadow-xl space-y-4">
            <div className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-emerald-50 text-emerald-600">
              <CheckCircle2 className="h-6 w-6" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-[#0F172A]">Interest Submitted Successfully!</h3>
              <p className="mt-1.5 text-xs leading-relaxed text-[#64748B]">
                Your interest has been shared with the Fight D Fear administration team. You will receive an update when your request has been reviewed.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setShowSuccessModal(false);
                router.push("/investor/interests");
              }}
              className="inline-flex h-10 w-full items-center justify-center rounded-xl bg-[#F43F5E] px-5 text-xs font-semibold text-white hover:bg-[#E11D48]"
            >
              View My Interests
            </button>
          </div>
        </div>
      ) : null}

      {/* Pitch Deck Preview Modal */}
      {showPitchDeckModal && pitchDeckFileId ? (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/60 p-4 backdrop-blur-xs"
        >
          <div className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-[#E2E8F0] px-5 py-3.5">
              <h3 className="flex items-center gap-2 text-sm font-bold text-[#0F172A]">
                <FileText className="h-4 w-4 text-[#F43F5E]" /> Business Pitch Deck — {businessName}
              </h3>
              <button
                type="button"
                onClick={() => setShowPitchDeckModal(false)}
                className="grid h-8 w-8 place-items-center rounded-lg text-[#64748B] hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="flex-1 overflow-auto bg-[#F8FAFC] p-4">
              <iframe
                src={`/api/files/${pitchDeckFileId}`}
                title="Business Pitch Deck"
                className="h-[70vh] w-full rounded-xl border border-[#E2E8F0] bg-white"
              />
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

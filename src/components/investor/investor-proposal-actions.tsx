"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Bookmark, Send } from "lucide-react";
import { api } from "@/lib/api-client";
import { INVESTMENT_APPROACHES } from "@/lib/investor-profile";
import { useToasts } from "@/components/ui/toast";

const DISCUSSION_METHODS = [
  "Video Call",
  "Phone Call",
  "In-Person (Admin Mediated)",
  "Platform Chat",
] as const;

export function InvestorProposalActions({
  proposalId,
  initialShortlisted,
  defaultApproach,
  hasActiveInterest,
}: {
  proposalId: string;
  initialShortlisted: boolean;
  defaultApproach: string;
  hasActiveInterest: boolean;
}) {
  const router = useRouter();
  const push = useToasts((s) => s.push);

  const [shortlisted, setShortlisted] = useState(initialShortlisted);
  const [shortlisting, setShortlisting] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [form, setForm] = useState({
    proposedAmountInr: "",
    investmentApproach: INVESTMENT_APPROACHES.includes(defaultApproach as (typeof INVESTMENT_APPROACHES)[number])
      ? defaultApproach
      : "Equity",
    message: "",
    preferredDiscussionMethod: "Video Call",
    additionalMessage: "",
  });

  async function toggleShortlist() {
    setShortlisting(true);
    try {
      const res = await api<{ shortlisted: boolean }>(`/api/investor/proposals/${proposalId}/shortlist`, {
        method: "POST",
      });
      setShortlisted(res.shortlisted);
      push(res.shortlisted ? "Proposal shortlisted." : "Removed from shortlist.");
      router.refresh();
    } catch (e) {
      push(e instanceof Error ? e.message : "Could not update shortlist.", "err");
    } finally {
      setShortlisting(false);
    }
  }

  async function submitInterest(e: React.FormEvent) {
    e.preventDefault();
    if (submitting) return;
    setError(null);
    setSubmitting(true);
    try {
      await api(`/api/investor/proposals/${proposalId}/interest`, {
        method: "POST",
        body: JSON.stringify({
          ...form,
          proposedAmountInr: Number(form.proposedAmountInr),
        }),
      });
      push("Interest submitted for Admin review!");
      router.push("/investor/interests");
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
      <button
        type="button"
        disabled={shortlisting}
        onClick={toggleShortlist}
        className={`inline-flex items-center gap-1.5 rounded-full border px-4 py-2 text-xs font-semibold transition ${
          shortlisted
            ? "border-[#E91E63] bg-[#FFF1F5] text-[#E91E63]"
            : "border-[#E8EAF0] bg-white text-[#172033] hover:bg-slate-50"
        }`}
      >
        <Bookmark className="h-3.5 w-3.5" />
        {shortlisted ? "Shortlisted ✓" : "Shortlist Proposal"}
      </button>

      {hasActiveInterest ? (
        <div className="rounded-2xl border border-[#bbf7d0] bg-[#f0fdf4] p-4 text-xs text-[#166534]">
          You already have an active interest submitted for this proposal. Track its Admin review and introduction
          status in <strong>My Interests</strong>.
        </div>
      ) : (
        <form onSubmit={submitInterest} className="space-y-3 rounded-2xl border border-[#E8EAF0] bg-white p-5">
          <h3 className="text-base font-bold text-[#172033]">Express Interest (Admin-Mediated)</h3>
          <p className="text-xs text-[#64748B]">
            Your interest is reviewed by Admin before coordinating an introduction with the entrepreneur.
          </p>
          {error && (
            <div className="rounded-xl border border-[#fecaca] bg-[#fef2f2] px-3 py-2 text-xs text-[#DC2626]">
              {error}
            </div>
          )}
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold">Proposed Investment Amount (₹) *</label>
              <input
                type="number"
                required
                min={1000}
                value={form.proposedAmountInr}
                onChange={(e) => setForm({ ...form, proposedAmountInr: e.target.value })}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Investment Approach *</label>
              <select
                value={form.investmentApproach}
                onChange={(e) => setForm({ ...form, investmentApproach: e.target.value })}
              >
                {INVESTMENT_APPROACHES.map((a) => (
                  <option key={a} value={a}>
                    {a}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">Preferred Discussion Method *</label>
            <select
              value={form.preferredDiscussionMethod}
              onChange={(e) => setForm({ ...form, preferredDiscussionMethod: e.target.value })}
            >
              {DISCUSSION_METHODS.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">Investor Message * (10–2,000 chars)</label>
            <textarea
              required
              rows={3}
              value={form.message}
              onChange={(e) => setForm({ ...form, message: e.target.value })}
              placeholder="Explain why you are interested and your expected timeline."
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">Additional Message (Optional)</label>
            <input
              value={form.additionalMessage}
              onChange={(e) => setForm({ ...form, additionalMessage: e.target.value })}
            />
          </div>
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#E91E63] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#d81b60] disabled:opacity-50"
          >
            <Send className="h-3.5 w-3.5" />
            {submitting ? "Submitting..." : "Submit Interest for Admin Review"}
          </button>
        </form>
      )}
    </div>
  );
}

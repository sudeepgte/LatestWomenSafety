/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { FileText, Search } from "lucide-react";
import { api } from "@/lib/api-client";
import { StatusBadge } from "@/components/common/status-badge";
import { formatPaise } from "@/lib/money";
import { formatWhen } from "@/lib/time";
import { useToasts } from "@/components/ui/toast";

export function AdminProposalReviewPanel({ proposals }: { proposals: any[] }) {
  const router = useRouter();
  const push = useToasts((s) => s.push);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");

  const filteredProposals = useMemo(() => {
    const q = query.trim().toLowerCase();
    return proposals.filter((p) => {
      if (statusFilter !== "ALL" && p.status !== statusFilter) return false;
      if (!q) return true;
      const hay = [
        p.title,
        p.businessName,
        p.entrepreneur?.businessName,
        p.entrepreneur?.user?.name,
        p.entrepreneur?.user?.email,
        p.stage,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return hay.includes(q);
    });
  }, [proposals, query, statusFilter]);

  async function decide(
    id: string,
    decision: "APPROVED" | "REJECTED" | "CHANGES_REQUESTED" | "PUBLISHED" | "UNPUBLISHED" | "CLOSED",
  ) {
    setBusyId(id);
    try {
      await api(`/api/admin/proposals/${id}/decision`, {
        method: "POST",
        body: JSON.stringify({ decision, note: notes[id] || undefined }),
      });
      push(`Proposal marked ${decision.toLowerCase()}.`);
      router.refresh();
    } catch (e) {
      push(e instanceof Error ? e.message : "Action failed.", "err");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2.5 shadow-xs">
        <div className="relative min-w-[200px] flex-1 max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search proposal title, business, founder..."
            className="has-left-icon !h-9 !min-h-0 !py-0 w-full rounded-lg border border-slate-200 bg-slate-50/70 pr-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#E11D48] focus:bg-white focus:outline-none"
          />
        </div>
        <select
          aria-label="Filter proposal status"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="!w-auto !h-9 !min-h-0 !py-0 rounded-lg border border-slate-200 bg-slate-50/70 pl-3 pr-8 text-xs font-semibold text-slate-700 focus:border-[#E11D48] focus:bg-white focus:outline-none"
        >
          <option value="ALL">All Statuses</option>
          <option value="SUBMITTED">Submitted</option>
          <option value="APPROVED">Approved</option>
          <option value="PUBLISHED">Published</option>
          <option value="CHANGES_REQUESTED">Changes Requested</option>
          <option value="UNPUBLISHED">Unpublished</option>
          <option value="REJECTED">Rejected</option>
          <option value="CLOSED">Closed</option>
        </select>
        {(query || statusFilter !== "ALL") && (
          <button
            type="button"
            onClick={() => {
              setQuery("");
              setStatusFilter("ALL");
            }}
            className="inline-flex h-9 items-center rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-600 hover:bg-slate-50"
          >
            Reset
          </button>
        )}
        <span className="ml-auto text-xs font-medium text-slate-500">
          Showing {filteredProposals.length} of {proposals.length}
        </span>
      </div>

      {filteredProposals.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          No matching proposals found.
        </div>
      ) : (
        filteredProposals.map((p) => (
          <article key={p.id} className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs space-y-3">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-base font-bold text-[#0F172A]">{p.title}</h3>
                  <StatusBadge status={p.status} />
                </div>
                <p className="mt-0.5 text-xs text-slate-500">
                  {p.businessName || p.entrepreneur.businessName} · Founder: {p.entrepreneur.user.name} ({p.entrepreneur.user.email}) · {p.stage}
                </p>
              </div>
              <div className="text-right text-xs">
                <p className="text-base font-bold text-[#E11D48]">{formatPaise(p.fundingMinor)}</p>
                <p className="text-slate-500">Funded: {formatPaise(p.fundedMinor)}</p>
              </div>
            </div>

            <div className="grid gap-3 rounded-xl border border-slate-100 bg-slate-50/70 p-3.5 text-xs text-slate-700 sm:grid-cols-2">
              <p><strong className="text-[#0F172A]">Summary:</strong> {p.summary}</p>
              <p><strong className="text-[#0F172A]">Problem &amp; Solution:</strong> {p.problem} / {p.solution}</p>
              <p><strong className="text-[#0F172A]">Use of Funds:</strong> {p.useOfFunds}</p>
              <p><strong className="text-[#0F172A]">Terms ({p.investmentApproach}):</strong> {p.revenueModel}</p>
            </div>

            {p.pitchDeckFileId && (
              <a
                href={`/api/files/${p.pitchDeckFileId}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#E11D48] hover:underline"
              >
                <FileText className="h-3.5 w-3.5" />
                Download Pitch Deck
              </a>
            )}

            <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
              <input
                value={notes[p.id] || ""}
                onChange={(e) => setNotes({ ...notes, [p.id]: e.target.value })}
                placeholder="Admin review note / reason"
                className="!w-full sm:!w-64 !h-9 !min-h-0 !py-0 rounded-lg border border-slate-200 bg-slate-50/70 px-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#E11D48] focus:bg-white focus:outline-none"
              />
              <button
                type="button"
                disabled={busyId === p.id}
                onClick={() => decide(p.id, "APPROVED")}
                className="inline-flex h-9 items-center rounded-lg bg-[#2563EB] px-3 text-xs font-semibold text-white hover:bg-[#1D4ED8] disabled:opacity-60"
              >
                Approve
              </button>
              <button
                type="button"
                disabled={busyId === p.id}
                onClick={() => decide(p.id, "PUBLISHED")}
                className="inline-flex h-9 items-center rounded-lg bg-emerald-600 px-3 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
              >
                Publish
              </button>
              <button
                type="button"
                disabled={busyId === p.id}
                onClick={() => decide(p.id, "UNPUBLISHED")}
                className="inline-flex h-9 items-center rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
              >
                Unpublish
              </button>
              <button
                type="button"
                disabled={busyId === p.id}
                onClick={() => decide(p.id, "CHANGES_REQUESTED")}
                className="inline-flex h-9 items-center rounded-lg bg-amber-500 px-3 text-xs font-semibold text-white hover:bg-amber-600 disabled:opacity-60"
              >
                Request Changes
              </button>
              <button
                type="button"
                disabled={busyId === p.id}
                onClick={() => decide(p.id, "REJECTED")}
                className="inline-flex h-9 items-center rounded-lg bg-rose-600 px-3 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-60"
              >
                Reject
              </button>
              <button
                type="button"
                disabled={busyId === p.id}
                onClick={() => decide(p.id, "CLOSED")}
                className="inline-flex h-9 items-center rounded-lg bg-slate-700 px-3 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
              >
                Close
              </button>
            </div>
          </article>
        ))
      )}
    </div>
  );
}

export function AdminInterestIntroductionPanel({ interests }: { interests: any[] }) {
  const router = useRouter();
  const push = useToasts((s) => s.push);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [noteMap, setNoteMap] = useState<Record<string, string>>({});
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");

  const filteredInterests = useMemo(() => {
    const q = query.trim().toLowerCase();
    return interests.filter((item) => {
      if (statusFilter !== "ALL" && item.status !== statusFilter) return false;
      if (!q) return true;
      const hay = [
        item.referenceCode,
        item.proposal?.title,
        item.investor?.name,
        item.investor?.email,
        item.proposal?.entrepreneur?.user?.name,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return hay.includes(q);
    });
  }, [interests, query, statusFilter]);

  async function updateWorkflow(id: string, status: string) {
    setBusyId(id);
    try {
      await api(`/api/admin/interests/${id}/workflow`, {
        method: "POST",
        body: JSON.stringify({ status, adminNote: noteMap[id] || undefined }),
      });
      push(`Interest updated to ${status.replaceAll("_", " ")}.`);
      router.refresh();
    } catch (e) {
      push(e instanceof Error ? e.message : "Failed.", "err");
    } finally {
      setBusyId(null);
    }
  }

  async function issueAgreement(item: any) {
    const terms = window.prompt(
      "Enter Agreement Terms Summary (min 20 chars):",
      `Investment of ₹${(item.proposedAmountMinor || item.proposal.fundingMinor) / 100} via ${item.investmentApproach || "Equity"}.`,
    );
    if (!terms || terms.trim().length < 20) return;
    setBusyId(item.id);
    try {
      await api(`/api/admin/interests/${item.id}/agreement`, {
        method: "POST",
        body: JSON.stringify({
          agreedAmountInr: Math.round((item.proposedAmountMinor || item.proposal.fundingMinor) / 100),
          investmentType: item.investmentApproach || "Equity",
          termsSummary: terms.trim(),
        }),
      });
      push("Investment agreement issued for signatures!");
      router.refresh();
    } catch (e) {
      push(e instanceof Error ? e.message : "Could not issue agreement.", "err");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2.5 shadow-xs">
        <div className="relative min-w-[200px] flex-1 max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search reference code, proposal, investor, founder..."
            className="has-left-icon !h-9 !min-h-0 !py-0 w-full rounded-lg border border-slate-200 bg-slate-50/70 pr-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#E11D48] focus:bg-white focus:outline-none"
          />
        </div>
        <select
          aria-label="Filter interest status"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="!w-auto !h-9 !min-h-0 !py-0 rounded-lg border border-slate-200 bg-slate-50/70 pl-3 pr-8 text-xs font-semibold text-slate-700 focus:border-[#E11D48] focus:bg-white focus:outline-none"
        >
          <option value="ALL">All Statuses</option>
          <option value="EXPRESSED">Expressed</option>
          <option value="INTRODUCTION_APPROVED">Introduction Approved</option>
          <option value="DISCUSSION_SCHEDULED">Discussion Scheduled</option>
          <option value="DUE_DILIGENCE">Due Diligence</option>
          <option value="AGREEMENT_ISSUED">Agreement Issued</option>
          <option value="REJECTED">Rejected</option>
        </select>
        {(query || statusFilter !== "ALL") && (
          <button
            type="button"
            onClick={() => {
              setQuery("");
              setStatusFilter("ALL");
            }}
            className="inline-flex h-9 items-center rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-600 hover:bg-slate-50"
          >
            Reset
          </button>
        )}
        <span className="ml-auto text-xs font-medium text-slate-500">
          Showing {filteredInterests.length} of {interests.length}
        </span>
      </div>

      {filteredInterests.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          No matching investor interests found.
        </div>
      ) : (
        filteredInterests.map((item) => (
          <article key={item.id} className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs space-y-3">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <span className="rounded-full bg-[#FFF1F2] border border-[#FECDD3] px-2.5 py-0.5 text-[11px] font-bold text-[#E11D48]">
                    {item.referenceCode || "INT"}
                  </span>
                  <StatusBadge status={item.status} />
                </div>
                <h3 className="mt-1.5 text-base font-bold text-[#0F172A]">{item.proposal.title}</h3>
                <p className="text-xs text-slate-500">
                  Investor: <strong className="text-slate-700">{item.investor.name}</strong> ({item.investor.email}) → Founder:{" "}
                  <strong className="text-slate-700">{item.proposal.entrepreneur.user.name}</strong>
                </p>
              </div>
              <div className="text-right text-xs">
                <p className="text-base font-bold text-[#0F172A]">
                  {item.proposedAmountMinor ? formatPaise(item.proposedAmountMinor) : "—"}
                </p>
                <p className="text-slate-500">
                  Consent: Investor {item.consentInvestor ? "✓" : "✗"} · Founder {item.consentEntrepreneur ? "✓" : "✗"}
                </p>
              </div>
            </div>

            <p className="rounded-xl border border-slate-100 bg-slate-50/70 p-3 text-xs text-slate-700">{item.message}</p>

            <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
              <input
                value={noteMap[item.id] || ""}
                onChange={(e) => setNoteMap({ ...noteMap, [item.id]: e.target.value })}
                placeholder="Coordination note"
                className="!w-full sm:!w-64 !h-9 !min-h-0 !py-0 rounded-lg border border-slate-200 bg-slate-50/70 px-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#E11D48] focus:bg-white focus:outline-none"
              />
              <button
                type="button"
                disabled={busyId === item.id}
                onClick={() => updateWorkflow(item.id, "INTRODUCTION_APPROVED")}
                className="inline-flex h-9 items-center rounded-lg bg-emerald-600 px-3 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
              >
                Approve Introduction
              </button>
              <button
                type="button"
                disabled={busyId === item.id}
                onClick={() => updateWorkflow(item.id, "DISCUSSION_SCHEDULED")}
                className="inline-flex h-9 items-center rounded-lg bg-[#2563EB] px-3 text-xs font-semibold text-white hover:bg-[#1D4ED8] disabled:opacity-60"
              >
                Schedule Discussion
              </button>
              <button
                type="button"
                disabled={busyId === item.id}
                onClick={() => updateWorkflow(item.id, "DUE_DILIGENCE")}
                className="inline-flex h-9 items-center rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
              >
                Due Diligence
              </button>
              <button
                type="button"
                disabled={busyId === item.id}
                onClick={() => issueAgreement(item)}
                className="inline-flex h-9 items-center rounded-lg bg-[#E11D48] px-3 text-xs font-semibold text-white hover:bg-[#BE123C] disabled:opacity-60"
              >
                Issue Agreement
              </button>
              <button
                type="button"
                disabled={busyId === item.id}
                onClick={() => updateWorkflow(item.id, "REJECTED")}
                className="inline-flex h-9 items-center rounded-lg bg-rose-600 px-3 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-60"
              >
                Reject
              </button>
            </div>
          </article>
        ))
      )}
    </div>
  );
}

export function AdminFundingCoordinationPanel({
  agreements,
  transactions,
}: {
  agreements: any[];
  transactions: any[];
}) {
  const router = useRouter();
  const push = useToasts((s) => s.push);
  const [busyId, setBusyId] = useState<string | null>(null);

  async function authorizeFunding(agreementId: string) {
    setBusyId(agreementId);
    try {
      await api(`/api/admin/agreements/${agreementId}/authorize-funding`, {
        method: "POST",
        body: JSON.stringify({ feeInr: 0 }),
      });
      push("Funding authorized! Investor can now initiate escrow payment.");
      router.refresh();
    } catch (e) {
      push(e instanceof Error ? e.message : "Could not authorize funding.", "err");
    } finally {
      setBusyId(null);
    }
  }

  async function releaseSettlement(transactionId: string) {
    const ref = window.prompt("Enter bank / escrow settlement reference (min 4 chars):");
    if (!ref || ref.trim().length < 4) return;
    setBusyId(transactionId);
    try {
      await api(`/api/admin/funding/${transactionId}/settle`, {
        method: "POST",
        body: JSON.stringify({ settlementRef: ref.trim() }),
      });
      push("Settlement confirmed and recorded!");
      router.refresh();
    } catch (e) {
      push(e instanceof Error ? e.message : "Settlement failed.", "err");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-[#E8EAF0] bg-white p-5 shadow-[var(--shadow-card)]">
        <h2 className="text-base font-bold text-[#172033]">Signed Agreements Ready for Funding Authorization</h2>
        <div className="mt-3 space-y-3">
          {agreements.filter((a) => a.status === "SIGNED").length === 0 ? (
            <p className="text-xs text-[#64748B]">No signed agreements awaiting funding authorization.</p>
          ) : (
            agreements
              .filter((a) => a.status === "SIGNED")
              .map((a) => (
                <div key={a.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E8EAF0] p-3 text-xs">
                  <div>
                    <strong>{a.referenceCode}</strong> · {a.proposal.title} · {a.investor.name} → {a.entrepreneur.name} ·{" "}
                    <strong>{formatPaise(a.agreedAmountMinor)}</strong>
                  </div>
                  <button
                    type="button"
                    disabled={busyId === a.id}
                    onClick={() => authorizeFunding(a.id)}
                    className="rounded-full bg-[#E91E63] px-4 py-1.5 font-semibold text-white"
                  >
                    Authorize Funding
                  </button>
                </div>
              ))
          )}
        </div>
      </section>

      <section className="rounded-2xl border border-[#E8EAF0] bg-white p-5 shadow-[var(--shadow-card)]">
        <h2 className="text-base font-bold text-[#172033]">Funding Transactions &amp; Settlements</h2>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#E8EAF0] text-[#64748B]">
                <th className="py-2 pr-4">Txn Ref</th>
                <th className="py-2 pr-4">Investor</th>
                <th className="py-2 pr-4">Entrepreneur</th>
                <th className="py-2 pr-4">Proposal</th>
                <th className="py-2 pr-4">Amount</th>
                <th className="py-2 pr-4">Escrow</th>
                <th className="py-2 pr-4">Status</th>
                <th className="py-2 pr-4">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E8EAF0]">
              {transactions.map((t) => (
                <tr key={t.id}>
                  <td className="py-2.5 pr-4 font-semibold">{t.transactionRef}</td>
                  <td className="py-2.5 pr-4">{t.investor.name}</td>
                  <td className="py-2.5 pr-4">{t.entrepreneur.name}</td>
                  <td className="py-2.5 pr-4">{t.proposal.title}</td>
                  <td className="py-2.5 pr-4 font-semibold">{formatPaise(t.amountMinor)}</td>
                  <td className="py-2.5 pr-4">{t.escrowStatus || "—"}</td>
                  <td className="py-2.5 pr-4"><StatusBadge status={t.status} /></td>
                  <td className="py-2.5 pr-4">
                    {["ESCROW_FUNDED", "SETTLEMENT_PENDING", "PARTIALLY_RELEASED"].includes(t.status) ? (
                      <button
                        type="button"
                        disabled={busyId === t.id}
                        onClick={() => releaseSettlement(t.id)}
                        className="rounded-full bg-[#16A36A] px-3 py-1 font-semibold text-white"
                      >
                        Confirm Settlement
                      </button>
                    ) : (
                      <span className="text-[#64748B]">{t.settlementRef || "—"}</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

export function AdminRefundDisputePanel({ items }: { items: any[] }) {
  const router = useRouter();
  const push = useToasts((s) => s.push);
  const [busyId, setBusyId] = useState<string | null>(null);

  async function act(id: string, action: "MAKER_APPROVE" | "CHECKER_CONFIRM" | "REJECT") {
    const note = window.prompt("Enter admin note (min 5 chars):");
    if (!note || note.trim().length < 5) return;
    let providerRefundRef: string | undefined;
    if (action === "CHECKER_CONFIRM") {
      providerRefundRef = window.prompt("Enter provider refund reference (required for refunds):") || undefined;
    }
    setBusyId(id);
    try {
      await api(`/api/admin/refunds-disputes/${id}/action`, {
        method: "POST",
        body: JSON.stringify({ action, note: note.trim(), providerRefundRef }),
      });
      push("Action recorded.");
      router.refresh();
    } catch (e) {
      push(e instanceof Error ? e.message : "Action failed.", "err");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-4">
      {items.length === 0 ? (
        <div className="rounded-2xl border border-[#E8EAF0] bg-white p-6 text-sm text-[#64748B]">
          No refunds or disputes raised.
        </div>
      ) : (
        items.map((r) => (
          <article key={r.id} className="rounded-2xl border border-[#E8EAF0] bg-white p-5 shadow-[var(--shadow-card)] space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="rounded-full bg-[#FFF1F5] px-2.5 py-0.5 text-[11px] font-bold text-[#E91E63]">
                  {r.referenceCode} ({r.type})
                </span>
                <StatusBadge status={r.status} />
              </div>
              <strong className="text-sm">{formatPaise(r.amountMinor)}</strong>
            </div>
            <p className="text-xs text-[#172033]">
              Txn: <strong>{r.transaction.transactionRef}</strong> · {r.transaction.proposal.title} · Requested by:{" "}
              {r.requestedBy.name}
            </p>
            <p className="text-xs text-[#64748B]">{r.reason}</p>
            {r.status !== "RESOLVED" && r.status !== "REJECTED" && (
              <div className="flex flex-wrap gap-2 pt-2">
                {r.status === "OPEN" && (
                  <button
                    type="button"
                    disabled={busyId === r.id}
                    onClick={() => act(r.id, "MAKER_APPROVE")}
                    className="rounded-full bg-[#2563EB] px-3 py-1.5 text-xs font-semibold text-white"
                  >
                    Maker Approve
                  </button>
                )}
                {r.status === "MAKER_APPROVED" && (
                  <button
                    type="button"
                    disabled={busyId === r.id}
                    onClick={() => act(r.id, "CHECKER_CONFIRM")}
                    className="rounded-full bg-[#16A36A] px-3 py-1.5 text-xs font-semibold text-white"
                  >
                    Checker Confirm &amp; Complete
                  </button>
                )}
                <button
                  type="button"
                  disabled={busyId === r.id}
                  onClick={() => act(r.id, "REJECT")}
                  className="rounded-full bg-[#DC2626] px-3 py-1.5 text-xs font-semibold text-white"
                >
                  Reject
                </button>
              </div>
            )}
          </article>
        ))
      )}
    </div>
  );
}

export function AdminFundingReportsPanel({ summary, auditLogs }: { summary: Record<string, number>; auditLogs: any[] }) {
  const entries = [
    ["Total Entrepreneurs", summary.totalEntrepreneurs],
    ["Total Investors", summary.totalInvestors],
    ["Pending Entrepreneur Verification", summary.pendingEntrepreneurVerifications],
    ["Pending Investor Verification", summary.pendingInvestorVerifications],
    ["Pending Proposals", summary.pendingProposals],
    ["Published Proposals", summary.publishedProposals],
    ["Investor Interests", summary.investorInterests],
    ["Agreements Pending", summary.agreementsPending],
    ["Payments Initiated", summary.paymentsInitiated],
    ["Payments Pending", summary.paymentsPending],
    ["Settlements Pending", summary.settlementsPending],
    ["Completed Funding", summary.completedFunding],
    ["Refunds & Disputes", summary.refundsAndDisputes],
  ];

  return (
    <div className="space-y-6">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {entries.map(([label, val]) => (
          <div key={String(label)} className="rounded-2xl border border-[#E8EAF0] bg-white p-4 shadow-[var(--shadow-card)]">
            <p className="text-xs text-[#64748B]">{label}</p>
            <p className="mt-1 text-2xl font-bold text-[#172033]">{val}</p>
          </div>
        ))}
      </div>

      <section className="rounded-2xl border border-[#E8EAF0] bg-white p-5 shadow-[var(--shadow-card)]">
        <h2 className="text-base font-bold text-[#172033]">Funding Platform Audit Trail</h2>
        <div className="mt-3 space-y-2 text-xs">
          {auditLogs.map((log) => (
            <div key={log.id} className="flex flex-wrap justify-between gap-2 border-b border-[#E8EAF0] pb-2">
              <span>
                <strong className="text-[#E91E63]">{log.action}</strong> · {log.actor?.name} ({log.actor?.role})
                {log.note ? ` — ${log.note}` : ""}
              </span>
              <span className="text-[#64748B]">{formatWhen(log.createdAt)}</span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Eye, FileText } from "lucide-react";
import { api } from "@/lib/api-client";
import { StatusBadge } from "@/components/common/status-badge";
import { formatWhen } from "@/lib/time";
import { useToasts } from "@/components/ui/toast";

type InvestorListItem = {
  userId: string;
  name: string;
  email: string;
  phone: string | null;
  registeredAt: string | Date;
  verificationStatus: string;
  submittedAt: string | Date | null;
  verificationRef: string;
  investorType: string;
  organizationName: string;
  completionPercentage: number;
};

export function AdminInvestorListClient({ initial }: { initial: InvestorListItem[] }) {
  const [filter, setFilter] = useState("ALL");
  const filtered = initial.filter((i) => filter === "ALL" || i.verificationStatus === filter);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        {["ALL", "PENDING_REVIEW", "APPROVED", "CHANGES_REQUESTED", "REJECTED", "INCOMPLETE"].map((st) => (
          <button
            key={st}
            type="button"
            onClick={() => setFilter(st)}
            className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold ${
              filter === st
                ? "border-[#E91E63] bg-[#E91E63] text-white"
                : "border-[#E8EAF0] bg-white text-[#64748B]"
            }`}
          >
            {st.replaceAll("_", " ")}
          </button>
        ))}
      </div>

      <div className="overflow-x-auto rounded-2xl border border-[#E8EAF0] bg-white p-4 shadow-[var(--shadow-card)]">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-[#E8EAF0] text-[#64748B]">
              <th className="py-2.5 pr-4">Applicant</th>
              <th className="py-2.5 pr-4">Investor Type</th>
              <th className="py-2.5 pr-4">Email / Mobile</th>
              <th className="py-2.5 pr-4">Registered</th>
              <th className="py-2.5 pr-4">Completion</th>
              <th className="py-2.5 pr-4">Submitted</th>
              <th className="py-2.5 pr-4">Status</th>
              <th className="py-2.5 pr-4">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E8EAF0]">
            {filtered.map((item) => (
              <tr key={item.userId}>
                <td className="py-3 pr-4">
                  <div className="font-semibold text-[#172033]">{item.name}</div>
                  <div className="text-[11px] text-[#64748B]">{item.organizationName || "Individual"}</div>
                </td>
                <td className="py-3 pr-4">{item.investorType}</td>
                <td className="py-3 pr-4">
                  <div>{item.email}</div>
                  <div className="text-[11px] text-[#64748B]">{item.phone || "—"}</div>
                </td>
                <td className="py-3 pr-4 text-[#64748B]">{formatWhen(item.registeredAt)}</td>
                <td className="py-3 pr-4 font-semibold text-[#E91E63]">{item.completionPercentage}%</td>
                <td className="py-3 pr-4 text-[#64748B]">{item.submittedAt ? formatWhen(item.submittedAt) : "—"}</td>
                <td className="py-3 pr-4"><StatusBadge status={item.verificationStatus} /></td>
                <td className="py-3 pr-4">
                  <Link
                    href={`/admin/investor-application/${item.userId}`}
                    className="rounded-full border border-[#fecdd3] bg-[#FFF1F5] px-3 py-1 font-semibold text-[#E91E63]"
                  >
                    View Details
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function AdminInvestorDetailClient({ detail }: { detail: any }) {
  const router = useRouter();
  const push = useToasts((s) => s.push);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [revealedTax, setRevealedTax] = useState<string | null>(null);

  const { user, profile, verification } = detail;

  async function handleReview(decision: "APPROVED" | "REJECTED" | "CHANGES_REQUESTED") {
    setBusy(true);
    try {
      await api(`/api/admin/investors/${user.id}/review`, {
        method: "POST",
        body: JSON.stringify({ decision, note }),
      });
      push(`Investor profile ${decision.toLowerCase().replaceAll("_", " ")}.`);
      router.refresh();
    } catch (e) {
      push(e instanceof Error ? e.message : "Action failed.", "err");
    } finally {
      setBusy(false);
    }
  }

  async function revealSensitive() {
    try {
      const res = await api<{ taxIdNumber: string }>(`/api/admin/investors/${user.id}/reveal-sensitive`, {
        method: "POST",
      });
      setRevealedTax(res.taxIdNumber);
      push("Sensitive ID revealed (audited).");
    } catch (e) {
      push(e instanceof Error ? e.message : "Failed.", "err");
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E8EAF0] bg-white p-5">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-lg font-bold text-[#172033]">{user.name}</h2>
            <StatusBadge status={verification?.status || "INCOMPLETE"} />
          </div>
          <p className="text-xs text-[#64748B]">
            {user.email} · {user.phone || "No phone"} · Ref: {profile.verificationRef || "Not submitted"}
          </p>
        </div>
        <Link href="/admin/investors" className="text-xs font-semibold text-[#E91E63] hover:underline">
          ← Back to Investor List
        </Link>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-2xl border border-[#E8EAF0] bg-white p-4 text-xs space-y-1.5">
          <h3 className="text-sm font-bold text-[#172033]">1. Personal Information</h3>
          <p><strong>Full Name:</strong> {profile.personal.fullName}</p>
          <p><strong>DOB:</strong> {profile.personal.dob || "—"}</p>
          <p><strong>Gender:</strong> {profile.personal.gender || "—"}</p>
          <p><strong>Designation:</strong> {profile.personal.designation || "—"}</p>
        </div>

        <div className="rounded-2xl border border-[#E8EAF0] bg-white p-4 text-xs space-y-1.5">
          <h3 className="text-sm font-bold text-[#172033]">2. Investor / Organization</h3>
          <p><strong>Type:</strong> {profile.organization.investorType || "—"}</p>
          <p><strong>Organization:</strong> {profile.organization.organizationName || "—"}</p>
          <p><strong>Reg. Number:</strong> {profile.organization.registrationNumber || "—"}</p>
          <p><strong>Website:</strong> {profile.organization.website || "—"}</p>
          <p><strong>Introduction:</strong> {profile.organization.introduction || "—"}</p>
        </div>

        <div className="rounded-2xl border border-[#E8EAF0] bg-white p-4 text-xs space-y-1.5">
          <h3 className="text-sm font-bold text-[#172033]">3 &amp; 4. Contact &amp; Location</h3>
          <p><strong>Official Email:</strong> {profile.contact.officialEmail}</p>
          <p><strong>Mobile:</strong> {profile.contact.primaryMobile} · WhatsApp: {profile.contact.whatsappNumber || "—"}</p>
          <p><strong>Preferred Method:</strong> {profile.contact.preferredCommunication}</p>
          <p><strong>Address:</strong> {profile.location.streetAddress}, {profile.location.city}, {profile.location.state}, {profile.location.country} — {profile.location.pincode}</p>
        </div>

        <div className="rounded-2xl border border-[#E8EAF0] bg-white p-4 text-xs space-y-1.5">
          <h3 className="text-sm font-bold text-[#172033]">5 &amp; 6. Preferences &amp; Documents</h3>
          <p><strong>Ticket:</strong> ₹{profile.preferences.minInvestmentInr || 0} – ₹{profile.preferences.maxInvestmentInr || 0}</p>
          <p><strong>Approach:</strong> {profile.preferences.investmentApproach} · Experience: {profile.preferences.investmentExperienceYears ?? 0} yrs</p>
          <p><strong>Categories:</strong> {profile.preferences.preferredCategories.join(", ") || "—"}</p>
          <p><strong>Stages:</strong> {profile.preferences.preferredStages.join(", ") || "—"}</p>
          <div className="flex items-center gap-2 pt-1">
            <span><strong>Tax ID / PAN:</strong> {revealedTax || profile.documents.taxIdMasked || "—"}</span>
            <button
              type="button"
              onClick={revealSensitive}
              className="inline-flex items-center gap-1 rounded-full bg-[#FFF1F5] px-2.5 py-0.5 text-[11px] font-semibold text-[#E91E63]"
            >
              <Eye className="h-3 w-3" /> Reveal
            </button>
          </div>
          <div className="flex flex-wrap gap-2 pt-1">
            {profile.documents.identityProofFileId && (
              <a
                href={`/api/files/${profile.documents.identityProofFileId}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-[#2563EB] underline"
              >
                <FileText className="h-3.5 w-3.5" /> Identity Proof
              </a>
            )}
            {profile.documents.companyRegistrationFileId && (
              <a
                href={`/api/files/${profile.documents.companyRegistrationFileId}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-[#2563EB] underline"
              >
                <FileText className="h-3.5 w-3.5" /> Company Registration
              </a>
            )}
          </div>
        </div>
      </div>

      {/* Review Actions */}
      <div className="rounded-2xl border border-[#E8EAF0] bg-white p-5 space-y-3">
        <h3 className="text-sm font-bold text-[#172033]">Admin Verification Decision</h3>
        <textarea
          rows={2}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Enter reason or correction instructions (required for Reject / Request Corrections)"
          className="text-xs"
        />
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={() => handleReview("APPROVED")}
            className="rounded-full bg-[#16A36A] px-4 py-2 text-xs font-semibold text-white"
          >
            Approve Profile
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => handleReview("CHANGES_REQUESTED")}
            className="rounded-full bg-[#F59E0B] px-4 py-2 text-xs font-semibold text-white"
          >
            Request Corrections
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => handleReview("REJECTED")}
            className="rounded-full bg-[#DC2626] px-4 py-2 text-xs font-semibold text-white"
          >
            Reject Profile
          </button>
        </div>
      </div>

      {/* Verification History */}
      {verification?.history?.length > 0 && (
        <div className="rounded-2xl border border-[#E8EAF0] bg-white p-5">
          <h3 className="text-sm font-bold text-[#172033]">Submission &amp; Review History</h3>
          <div className="mt-2 space-y-2 text-xs">
            {verification.history.map((h: any) => (
              <div key={h.id} className="flex justify-between border-b border-[#E8EAF0] pb-2">
                <span>
                  <strong>{h.toStatus}</strong> — {h.note || "Updated"}
                </span>
                <span className="text-[#64748B]">{formatWhen(h.createdAt)}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

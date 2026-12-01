"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  CheckCircle2,
  Eye,
  FileText,
  Lock,
  MapPin,
  Search,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import { StatusBadge } from "@/components/common/status-badge";
import { useToasts } from "@/components/ui/toast";
import { api } from "@/lib/api-client";
import type { EntrepreneurClientProfile, EntrepreneurProfileAssessment } from "@/lib/entrepreneur-profile";
import { formatWhen } from "@/lib/time";

export type AdminEntrepreneurRow = {
  requestId: string;
  userId: string;
  name: string;
  businessName: string;
  email: string;
  phone: string;
  category: string;
  completionPercentage: number;
  submittedAt: string | Date | null;
  updatedAt: string | Date;
  status: string;
  reviewNote: string | null;
};

export function AdminEntrepreneurListClient({
  initialRows,
}: {
  initialRows: AdminEntrepreneurRow[];
}) {
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [query, setQuery] = useState("");

  const filtered = initialRows.filter((row) => {
    if (statusFilter !== "ALL" && row.status !== statusFilter) return false;
    if (query.trim()) {
      const q = query.trim().toLowerCase();
      return (
        row.name.toLowerCase().includes(q) ||
        row.businessName.toLowerCase().includes(q) ||
        row.email.toLowerCase().includes(q) ||
        row.phone.toLowerCase().includes(q) ||
        row.category.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const tabs = [
    { key: "ALL", label: "All" },
    { key: "PENDING_REVIEW", label: "Pending" },
    { key: "APPROVED", label: "Approved" },
    { key: "REJECTED", label: "Rejected" },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 rounded-2xl border border-[#E8EAF0] bg-white p-4 shadow-[var(--shadow-card)] sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-2">
          {tabs.map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setStatusFilter(tab.key)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                statusFilter === tab.key
                  ? "bg-[#E91E63] text-white"
                  : "border border-[#E8EAF0] bg-white text-[#64748B] hover:bg-[#F8FAFC]"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search name, business, email, phone..."
            className="h-9 w-full rounded-xl border border-[#E8EAF0] bg-[#F8FAFC] pl-9 pr-3 text-xs text-[#172033] focus:border-[#E91E63] focus:bg-white focus:outline-none"
          />
        </div>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-[#E8EAF0] bg-white shadow-[var(--shadow-card)]">
        <table className="data-table min-w-[920px]">
          <thead>
            <tr>
              <th>Entrepreneur Name</th>
              <th>Business / Venture</th>
              <th>Contact</th>
              <th>Category</th>
              <th>Completion</th>
              <th>Submitted</th>
              <th>Status</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={8} className="py-8 text-center text-xs text-[#64748B]">
                  No entrepreneur applications found.
                </td>
              </tr>
            ) : (
              filtered.map((row) => (
                <tr key={row.userId}>
                  <td className="font-semibold text-[#172033]">{row.name}</td>
                  <td>{row.businessName}</td>
                  <td>
                    <p className="text-xs text-[#172033]">{row.email}</p>
                    <p className="text-[11px] text-[#64748B]">{row.phone}</p>
                  </td>
                  <td>{row.category}</td>
                  <td>
                    <span className="font-semibold text-[#E91E63]">{row.completionPercentage}%</span>
                  </td>
                  <td className="text-xs text-[#64748B]">
                    {row.submittedAt ? formatWhen(row.submittedAt) : "Not submitted"}
                  </td>
                  <td>
                    <StatusBadge status={row.status} />
                  </td>
                  <td>
                    <Link
                      href={`/admin/entrepreneur-application/${row.userId}`}
                      className="inline-flex items-center gap-1 rounded-full bg-[#FFF1F5] px-3 py-1.5 text-xs font-semibold text-[#E91E63] border border-[#fecdd3] hover:bg-[#ffe4e6]"
                    >
                      <Eye className="h-3.5 w-3.5" /> View Details
                    </Link>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function AdminEntrepreneurDetailClient({
  userId,
  profile,
  assessment,
  verification,
}: {
  userId: string;
  profile: EntrepreneurClientProfile;
  assessment: EntrepreneurProfileAssessment;
  verification: {
    status: string;
    reviewNote: string | null;
    submittedAt: string | Date | null;
    reviewedAt: string | Date | null;
    history: Array<{
      id: string;
      fromStatus: string | null;
      toStatus: string;
      note: string | null;
      createdAt: string | Date;
    }>;
  } | null;
}) {
  const router = useRouter();
  const push = useToasts((s) => s.push);

  const [pending, setPending] = useState(false);
  const [showRejectModal, setShowRejectModal] = useState(false);
  const [rejectReason, setRejectReason] = useState("");
  const [sensitive, setSensitive] = useState<{ aadhaarNumber: string; accountNumber: string } | null>(null);
  const [revealing, setRevealing] = useState(false);

  const status = verification?.status || "INCOMPLETE";

  async function handleRevealSensitive() {
    if (revealing) return;
    setRevealing(true);
    try {
      const data = await api<{ aadhaarNumber: string; accountNumber: string }>(
        `/api/admin/entrepreneurs/${userId}/reveal-sensitive`,
        { method: "POST" },
      );
      setSensitive(data);
      push("Sensitive identifiers decrypted (access audited).", "ok");
    } catch (err) {
      push(err instanceof Error ? err.message : "Failed to decrypt sensitive details.", "err");
    } finally {
      setRevealing(false);
    }
  }

  async function handleDecision(decision: "APPROVED" | "REJECTED", note?: string) {
    if (pending) return;
    setPending(true);
    try {
      await api(`/api/admin/entrepreneurs/${userId}/review`, {
        method: "POST",
        body: JSON.stringify({ decision, note }),
      });
      push(
        decision === "APPROVED"
          ? "Entrepreneur profile approved successfully."
          : "Entrepreneur profile rejected with feedback.",
        "ok",
      );
      setShowRejectModal(false);
      router.refresh();
    } catch (err) {
      push(err instanceof Error ? err.message : "Action failed.", "err");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="space-y-5">
      {/* Header & Actions */}
      <div className="rounded-2xl border border-[#E8EAF0] bg-white p-5 shadow-[var(--shadow-card)] sm:p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-start gap-4">
            {profile.personal.portraitFileId ? (
              <img
                src={`/api/files/${profile.personal.portraitFileId}`}
                alt={profile.personal.fullName}
                className="h-16 w-16 rounded-2xl border border-[#E8EAF0] object-cover"
              />
            ) : null}
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-xl font-bold text-[#172033]">
                  {profile.business.businessName || profile.personal.fullName}
                </h2>
                <StatusBadge status={status} />
                <span className="rounded-full bg-[#FFF1F5] border border-[#fecdd3] px-2.5 py-0.5 text-xs font-semibold text-[#E91E63]">
                  {assessment.percentage}% Complete
                </span>
              </div>
              <p className="mt-1 text-xs text-[#64748B]">
                Founder: <strong>{profile.personal.fullName}</strong> · {profile.business.category || "—"}
                {verification?.submittedAt ? ` · Submitted ${formatWhen(verification.submittedAt)}` : ""}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <a
              href="#documents-section"
              className="inline-flex items-center gap-1.5 rounded-full border border-[#E8EAF0] bg-white px-3.5 py-2 text-xs font-semibold text-[#172033] hover:bg-[#F8FAFC]"
            >
              <FileText className="h-3.5 w-3.5 text-[#64748B]" /> View Documents
            </a>
            <button
              type="button"
              onClick={handleRevealSensitive}
              disabled={revealing}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#E8EAF0] bg-white px-3.5 py-2 text-xs font-semibold text-[#172033] hover:bg-[#F8FAFC]"
            >
              <Lock className="h-3.5 w-3.5 text-[#E91E63]" />
              {revealing ? "Revealing..." : sensitive ? "Sensitive Revealed" : "Reveal Masked IDs (Audited)"}
            </button>
            <button
              type="button"
              disabled={pending || status === "APPROVED"}
              onClick={() => handleDecision("APPROVED")}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#16A36A] px-4 py-2 text-xs font-semibold text-white hover:opacity-90 disabled:opacity-45"
            >
              <CheckCircle2 className="h-3.5 w-3.5" /> Approve Profile
            </button>
            <button
              type="button"
              disabled={pending || status === "REJECTED"}
              onClick={() => setShowRejectModal(true)}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#DC2626] px-4 py-2 text-xs font-semibold text-white hover:opacity-90 disabled:opacity-45"
            >
              <XCircle className="h-3.5 w-3.5" /> Reject Profile
            </button>
          </div>
        </div>
      </div>

      {/* 6 Submitted Sections */}
      <div className="grid gap-5 md:grid-cols-2">
        <AdminSectionCard
          title="1. Personal Information"
          rows={[
            ["Full Name", profile.personal.fullName || "—"],
            ["Date of Birth", profile.personal.dob || "—"],
            ["Designation", profile.personal.designation || "—"],
            ["Gender", profile.personal.gender],
          ]}
        />
        <AdminSectionCard
          title="2. Business Information"
          rows={[
            ["Business / Venture Name", profile.business.businessName || "—"],
            ["Business Category", profile.business.category || "—"],
            ["Experience", profile.business.experienceYears !== null ? `${profile.business.experienceYears} years` : "—"],
            ["Description & Pitch Vision", profile.business.description || "—"],
          ]}
        />
        <AdminSectionCard
          title="3. Contact Information"
          rows={[
            ["Official / Account Email", profile.contact.email || "—"],
            ["Primary Mobile", profile.contact.phone || "—"],
            ["WhatsApp Number", profile.contact.whatsapp || "—"],
          ]}
        />
        <div className="rounded-2xl border border-[#E8EAF0] bg-white p-5 shadow-[var(--shadow-card)] space-y-3">
          <h3 className="border-b border-slate-100 pb-2 text-sm font-bold text-[#172033]">4. Business Location</h3>
          <dl className="space-y-2 text-xs">
            <Row label="Country" value={profile.location.country || "—"} />
            <Row label="State / UT" value={profile.location.state || "—"} />
            <Row
              label="City / District"
              value={(profile.location.city === "Other" ? profile.location.customCity : profile.location.city) || "—"}
            />
            <Row label="Postal Pincode" value={profile.location.pincode || "—"} />
            <Row label="Street Address" value={profile.location.streetAddress || "—"} />
            <Row
              label="Coordinates"
              value={
                profile.location.latitude !== null && profile.location.longitude !== null
                  ? `${profile.location.latitude}, ${profile.location.longitude}`
                  : "—"
              }
            />
          </dl>
          {profile.location.googleMapsUrl ? (
            <a
              href={profile.location.googleMapsUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#E91E63] hover:underline"
            >
              <MapPin className="h-3.5 w-3.5" /> Open in Google Maps
            </a>
          ) : null}
        </div>

        <AdminSectionCard
          title="5. Financial & Disbursement Information"
          rows={[
            ["Investment / Capital Required", profile.financial.capitalRequiredInr ? `₹${profile.financial.capitalRequiredInr}` : "—"],
            [
              "Expected Monthly Revenue",
              profile.financial.expectedMonthlyRevenueInr ? `₹${profile.financial.expectedMonthlyRevenueInr}` : "—",
            ],
            ["UPI ID", profile.financial.upiId || "—"],
            ["Bank Name", profile.financial.bankName || "—"],
            ["Account Holder Name", profile.financial.accountHolderName || "—"],
            [
              "Account Number",
              sensitive?.accountNumber || profile.financial.accountNumberMasked || "—",
            ],
            ["IFSC Code", profile.financial.ifscCode || "—"],
            ["Branch Name", profile.financial.branchName || "—"],
          ]}
        />

        <div
          id="documents-section"
          className="rounded-2xl border border-[#E8EAF0] bg-white p-5 shadow-[var(--shadow-card)] space-y-3"
        >
          <h3 className="flex items-center gap-2 border-b border-slate-100 pb-2 text-sm font-bold text-[#172033]">
            <ShieldCheck className="h-4 w-4 text-[#E91E63]" /> 6. Verification Documents &amp; Showcase
          </h3>
          <dl className="space-y-2 text-xs">
            <Row label="Aadhaar Number" value={sensitive?.aadhaarNumber || profile.documents.aadhaarMasked || "—"} />
            <Row label="PAN / Tax Credential" value={profile.documents.panNumber || "—"} />
            <div className="flex items-start justify-between gap-3">
              <dt className="text-[#64748B]">Pitch Deck</dt>
              <dd className="text-right">
                {profile.documents.pitchDeckFileId ? (
                  <a
                    href={`/api/files/${profile.documents.pitchDeckFileId}`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 font-semibold text-[#E91E63] hover:underline"
                  >
                    <FileText className="h-3.5 w-3.5" />
                    {profile.documents.pitchDeckFileName || "Open Pitch Deck"}
                  </a>
                ) : (
                  "—"
                )}
              </dd>
            </div>
          </dl>

          {profile.documents.showcaseFileIds.length > 0 ? (
            <div className="space-y-2 pt-2">
              <p className="text-xs font-semibold text-[#64748B]">
                Showcase Gallery ({profile.documents.showcaseFileIds.length}/5)
              </p>
              <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
                {profile.documents.showcaseFileIds.map((fileId, idx) => (
                  <a key={fileId} href={`/api/files/${fileId}`} target="_blank" rel="noreferrer">
                    <img
                      src={`/api/files/${fileId}`}
                      alt={`Showcase ${idx + 1}`}
                      className="h-16 w-full rounded-lg border border-[#E8EAF0] object-cover"
                    />
                  </a>
                ))}
              </div>
            </div>
          ) : null}
        </div>
      </div>

      {/* Verification History */}
      {verification?.history && verification.history.length > 0 ? (
        <div className="rounded-2xl border border-[#E8EAF0] bg-white p-5 shadow-[var(--shadow-card)] space-y-3">
          <h3 className="text-sm font-bold text-[#172033]">Verification History</h3>
          <div className="divide-y divide-slate-100 text-xs">
            {verification.history.map((item) => (
              <div key={item.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <div>
                  <span className="font-semibold text-[#172033]">
                    {item.fromStatus || "NEW"} → {item.toStatus}
                  </span>
                  {item.note ? <p className="text-[#64748B]">{item.note}</p> : null}
                </div>
                <span className="text-[#64748B]">{formatWhen(item.createdAt)}</span>
              </div>
            ))}
          </div>
        </div>
      ) : null}

      {/* Reject Feedback Modal */}
      {showRejectModal ? (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0f172a]/50 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-md rounded-2xl border border-[#E8EAF0] bg-white p-6 shadow-xl space-y-4">
            <h3 className="text-lg font-bold text-[#172033]">Reject Entrepreneur Profile</h3>
            <p className="text-xs text-[#64748B]">
              Provide clear feedback explaining what needs to be updated before resubmission.
            </p>
            <textarea
              rows={4}
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="Enter rejection reason..."
              className="w-full rounded-xl border border-[#E8EAF0] p-3 text-xs text-[#172033] focus:border-[#E91E63] focus:outline-none"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                disabled={pending}
                onClick={() => setShowRejectModal(false)}
                className="rounded-xl border border-[#E8EAF0] bg-white px-4 py-2 text-xs font-semibold text-[#172033]"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={pending || rejectReason.trim().length < 3}
                onClick={() => handleDecision("REJECTED", rejectReason.trim())}
                className="rounded-xl bg-[#DC2626] px-4 py-2 text-xs font-semibold text-white disabled:opacity-50"
              >
                {pending ? "Rejecting..." : "Confirm Reject"}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function AdminSectionCard({ title, rows }: { title: string; rows: Array<[string, string]> }) {
  return (
    <div className="rounded-2xl border border-[#E8EAF0] bg-white p-5 shadow-[var(--shadow-card)] space-y-3">
      <h3 className="border-b border-slate-100 pb-2 text-sm font-bold text-[#172033]">{title}</h3>
      <dl className="space-y-2 text-xs">
        {rows.map(([label, value]) => (
          <Row key={label} label={label} value={value} />
        ))}
      </dl>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-start justify-between gap-3">
      <dt className="shrink-0 text-[#64748B]">{label}</dt>
      <dd className="text-right font-medium text-[#172033] break-words">{value}</dd>
    </div>
  );
}

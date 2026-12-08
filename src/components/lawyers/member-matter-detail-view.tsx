"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Clock,
  Download,
  FileText,
  History,
  Megaphone,
  MessageSquare,
  Scale,
  Upload,
} from "lucide-react";
import { api } from "@/lib/api-client";
import {
  MATTER_PROGRESS_STAGES,
  humanMatterStatus,
  isMatterClosedStatus,
  parseMatterSharedPayload,
} from "@/lib/legal-matter";
import { useToasts } from "@/components/ui/toast";

export type MemberMatterDetailData = {
  id: string;
  matterNumber: string;
  title: string;
  category: string;
  description: string | null;
  status: string;
  jurisdiction: string | null;
  sharedUpdates: string | null;
  createdAtIso: string;
  updatedAtIso: string;
  lawyerUser: {
    id: string;
    name: string;
    avatarFileId: string | null;
    practiceAreas: string;
    city: string | null;
    officeAddress: string | null;
  };
  booking: {
    id: string;
    startsAtIso: string;
    mode: string | null;
    status: string;
  } | null;
  documents: Array<{
    id: string;
    fileId: string;
    category: string;
    createdAtIso: string;
    file: {
      id: string;
      fileName: string;
      mimeType: string;
    };
  }>;
};

function formatDateTimeIst(iso: string): string {
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(iso));
}

function initialsOf(name: string): string {
  return name
    .replace(/^Adv\.\s*/i, "")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || "")
    .join("");
}

export function MemberMatterDetailView({ matter }: { matter: MemberMatterDetailData }) {
  const router = useRouter();
  const push = useToasts((s) => s.push);
  const [uploading, setUploading] = useState(false);

  const parsed = useMemo(() => parseMatterSharedPayload(matter.sharedUpdates), [matter.sharedUpdates]);
  const statusMeta = humanMatterStatus(matter.status);
  const closed = isMatterClosedStatus(matter.status);
  const lawyerName = matter.lawyerUser.name.startsWith("Adv.")
    ? matter.lawyerUser.name
    : `Adv. ${matter.lawyerUser.name}`;

  const clientTimeline = useMemo(() => {
    const visible = parsed.activityLog.filter((item) => item.clientVisible);
    if (!visible.some((e) => e.type === "MATTER_OPENED")) {
      visible.push({
        id: "opened",
        type: "MATTER_OPENED",
        title: "Legal matter opened",
        description: `Case ${matter.matterNumber} initiated for ${matter.category}.`,
        actorName: "Member",
        actorRole: "MEMBER",
        clientVisible: true,
        createdAt: matter.createdAtIso,
      });
    }
    return visible.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }, [parsed.activityLog, matter]);

  async function handleClientUpload(file: File) {
    if (uploading || closed) return;
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("purpose", "LEGAL_MATTER_DOCUMENT");
      const uploaded = await api<{ id: string; fileName: string }>("/api/uploads", {
        method: "POST",
        body: formData,
      });

      await api(`/api/member/matters/${matter.id}/documents`, {
        method: "POST",
        body: JSON.stringify({ fileId: uploaded.id, description: file.name }),
      });
      push("Document submitted to your advocate.", "ok");
      router.refresh();
    } catch (err) {
      push(err instanceof Error ? err.message : "Could not upload document.", "err");
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="w-full min-w-0 space-y-6">
      {/* Header */}
      <header className="rounded-2xl border border-[#E2E8F0] bg-white p-5 sm:p-6 space-y-3">
        <Link
          href="/lawyers/matters"
          className="inline-flex items-center gap-1.5 text-xs font-bold text-[#E11D48] hover:underline"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Back to My Legal Matters</span>
        </Link>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full border border-[#FECDD3] bg-[#FFF1F2] px-2.5 py-0.5 font-mono text-xs font-bold text-[#E11D48]">
                {matter.matterNumber}
              </span>
              <span className={`rounded-full border px-2.5 py-0.5 text-xs font-bold ${statusMeta.badgeClass}`}>
                {statusMeta.label}
              </span>
              <span className="text-xs font-semibold text-[#64748B]">{matter.category}</span>
            </div>
            <h1 className="text-2xl font-extrabold text-[#0F172A] sm:text-3xl [overflow-wrap:anywhere]">
              {matter.title}
            </h1>
            <p className="text-xs text-[#64748B]">
              Opened {formatDateTimeIst(matter.createdAtIso)} · Jurisdiction: {matter.jurisdiction || "Not specified"}
            </p>
          </div>

          <Link
            href={`/messages?with=${matter.lawyerUser.id}`}
            className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-xl bg-[#F43F5E] px-4 text-xs font-bold text-white hover:bg-[#E11D48]"
          >
            <MessageSquare className="h-4 w-4" />
            <span>Open Confidential Chat</span>
          </Link>
        </div>
      </header>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="min-w-0 space-y-6">
          {/* Case Progress Tracker */}
          <section className="rounded-2xl border border-[#E2E8F0] bg-white p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-extrabold text-[#0F172A]">Case Progress</h2>
              <span className="text-xs font-semibold text-[#64748B]">
                Current Stage: <strong className="text-[#0F172A]">{statusMeta.label}</strong>
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
              {MATTER_PROGRESS_STAGES.map((stage, idx) => {
                const isDone = idx < statusMeta.stageIndex || (closed && idx === statusMeta.stageIndex);
                const isCurrent = idx === statusMeta.stageIndex && !closed;
                return (
                  <div
                    key={stage.key}
                    className={`rounded-xl border p-2.5 text-xs ${
                      isDone
                        ? "border-emerald-200 bg-[#ECFDF5] text-[#059669]"
                        : isCurrent
                          ? "border-[#FECDD3] bg-[#FFF1F2] text-[#E11D48]"
                          : "border-[#E2E8F0] bg-[#F8FAFC] text-[#64748B]"
                    }`}
                  >
                    <p className="text-[10px] font-bold uppercase tracking-wider">Step {idx + 1}</p>
                    <p className="mt-0.5 font-bold leading-snug">{stage.label}</p>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Closure Summary (when closed) */}
          {closed && parsed.closure ? (
            <section className="rounded-2xl border border-emerald-200 bg-[#ECFDF5]/60 p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="inline-flex items-center gap-2 text-base font-extrabold text-[#059669]">
                  <CheckCircle2 className="h-5 w-5" />
                  <span>Case Closed — Final Summary</span>
                </h2>
                <span className="text-xs font-semibold text-[#059669]">
                  Closed {formatDateTimeIst(parsed.closure.closedAt)}
                </span>
              </div>
              <p className="text-xs text-[#0F172A]">
                <strong>Closure Reason:</strong> {parsed.closure.reason}
              </p>
              <div className="rounded-xl border border-emerald-200 bg-white p-4 space-y-2 text-sm text-[#0F172A]">
                <p className="leading-relaxed">{parsed.closure.memberMessage}</p>
                {parsed.closure.nextSteps ? (
                  <p className="text-xs font-semibold text-[#059669]">
                    Recommended Next Steps: {parsed.closure.nextSteps}
                  </p>
                ) : null}
              </div>
              <Link
                href={`/lawyers/view/${matter.lawyerUser.id}`}
                className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#0F172A] px-4 text-xs font-bold text-white hover:bg-slate-800"
              >
                <Scale className="h-3.5 w-3.5" />
                <span>Book Another Consultation</span>
              </Link>
            </section>
          ) : null}

          {/* Published Advocate Updates */}
          <section className="rounded-2xl border border-[#E2E8F0] bg-white p-5 space-y-4">
            <div className="flex items-center gap-2 border-b border-[#E2E8F0] pb-3">
              <Megaphone className="h-4 w-4 text-[#F43F5E]" />
              <h2 className="text-base font-extrabold text-[#0F172A]">Updates from Your Advocate</h2>
            </div>

            {parsed.updates.length === 0 ? (
              <p className="py-4 text-xs text-[#64748B]">
                No case updates have been published yet. Your advocate will share progress updates and next steps here.
              </p>
            ) : (
              <div className="space-y-3">
                {parsed.updates.map((upd) => (
                  <article key={upd.id} className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="text-sm font-bold text-[#0F172A]">{upd.title}</h3>
                      <span className="text-[11px] text-[#64748B]">
                        {upd.publishedAt.startsWith("1970") ? "Earlier update" : formatDateTimeIst(upd.publishedAt)}
                      </span>
                    </div>
                    <p className="text-sm leading-relaxed text-[#0F172A] whitespace-pre-wrap">{upd.description}</p>
                    {upd.nextSteps ? (
                      <div className="rounded-lg border border-[#FECDD3] bg-[#FFF1F2] px-3 py-2 text-xs font-semibold text-[#E11D48]">
                        Requested Next Action: {upd.nextSteps}
                      </div>
                    ) : null}
                  </article>
                ))}
              </div>
            )}
          </section>

          {/* Original Submitted Concern */}
          <section className="rounded-2xl border border-[#E2E8F0] bg-white p-5 space-y-3">
            <h2 className="text-base font-extrabold text-[#0F172A]">Your Original Legal Concern</h2>
            <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 text-sm leading-relaxed text-[#0F172A] whitespace-pre-wrap break-words">
              {matter.description || "No detailed narrative was recorded."}
            </div>
          </section>

          {/* Shared Documents + Member Upload */}
          <section className="rounded-2xl border border-[#E2E8F0] bg-white p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-3">
              <h2 className="text-base font-extrabold text-[#0F172A]">Shared Case Documents</h2>
              <span className="text-xs font-semibold text-[#64748B]">{matter.documents.length} accessible</span>
            </div>

            {!closed ? (
              <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-[#FECDD3] bg-[#FFF1F2]/40 p-4 text-center hover:bg-[#FFF1F2]">
                <Upload className="h-5 w-5 text-[#F43F5E]" />
                <span className="mt-1.5 text-xs font-bold text-[#0F172A]">
                  {uploading ? "Submitting document..." : "Submit Supporting Document (PDF, PNG, JPEG)"}
                </span>
                <input
                  type="file"
                  className="hidden"
                  accept=".pdf,.png,.jpg,.jpeg,application/pdf,image/png,image/jpeg"
                  disabled={uploading}
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) void handleClientUpload(file);
                    e.target.value = "";
                  }}
                />
              </label>
            ) : null}

            {matter.documents.length === 0 ? (
              <p className="py-4 text-center text-xs text-[#64748B]">No documents shared on this legal matter yet.</p>
            ) : (
              <div className="divide-y divide-[#E2E8F0]">
                {matter.documents.map((doc) => (
                  <div key={doc.id} className="flex items-center justify-between gap-3 py-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <FileText className="h-4 w-4 shrink-0 text-[#F43F5E]" />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-bold text-[#0F172A]">{doc.file.fileName}</p>
                        <p className="text-[11px] text-[#64748B]">
                          {doc.category === "CLIENT_SUBMITTED" ? "Submitted by You" : "Shared by Advocate"} ·{" "}
                          {formatDateTimeIst(doc.createdAtIso)}
                        </p>
                      </div>
                    </div>
                    <a
                      href={`/api/files/${doc.fileId}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl border border-[#FECDD3] bg-[#FFF1F2] px-3 text-xs font-bold text-[#E11D48] hover:bg-[#FFE4E6]"
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>View / Download</span>
                    </a>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Member-Visible Timeline */}
          <section className="rounded-2xl border border-[#E2E8F0] bg-white p-5 space-y-3">
            <h2 className="flex items-center gap-2 text-base font-extrabold text-[#0F172A]">
              <History className="h-4 w-4 text-[#F43F5E]" />
              <span>Case Activity History</span>
            </h2>
            <ol className="divide-y divide-[#E2E8F0]">
              {clientTimeline.map((ev) => (
                <li key={ev.id} className="flex items-start justify-between gap-4 py-3 text-xs">
                  <div className="flex items-start gap-2.5">
                    <Clock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#F43F5E]" />
                    <div>
                      <p className="font-bold text-[#0F172A]">{ev.title}</p>
                      {ev.description ? <p className="text-[#64748B]">{ev.description}</p> : null}
                    </div>
                  </div>
                  <span className="shrink-0 text-[11px] text-[#64748B]">{formatDateTimeIst(ev.createdAt)}</span>
                </li>
              ))}
            </ol>
          </section>
        </div>

        {/* Right Sidebar: Assigned Advocate & Related Consultation */}
        <aside className="space-y-5">
          <section className="rounded-2xl border border-[#E2E8F0] bg-white p-5 space-y-4">
            <h2 className="text-xs font-extrabold uppercase tracking-wider text-[#64748B]">Assigned Advocate</h2>
            <div className="flex items-center gap-3">
              {matter.lawyerUser.avatarFileId ? (
                <img
                  src={`/api/files/${matter.lawyerUser.avatarFileId}`}
                  alt={lawyerName}
                  className="h-12 w-12 shrink-0 rounded-xl border border-[#E2E8F0] object-cover"
                />
              ) : (
                <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-[#0F172A] text-xs font-extrabold text-white">
                  {initialsOf(lawyerName)}
                </span>
              )}
              <div className="min-w-0">
                <p className="truncate text-sm font-extrabold text-[#0F172A]">{lawyerName}</p>
                <p className="truncate text-xs font-semibold text-[#E11D48]">{matter.category}</p>
                {matter.lawyerUser.city ? <p className="text-xs text-[#64748B]">{matter.lawyerUser.city}</p> : null}
              </div>
            </div>
            <Link
              href={`/messages?with=${matter.lawyerUser.id}`}
              className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-[#F43F5E] px-4 text-xs font-bold text-white hover:bg-[#E11D48]"
            >
              <MessageSquare className="h-4 w-4" />
              <span>Open Confidential Chat</span>
            </Link>
          </section>

          {matter.booking ? (
            <section className="rounded-2xl border border-[#E2E8F0] bg-white p-5 space-y-2.5 text-xs">
              <h2 className="text-xs font-extrabold uppercase tracking-wider text-[#64748B]">Related Consultation</h2>
              <p className="flex items-center gap-1.5 font-bold text-[#0F172A]">
                <Calendar className="h-3.5 w-3.5 text-[#F43F5E]" />
                <span>{formatDateTimeIst(matter.booking.startsAtIso)}</span>
              </p>
              <p className="text-[#64748B]">
                Mode: <strong className="text-[#0F172A]">{matter.booking.mode || "Online"}</strong>
              </p>
              <Link href="/lawyers/consultations" className="inline-block font-bold text-[#E11D48] hover:underline">
                View My Legal Appointments →
              </Link>
            </section>
          ) : null}
        </aside>
      </div>
    </div>
  );
}

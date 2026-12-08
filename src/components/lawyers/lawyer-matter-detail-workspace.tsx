"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { createPortal } from "react-dom";
import {
  AlertTriangle,
  ArrowLeft,
  Calendar,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Download,
  Eye,
  FileText,
  History,
  LayoutDashboard,
  Loader2,
  Lock,
  Megaphone,
  MessageSquare,
  Pencil,
  Save,
  Scale,
  Share2,
  ShieldAlert,
  ShieldCheck,
  Upload,
  User,
  X,
} from "lucide-react";
import { api } from "@/lib/api-client";
import {
  CLOSURE_REASONS,
  humanConflictStatus,
  humanMatterStatus,
  isMatterClosedStatus,
  isPrivateLawyerDocCategory,
  parseMatterSharedPayload,
} from "@/lib/legal-matter";
import { useToasts } from "@/components/ui/toast";

export type MatterWorkspaceDoc = {
  id: string;
  fileId: string;
  category: string;
  description: string | null;
  uploadedBy: string;
  createdAtIso: string;
  file: {
    id: string;
    fileName: string;
    mimeType: string;
    sizeBytes: number;
  };
};

export type LawyerMatterWorkspaceData = {
  id: string;
  matterNumber: string;
  title: string;
  category: string;
  description: string | null;
  status: string;
  urgency: string;
  jurisdiction: string | null;
  conflictStatus: string;
  conflictNotes: string | null;
  opposingParty: string | null;
  notes: string | null;
  sharedUpdates: string | null;
  createdAtIso: string;
  updatedAtIso: string;
  clientUser: {
    id: string;
    name: string;
    email: string;
    phone: string | null;
  };
  lawyerUser: {
    id: string;
    name: string;
    avatarFileId: string | null;
    practiceAreas: string;
  };
  booking: {
    id: string;
    startsAtIso: string;
    endsAtIso: string;
    status: string;
    mode: string | null;
  } | null;
  documents: MatterWorkspaceDoc[];
};

type TabKey = "overview" | "updates" | "documents" | "notes" | "conflict" | "activity";

function formatDateTimeIst(iso: string): string {
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(iso));
}

function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "—";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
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

export function LawyerMatterDetailWorkspace({ matter }: { matter: LawyerMatterWorkspaceData }) {
  const router = useRouter();
  const push = useToasts((s) => s.push);

  const parsedShared = useMemo(() => parseMatterSharedPayload(matter.sharedUpdates), [matter.sharedUpdates]);
  const closed = isMatterClosedStatus(matter.status);
  const statusMeta = humanMatterStatus(matter.status);
  const conflictMeta = humanConflictStatus(matter.conflictStatus);

  const [activeTab, setActiveTab] = useState<TabKey>("overview");

  // Status update modal state
  const [statusModalOpen, setStatusModalOpen] = useState(false);
  const [pendingStatus, setPendingStatus] = useState(matter.status);
  const [savingStatus, setSavingStatus] = useState(false);
  const [statusSuccessModal, setStatusSuccessModal] = useState(false);
  const [updatedStatusLabel, setUpdatedStatusLabel] = useState<string | null>(null);

  // Client updates state
  const [updateTitle, setUpdateTitle] = useState("");
  const [updateDesc, setUpdateDesc] = useState("");
  const [updateNextSteps, setUpdateNextSteps] = useState("");
  const [selectedUpdateDocs, setSelectedUpdateDocs] = useState<string[]>([]);
  const [publishingUpdate, setPublishingUpdate] = useState(false);

  // Private notes state
  const [privateNotes, setPrivateNotes] = useState(matter.notes || "");
  const [savingNotes, setSavingNotes] = useState(false);
  const [notesLastSaved, setNotesLastSaved] = useState<string | null>(null);

  // Conflict screening state
  const [conflictStatus, setConflictStatus] = useState(matter.conflictStatus);
  const [conflictNotes, setConflictNotes] = useState(matter.conflictNotes || "");
  const [savingConflict, setSavingConflict] = useState(false);

  // Documents upload state
  const [docVisibility, setDocVisibility] = useState<"LAWYER_INTERNAL" | "SHARED_CLIENT_DOCUMENT">("LAWYER_INTERNAL");
  const [docDescription, setDocDescription] = useState("");
  const [uploadingDoc, setUploadingDoc] = useState(false);
  const [sharingDocId, setSharingDocId] = useState<string | null>(null);
  const [dragActive, setDragActive] = useState(false);

  // Close case modal state
  const [closeModalOpen, setCloseModalOpen] = useState(false);
  const [closeReason, setCloseReason] = useState<string>(CLOSURE_REASONS[0]);
  const [finalSummary, setFinalSummary] = useState("");
  const [memberMessage, setMemberMessage] = useState("");
  const [closureNextSteps, setClosureNextSteps] = useState("");
  const [closingCase, setClosingCase] = useState(false);
  const [closedSuccessModal, setClosedSuccessModal] = useState(false);

  const notesDirty = privateNotes !== (matter.notes || "");
  const conflictDirty =
    conflictStatus !== matter.conflictStatus || conflictNotes !== (matter.conflictNotes || "");
  const updateDirty = Boolean(updateTitle.trim() || updateDesc.trim() || updateNextSteps.trim());

  const sharedDocuments = useMemo(
    () => matter.documents.filter((d) => !isPrivateLawyerDocCategory(d.category)),
    [matter.documents],
  );

  const timelineEvents = useMemo(() => {
    const base = [...parsedShared.activityLog];
    const hasOpened = base.some((e) => e.type === "MATTER_OPENED");
    if (!hasOpened) {
      base.push({
        id: "opened",
        type: "MATTER_OPENED",
        title: "Legal matter opened",
        description: `Case ${matter.matterNumber} initiated for ${matter.category}.`,
        actorName: matter.clientUser.name,
        actorRole: "MEMBER",
        clientVisible: true,
        createdAt: matter.createdAtIso,
      });
    }
    return base.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }, [parsedShared.activityLog, matter]);

  function openStatusModal() {
    setPendingStatus(matter.status);
    setStatusModalOpen(true);
  }

  async function handleUpdateStatus(e?: React.FormEvent) {
    if (e) e.preventDefault();
    if (savingStatus || closed || pendingStatus === matter.status) return;
    setSavingStatus(true);
    try {
      await api(`/api/lawyer/matters/${matter.id}`, {
        method: "PATCH",
        body: JSON.stringify({ status: pendingStatus }),
      });
      setUpdatedStatusLabel(humanMatterStatus(pendingStatus).label);
      setStatusModalOpen(false);
      setStatusSuccessModal(true);
      router.refresh();
    } catch (err) {
      push(err instanceof Error ? err.message : "Could not update case status.", "err");
    } finally {
      setSavingStatus(false);
    }
  }

  async function handlePublishUpdate(e: React.FormEvent) {
    e.preventDefault();
    if (publishingUpdate || closed) return;
    if (!updateTitle.trim() || !updateDesc.trim()) {
      push("Enter both an update title and description.", "err");
      return;
    }
    setPublishingUpdate(true);
    try {
      await api(`/api/lawyer/matters/${matter.id}/updates`, {
        method: "POST",
        body: JSON.stringify({
          title: updateTitle.trim(),
          description: updateDesc.trim(),
          nextSteps: updateNextSteps.trim() || undefined,
          documentIds: selectedUpdateDocs,
        }),
      });
      setUpdateTitle("");
      setUpdateDesc("");
      setUpdateNextSteps("");
      setSelectedUpdateDocs([]);
      push("Case Update Published Successfully.", "ok");
      router.refresh();
    } catch (err) {
      push(err instanceof Error ? err.message : "Could not publish case update.", "err");
    } finally {
      setPublishingUpdate(false);
    }
  }

  async function handleSavePrivateNotes() {
    if (savingNotes || closed) return;
    setSavingNotes(true);
    try {
      await api(`/api/lawyer/matters/${matter.id}`, {
        method: "PATCH",
        body: JSON.stringify({ notes: privateNotes }),
      });
      setNotesLastSaved(formatDateTimeIst(new Date().toISOString()));
      push("Private Notes Saved Successfully.", "ok");
      router.refresh();
    } catch (err) {
      push(err instanceof Error ? err.message : "Could not save private notes.", "err");
    } finally {
      setSavingNotes(false);
    }
  }

  async function handleSaveConflict() {
    if (savingConflict || closed) return;
    setSavingConflict(true);
    try {
      await api(`/api/lawyer/matters/${matter.id}`, {
        method: "PATCH",
        body: JSON.stringify({ conflictStatus, conflictNotes }),
      });
      push("Conflict screening decision saved.", "ok");
      router.refresh();
    } catch (err) {
      push(err instanceof Error ? err.message : "Could not save conflict screening.", "err");
    } finally {
      setSavingConflict(false);
    }
  }

  async function handleDocumentUpload(file: File) {
    if (uploadingDoc || closed) return;
    setUploadingDoc(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("purpose", "LEGAL_MATTER_DOCUMENT");
      const uploaded = await api<{ id: string; fileName: string }>("/api/uploads", {
        method: "POST",
        body: formData,
      });

      await api(`/api/lawyer/matters/${matter.id}/documents`, {
        method: "POST",
        body: JSON.stringify({
          fileId: uploaded.id,
          category: docVisibility,
          description: docDescription.trim() || file.name,
        }),
      });
      setDocDescription("");
      push("Document Uploaded Successfully.", "ok");
      router.refresh();
    } catch (err) {
      push(err instanceof Error ? err.message : "Could not upload document.", "err");
    } finally {
      setUploadingDoc(false);
    }
  }

  async function handleShareDocument(docId: string) {
    if (sharingDocId || closed) return;
    setSharingDocId(docId);
    try {
      await api(`/api/lawyer/matters/${matter.id}/documents/${docId}/share`, {
        method: "PATCH",
      });
      push("Document Shared Successfully.", "ok");
      router.refresh();
    } catch (err) {
      push(err instanceof Error ? err.message : "Could not share document with client.", "err");
    } finally {
      setSharingDocId(null);
    }
  }

  async function handleConfirmCloseCase(e: React.FormEvent) {
    e.preventDefault();
    if (closingCase || closed) return;
    if (!finalSummary.trim() || !memberMessage.trim()) {
      push("Please provide both a final case summary and a member-visible closure message.", "err");
      return;
    }
    setClosingCase(true);
    try {
      await api(`/api/lawyer/matters/${matter.id}/close`, {
        method: "POST",
        body: JSON.stringify({
          reason: closeReason,
          finalSummary: finalSummary.trim(),
          memberMessage: memberMessage.trim(),
          nextSteps: closureNextSteps.trim() || undefined,
        }),
      });
      setCloseModalOpen(false);
      setClosedSuccessModal(true);
      push("Legal Matter Closed Successfully.", "ok");
      router.refresh();
    } catch (err) {
      push(err instanceof Error ? err.message : "Could not close legal matter.", "err");
    } finally {
      setClosingCase(false);
    }
  }

  const tabs: Array<{ key: TabKey; label: string; icon: typeof LayoutDashboard; count?: number; dirty?: boolean }> = [
    { key: "overview", label: "Overview", icon: LayoutDashboard },
    { key: "updates", label: "Case Updates", icon: Megaphone, count: parsedShared.updates.length, dirty: updateDirty },
    { key: "documents", label: "Documents", icon: FileText, count: matter.documents.length },
    { key: "notes", label: "Private Notes", icon: Lock, dirty: notesDirty },
    { key: "conflict", label: "Conflict Screening", icon: ShieldCheck, dirty: conflictDirty },
    { key: "activity", label: "Activity History", icon: History, count: timelineEvents.length },
  ];

  const lawyerName = matter.lawyerUser.name.startsWith("Adv.")
    ? matter.lawyerUser.name
    : `Adv. ${matter.lawyerUser.name}`;

  return (
    <div className="w-full min-w-0 space-y-6">
      {/* 1. COMPACT WORKSPACE HEADER */}
      <header className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-2xs sm:p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="min-w-0 space-y-2">
            <Link
              href="/lawyer/dashboard/legal-matters"
              className="inline-flex items-center gap-1.5 text-xs font-bold text-[#E11D48] hover:underline"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Back to Legal Matters</span>
            </Link>

            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full border border-[#FECDD3] bg-[#FFF1F2] px-2.5 py-0.5 font-mono text-xs font-bold text-[#E11D48]">
                {matter.matterNumber}
              </span>
              <span className="rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-0.5 text-xs font-semibold text-[#0F172A]">
                {matter.category}
              </span>
              <span className={`rounded-full border px-2.5 py-0.5 text-xs font-bold ${statusMeta.badgeClass}`}>
                {statusMeta.label}
              </span>
              <span className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-bold ${conflictMeta.badgeClass}`}>
                {matter.conflictStatus === "CLEARED" ? (
                  <ShieldCheck className="h-3.5 w-3.5" />
                ) : (
                  <AlertTriangle className="h-3.5 w-3.5" />
                )}
                <span>{conflictMeta.label}</span>
              </span>
            </div>

            <h1 className="text-xl font-extrabold text-[#0F172A] sm:text-2xl [overflow-wrap:anywhere]">
              {matter.title}
            </h1>
            <p className="text-xs text-[#64748B]">
              Opened {formatDateTimeIst(matter.createdAtIso)} · Last updated {formatDateTimeIst(matter.updatedAtIso)}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <Link
              href={`/lawyer/dashboard/messages?with=${matter.clientUser.id}`}
              className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-[#F43F5E] px-4 text-xs font-bold text-white shadow-xs transition hover:bg-[#E11D48]"
            >
              <MessageSquare className="h-4 w-4" />
              <span>Open Confidential Chat</span>
            </Link>
            {!closed ? (
              <button
                type="button"
                onClick={() => setCloseModalOpen(true)}
                className="inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-[#E2E8F0] bg-white px-4 text-xs font-bold text-[#0F172A] transition hover:border-[#F43F5E] hover:text-[#E11D48]"
              >
                <ClipboardCheck className="h-4 w-4 text-[#F43F5E]" />
                <span>Close Case</span>
              </button>
            ) : null}
          </div>
        </div>

        {/* Horizontal Tab Navigation */}
        <nav
          aria-label="Legal matter workspace sections"
          className="-mb-5 mt-5 flex items-center gap-1 overflow-x-auto border-t border-[#E2E8F0] pt-1 sm:-mb-6"
        >
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setActiveTab(tab.key)}
                className={`inline-flex shrink-0 items-center gap-2 border-b-2 px-3.5 py-3 text-xs font-bold whitespace-nowrap transition ${
                  active
                    ? "border-[#F43F5E] text-[#E11D48]"
                    : "border-transparent text-[#64748B] hover:text-[#0F172A]"
                }`}
              >
                <Icon className={`h-4 w-4 ${active ? "text-[#F43F5E]" : "text-[#64748B]"}`} />
                <span>{tab.label}</span>
                {typeof tab.count === "number" ? (
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                      active ? "bg-[#FFF1F2] text-[#E11D48]" : "bg-[#F8FAFC] text-[#64748B]"
                    }`}
                  >
                    {tab.count}
                  </span>
                ) : null}
                {tab.dirty ? <span className="h-1.5 w-1.5 rounded-full bg-[#F43F5E]" title="Unsaved draft" /> : null}
              </button>
            );
          })}
        </nav>
      </header>

      {/* 2. MAIN WORKSPACE (70% MAIN / 30% CONTEXTUAL SIDEBAR) */}
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        {/* MAIN CONTENT AREA */}
        <div className="min-w-0 space-y-6">
          {/* OVERVIEW TAB */}
          {activeTab === "overview" ? (
            <div className="space-y-6">
              {/* Compact Matter Status Card */}
              <section className="rounded-2xl border border-[#E2E8F0] bg-white p-5 space-y-4">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <h2 className="text-base font-extrabold text-[#0F172A]">Matter Status</h2>
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-bold ${statusMeta.badgeClass}`}
                    >
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${
                          closed || matter.status === "COMPLETED"
                            ? "bg-[#059669]"
                            : matter.status === "ACTIVE"
                              ? "bg-[#2563EB]"
                              : matter.status === "CONFLICT_REVIEW" || matter.status === "AWAITING_CLIENT"
                                ? "bg-[#D97706]"
                                : "bg-[#64748B]"
                        }`}
                      />
                      <span>{statusMeta.label}</span>
                    </span>
                  </div>

                  {!closed ? (
                    <button
                      type="button"
                      onClick={openStatusModal}
                      className="inline-flex h-9 w-fit items-center gap-1.5 rounded-xl bg-[#F43F5E] px-3.5 text-xs font-bold text-white shadow-xs transition hover:bg-[#E11D48]"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      <span>Update Status</span>
                    </button>
                  ) : null}
                </div>

                <div className="grid grid-cols-1 gap-3 border-t border-[#E2E8F0] pt-3.5 text-xs sm:grid-cols-3">
                  <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2.5">
                    <p className="text-[11px] font-medium text-[#64748B]">Current Status</p>
                    <p className="mt-0.5 font-bold text-[#0F172A]">{statusMeta.label}</p>
                  </div>
                  <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2.5">
                    <p className="text-[11px] font-medium text-[#64748B]">Matter Created</p>
                    <p className="mt-0.5 font-bold text-[#0F172A]">{formatDateTimeIst(matter.createdAtIso)}</p>
                  </div>
                  <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2.5">
                    <p className="text-[11px] font-medium text-[#64748B]">Last Updated</p>
                    <p className="mt-0.5 font-bold text-[#0F172A]">{formatDateTimeIst(matter.updatedAtIso)}</p>
                  </div>
                </div>
              </section>

              {/* Closed Case Banner (if closed) */}
              {closed && parsedShared.closure ? (
                <section className="rounded-2xl border border-emerald-200 bg-[#ECFDF5]/60 p-5 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="inline-flex items-center gap-2 text-sm font-extrabold text-[#059669]">
                      <CheckCircle2 className="h-4 w-4" />
                      <span>Legal Matter Closed</span>
                    </h2>
                    <span className="text-xs font-semibold text-[#059669]">
                      {formatDateTimeIst(parsedShared.closure.closedAt)}
                    </span>
                  </div>
                  <p className="text-xs text-[#0F172A]">
                    <strong>Reason:</strong> {parsedShared.closure.reason}
                  </p>
                  <p className="text-sm text-[#0F172A] leading-relaxed">{parsedShared.closure.finalSummary}</p>
                  <div className="rounded-xl border border-emerald-200 bg-white p-3 text-xs">
                    <p className="font-bold text-[#059669]">Member-Visible Closure Message</p>
                    <p className="mt-1 text-[#0F172A]">{parsedShared.closure.memberMessage}</p>
                  </div>
                </section>
              ) : null}

              {/* Matter Summary & Original Member Concern */}
              <section className="rounded-2xl border border-[#E2E8F0] bg-white p-5 space-y-4">
                <h2 className="text-base font-extrabold text-[#0F172A]">Matter Summary &amp; Client Concern</h2>
                <div className="grid gap-4 text-xs sm:grid-cols-2 lg:grid-cols-4">
                  <div>
                    <p className="text-[#64748B]">Matter Reference</p>
                    <p className="mt-0.5 font-mono font-bold text-[#0F172A]">{matter.matterNumber}</p>
                  </div>
                  <div>
                    <p className="text-[#64748B]">Practice Area</p>
                    <p className="mt-0.5 font-bold text-[#0F172A]">{matter.category}</p>
                  </div>
                  <div>
                    <p className="text-[#64748B]">Jurisdiction</p>
                    <p className="mt-0.5 font-bold text-[#0F172A]">{matter.jurisdiction || "Not specified"}</p>
                  </div>
                  <div>
                    <p className="text-[#64748B]">Date Opened</p>
                    <p className="mt-0.5 font-bold text-[#0F172A]">{formatDateTimeIst(matter.createdAtIso)}</p>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <p className="text-xs font-bold uppercase tracking-wider text-[#64748B]">
                    Original Member-Submitted Legal Concern
                  </p>
                  <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 text-sm leading-relaxed text-[#0F172A] whitespace-pre-wrap break-words max-w-prose">
                    {matter.description || "No detailed narrative was submitted with this consultation."}
                  </div>
                </div>

                {parsedShared.updates[0] ? (
                  <div className="rounded-xl border border-[#FECDD3] bg-[#FFF1F2]/50 p-4 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-extrabold uppercase tracking-wider text-[#E11D48]">
                        Most Recent Client-Visible Update
                      </span>
                      <span className="text-[11px] text-[#64748B]">
                        {formatDateTimeIst(parsedShared.updates[0].publishedAt)}
                      </span>
                    </div>
                    <p className="text-sm font-bold text-[#0F172A]">{parsedShared.updates[0].title}</p>
                    <p className="text-sm text-[#0F172A] leading-relaxed">{parsedShared.updates[0].description}</p>
                    {parsedShared.updates[0].nextSteps ? (
                      <p className="text-xs font-semibold text-[#E11D48]">
                        Next Action: {parsedShared.updates[0].nextSteps}
                      </p>
                    ) : null}
                  </div>
                ) : null}
              </section>

              {/* Recent Matter Activity (Compact Chronological Timeline) */}
              {timelineEvents.length > 0 ? (
                <section className="rounded-2xl border border-[#E2E8F0] bg-white p-5 space-y-3.5">
                  <div className="flex items-center justify-between gap-2 border-b border-[#E2E8F0] pb-3">
                    <div>
                      <h2 className="text-base font-extrabold text-[#0F172A]">Recent Matter Activity</h2>
                      <p className="text-xs text-[#64748B]">Chronological log of recorded case updates and status changes</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveTab("activity")}
                      className="text-xs font-bold text-[#F43F5E] hover:text-[#E11D48] hover:underline"
                    >
                      Full History →
                    </button>
                  </div>

                  <ol className="relative space-y-3 pl-5 before:absolute before:bottom-2 before:left-[7px] before:top-2 before:w-px before:bg-[#E2E8F0]">
                    {timelineEvents.slice(0, 4).map((ev) => (
                      <li key={ev.id} className="relative flex flex-col gap-1 sm:flex-row sm:items-start sm:justify-between">
                        <span
                          aria-hidden="true"
                          className="absolute -left-5 top-1.5 h-3.5 w-3.5 rounded-full border-2 border-white bg-[#F43F5E] shadow-xs"
                        />
                        <div className="min-w-0 space-y-0.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="text-xs font-bold text-[#0F172A]">{ev.title}</p>
                            <span
                              className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                                ev.clientVisible
                                  ? "bg-[#ECFDF5] text-[#059669]"
                                  : "bg-slate-100 text-[#64748B]"
                              }`}
                            >
                              {ev.clientVisible ? "Client Visible" : "Internal"}
                            </span>
                          </div>
                          {ev.description ? (
                            <p className="text-xs text-[#64748B] leading-relaxed">{ev.description}</p>
                          ) : null}
                        </div>
                        <span className="shrink-0 text-[11px] font-medium text-[#64748B]">
                          {formatDateTimeIst(ev.createdAt)}
                        </span>
                      </li>
                    ))}
                  </ol>
                </section>
              ) : null}
            </div>
          ) : null}

          {/* CASE UPDATES TAB */}
          {activeTab === "updates" ? (
            <div className="space-y-6">
              <section className="rounded-2xl border border-[#E2E8F0] bg-white p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E8F0] pb-3">
                  <div>
                    <h2 className="text-base font-extrabold text-[#0F172A]">Publish Case Update</h2>
                    <p className="text-xs text-[#64748B]">
                      Updates published here are immediately reflected in the member&apos;s case workspace and trigger a notification.
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-[#ECFDF5] px-2.5 py-1 text-xs font-bold text-[#059669]">
                    <Eye className="h-3.5 w-3.5" />
                    <span>Visible to Client</span>
                  </span>
                </div>

                {closed ? (
                  <p className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 text-xs text-[#64748B]">
                    This legal matter is closed. New client updates cannot be published.
                  </p>
                ) : (
                  <form onSubmit={(e) => void handlePublishUpdate(e)} className="space-y-4 text-sm">
                    <div>
                      <label className="block text-xs font-bold text-[#0F172A] mb-1">Update Title</label>
                      <input
                        type="text"
                        required
                        value={updateTitle}
                        onChange={(e) => setUpdateTitle(e.target.value)}
                        placeholder="e.g. Case Review Completed"
                        className="h-10 w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 text-sm text-[#0F172A] focus:border-[#F43F5E] focus:bg-white focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-[#0F172A] mb-1">Update Description</label>
                      <textarea
                        rows={4}
                        required
                        value={updateDesc}
                        onChange={(e) => setUpdateDesc(e.target.value)}
                        placeholder="Explain the current review outcome or progress clearly for your client..."
                        className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-sm text-[#0F172A] focus:border-[#F43F5E] focus:bg-white focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-[#0F172A] mb-1">
                        Next Action / Client Steps (Optional)
                      </label>
                      <input
                        type="text"
                        value={updateNextSteps}
                        onChange={(e) => setUpdateNextSteps(e.target.value)}
                        placeholder="e.g. Please upload supporting documents via your case workspace."
                        className="h-10 w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 text-sm text-[#0F172A] focus:border-[#F43F5E] focus:bg-white focus:outline-none"
                      />
                    </div>
                    {sharedDocuments.length > 0 ? (
                      <div>
                        <p className="text-xs font-bold text-[#0F172A] mb-1.5">
                          Reference Shared Documents (Optional)
                        </p>
                        <div className="flex flex-wrap gap-2">
                          {sharedDocuments.map((doc) => {
                            const checked = selectedUpdateDocs.includes(doc.id);
                            return (
                              <label
                                key={doc.id}
                                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium ${
                                  checked
                                    ? "border-[#F43F5E] bg-[#FFF1F2] text-[#E11D48]"
                                    : "border-[#E2E8F0] bg-[#F8FAFC] text-[#0F172A]"
                                }`}
                              >
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={() =>
                                    setSelectedUpdateDocs((prev) =>
                                      checked ? prev.filter((id) => id !== doc.id) : [...prev, doc.id],
                                    )
                                  }
                                  className="accent-[#F43F5E]"
                                />
                                <span>{doc.file.fileName}</span>
                              </label>
                            );
                          })}
                        </div>
                      </div>
                    ) : null}

                    <div className="flex justify-end">
                      <button
                        type="submit"
                        disabled={publishingUpdate}
                        className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#F43F5E] px-5 text-xs font-bold text-white shadow-xs transition hover:bg-[#E11D48] disabled:opacity-60"
                      >
                        {publishingUpdate ? <Loader2 className="h-4 w-4 animate-spin" /> : <Megaphone className="h-4 w-4" />}
                        <span>{publishingUpdate ? "Publishing..." : "Publish Update"}</span>
                      </button>
                    </div>
                  </form>
                )}
              </section>

              <section className="rounded-2xl border border-[#E2E8F0] bg-white p-5 space-y-4">
                <h3 className="text-sm font-extrabold text-[#0F172A]">Published Update History</h3>
                {parsedShared.updates.length === 0 ? (
                  <p className="py-6 text-center text-xs text-[#64748B]">No client-visible updates published yet.</p>
                ) : (
                  <div className="space-y-3">
                    {parsedShared.updates.map((upd) => (
                      <article key={upd.id} className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 space-y-1.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <h4 className="text-sm font-bold text-[#0F172A]">{upd.title}</h4>
                          <span className="text-[11px] text-[#64748B]">
                            {upd.publishedAt.startsWith("1970") ? "Earlier update" : formatDateTimeIst(upd.publishedAt)}
                          </span>
                        </div>
                        <p className="text-sm leading-relaxed text-[#0F172A] whitespace-pre-wrap">{upd.description}</p>
                        {upd.nextSteps ? (
                          <p className="text-xs font-semibold text-[#E11D48]">Next Steps: {upd.nextSteps}</p>
                        ) : null}
                      </article>
                    ))}
                  </div>
                )}
              </section>
            </div>
          ) : null}

          {/* DOCUMENTS TAB */}
          {activeTab === "documents" ? (
            <div className="space-y-6">
              {!closed ? (
                <section className="rounded-2xl border border-[#E2E8F0] bg-white p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h2 className="text-base font-extrabold text-[#0F172A]">Upload Case Document</h2>
                      <p className="text-xs text-[#64748B]">
                        New lawyer uploads default to Private Lawyer Document unless explicitly shared with the client.
                      </p>
                    </div>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <label className="grid gap-1 text-xs font-bold text-[#0F172A]">
                      Document Visibility
                      <select
                        value={docVisibility}
                        onChange={(e) =>
                          setDocVisibility(e.target.value as "LAWYER_INTERNAL" | "SHARED_CLIENT_DOCUMENT")
                        }
                        className="h-10 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 text-xs font-semibold"
                      >
                        <option value="LAWYER_INTERNAL">Private Lawyer Document (Lawyer Only)</option>
                        <option value="SHARED_CLIENT_DOCUMENT">Shared with Client</option>
                      </select>
                    </label>

                    <label className="grid gap-1 text-xs font-bold text-[#0F172A]">
                      Document Label / Description (Optional)
                      <input
                        type="text"
                        value={docDescription}
                        onChange={(e) => setDocDescription(e.target.value)}
                        placeholder="e.g. Draft Petition or Hearing Memo"
                        className="h-10 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 text-xs"
                      />
                    </label>
                  </div>

                  <label
                    onDragOver={(e) => {
                      e.preventDefault();
                      setDragActive(true);
                    }}
                    onDragLeave={() => setDragActive(false)}
                    onDrop={(e) => {
                      e.preventDefault();
                      setDragActive(false);
                      const file = e.dataTransfer.files?.[0];
                      if (file) void handleDocumentUpload(file);
                    }}
                    className={`flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed p-6 text-center transition ${
                      dragActive
                        ? "border-[#F43F5E] bg-[#FFF1F2]/60"
                        : "border-[#E2E8F0] bg-[#F8FAFC] hover:border-[#F43F5E]"
                    }`}
                  >
                    <Upload className="h-6 w-6 text-[#F43F5E]" />
                    <p className="mt-2 text-xs font-bold text-[#0F172A]">
                      {uploadingDoc ? "Uploading document..." : "Drag & drop PDF, PNG, or JPEG here, or click to select"}
                    </p>
                    <p className="mt-0.5 text-[11px] text-[#64748B]">
                      Selected visibility:{" "}
                      <strong>
                        {docVisibility === "LAWYER_INTERNAL" ? "Private Lawyer Document" : "Shared with Client"}
                      </strong>
                    </p>
                    <input
                      type="file"
                      className="hidden"
                      accept=".pdf,.png,.jpg,.jpeg,application/pdf,image/png,image/jpeg"
                      disabled={uploadingDoc}
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) void handleDocumentUpload(file);
                        e.target.value = "";
                      }}
                    />
                  </label>
                </section>
              ) : null}

              <section className="rounded-2xl border border-[#E2E8F0] bg-white p-5 space-y-4">
                <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-3">
                  <h3 className="text-sm font-extrabold text-[#0F172A]">Attached Case Documents</h3>
                  <span className="text-xs font-semibold text-[#64748B]">
                    {matter.documents.length} total document{matter.documents.length === 1 ? "" : "s"}
                  </span>
                </div>

                {matter.documents.length === 0 ? (
                  <p className="py-6 text-center text-xs text-[#64748B]">No documents attached to this legal matter yet.</p>
                ) : (
                  <div className="divide-y divide-[#E2E8F0]">
                    {matter.documents.map((doc) => {
                      const isPrivate = isPrivateLawyerDocCategory(doc.category);
                      const isClientSubmitted = doc.category === "CLIENT_SUBMITTED" || doc.uploadedBy === matter.clientUser.id;
                      return (
                        <div
                          key={doc.id}
                          className="flex flex-col gap-3 py-3.5 sm:flex-row sm:items-center sm:justify-between"
                        >
                          <div className="flex min-w-0 items-start gap-3">
                            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-[#0F172A]">
                              <FileText className="h-4 w-4 text-[#F43F5E]" />
                            </span>
                            <div className="min-w-0 space-y-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <p className="truncate text-sm font-bold text-[#0F172A]">{doc.file.fileName}</p>
                                {isPrivate ? (
                                  <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-[#0F172A]">
                                    <Lock className="h-2.5 w-2.5" />
                                    <span>Private Lawyer Document</span>
                                  </span>
                                ) : isClientSubmitted ? (
                                  <span className="inline-flex items-center gap-1 rounded-full border border-blue-200 bg-blue-50 px-2 py-0.5 text-[10px] font-bold text-[#2563EB]">
                                    <User className="h-2.5 w-2.5" />
                                    <span>Submitted by Client</span>
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-[#ECFDF5] px-2 py-0.5 text-[10px] font-bold text-[#059669]">
                                    <Eye className="h-2.5 w-2.5" />
                                    <span>Shared with Client</span>
                                  </span>
                                )}
                              </div>
                              <p className="text-xs text-[#64748B]">
                                {doc.file.mimeType} · {formatBytes(doc.file.sizeBytes)} · Uploaded{" "}
                                {formatDateTimeIst(doc.createdAtIso)}
                              </p>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-2 shrink-0">
                            {isPrivate && !closed ? (
                              <button
                                type="button"
                                disabled={sharingDocId === doc.id}
                                onClick={() => void handleShareDocument(doc.id)}
                                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#FECDD3] bg-[#FFF1F2] px-3 text-xs font-bold text-[#E11D48] hover:bg-[#FFE4E6] disabled:opacity-50"
                              >
                                <Share2 className="h-3.5 w-3.5" />
                                <span>{sharingDocId === doc.id ? "Sharing..." : "Share with Client"}</span>
                              </button>
                            ) : null}
                            <a
                              href={`/api/files/${doc.fileId}`}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-white px-3 text-xs font-bold text-[#0F172A] hover:border-[#F43F5E]"
                            >
                              <Download className="h-3.5 w-3.5" />
                              <span>Preview / Open</span>
                            </a>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            </div>
          ) : null}

          {/* PRIVATE NOTES TAB */}
          {activeTab === "notes" ? (
            <section className="rounded-2xl border border-[#E2E8F0] bg-white p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E8F0] pb-3">
                <div>
                  <h2 className="text-base font-extrabold text-[#0F172A]">Confidential Work Notes</h2>
                  <p className="text-xs text-[#64748B]">
                    Internal chamber strategy and preparation notes. Excluded from all member-facing pages and APIs.
                  </p>
                </div>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-100 px-3 py-1 text-xs font-bold text-[#0F172A]">
                  <Lock className="h-3.5 w-3.5 text-[#F43F5E]" />
                  <span>Private Lawyer Notes — Not Visible to Client</span>
                </span>
              </div>

              <textarea
                rows={8}
                disabled={closed}
                value={privateNotes}
                onChange={(e) => setPrivateNotes(e.target.value)}
                placeholder="Record confidential legal observations, evidence strategy, or internal reminders..."
                className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 text-sm leading-relaxed text-[#0F172A] focus:border-[#F43F5E] focus:bg-white focus:outline-none disabled:opacity-70"
              />

              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs text-[#64748B]">
                  {notesLastSaved ? `Last saved: ${notesLastSaved}` : `Updated: ${formatDateTimeIst(matter.updatedAtIso)}`}
                </p>
                {!closed ? (
                  <button
                    type="button"
                    disabled={savingNotes}
                    onClick={() => void handleSavePrivateNotes()}
                    className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#0F172A] px-5 text-xs font-bold text-white hover:bg-slate-800 disabled:opacity-60"
                  >
                    {savingNotes ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                    <span>{savingNotes ? "Saving..." : "Save Private Notes"}</span>
                  </button>
                ) : null}
              </div>
            </section>
          ) : null}

          {/* CONFLICT SCREENING TAB */}
          {activeTab === "conflict" ? (
            <section className="rounded-2xl border border-[#E2E8F0] bg-white p-5 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E8F0] pb-3">
                <div>
                  <h2 className="text-base font-extrabold text-[#0F172A]">Practice Governance &amp; Conflict Screening</h2>
                  <p className="text-xs text-[#64748B]">
                    Conflict screening is tracked independently from the matter lifecycle status and kept private to your chambers.
                  </p>
                </div>
                <span className={`inline-flex items-center gap-1 rounded-full border px-3 py-1 text-xs font-bold ${conflictMeta.badgeClass}`}>
                  <ShieldCheck className="h-3.5 w-3.5" />
                  <span>{conflictMeta.label}</span>
                </span>
              </div>

              {matter.opposingParty ? (
                <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900">
                  <p className="font-bold">Specified Opposing Party</p>
                  <p className="mt-0.5 text-sm font-semibold">{matter.opposingParty}</p>
                </div>
              ) : null}

              <div className="space-y-2">
                <p className="text-xs font-bold text-[#0F172A]">Conflict Clearance Decision</p>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                  {[
                    { value: "CLEARED", label: "Cleared", icon: ShieldCheck },
                    { value: "POTENTIAL_CONFLICT", label: "Review Required", icon: AlertTriangle },
                    { value: "FLAGGED", label: "Conflict Identified", icon: ShieldAlert },
                  ].map((opt) => {
                    const Icon = opt.icon;
                    const active = conflictStatus === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        disabled={closed}
                        onClick={() => setConflictStatus(opt.value)}
                        className={`flex h-11 items-center justify-center gap-2 rounded-xl border text-xs font-bold transition ${
                          active
                            ? "border-[#F43F5E] bg-[#FFF1F2] text-[#E11D48]"
                            : "border-[#E2E8F0] bg-white text-[#0F172A] hover:bg-[#F8FAFC]"
                        } disabled:opacity-60`}
                      >
                        <Icon className="h-4 w-4" />
                        <span>{opt.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#0F172A] mb-1.5">
                  Conflict Screening Notes (Internal Only)
                </label>
                <textarea
                  rows={4}
                  disabled={closed}
                  value={conflictNotes}
                  onChange={(e) => setConflictNotes(e.target.value)}
                  placeholder="Record conflict screening rationale or adverse party review details..."
                  className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 text-sm text-[#0F172A] focus:border-[#F43F5E] focus:bg-white focus:outline-none disabled:opacity-70"
                />
              </div>

              {!closed ? (
                <div className="flex justify-end">
                  <button
                    type="button"
                    disabled={savingConflict}
                    onClick={() => void handleSaveConflict()}
                    className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#0F172A] px-5 text-xs font-bold text-white hover:bg-slate-800 disabled:opacity-60"
                  >
                    {savingConflict ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                    <span>Save Screening Decision</span>
                  </button>
                </div>
              ) : null}
            </section>
          ) : null}

          {/* ACTIVITY HISTORY TAB */}
          {activeTab === "activity" ? (
            <section className="rounded-2xl border border-[#E2E8F0] bg-white p-5 space-y-4">
              <div className="border-b border-[#E2E8F0] pb-3">
                <h2 className="text-base font-extrabold text-[#0F172A]">Case Activity Timeline</h2>
                <p className="text-xs text-[#64748B]">
                  Chronological record of case milestones, status changes, published updates, and document activity.
                </p>
              </div>
              <ol className="divide-y divide-[#E2E8F0]">
                {timelineEvents.map((ev) => (
                  <li key={ev.id} className="flex items-start justify-between gap-4 py-3.5">
                    <div className="flex items-start gap-3">
                      <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-[#FFF1F2] text-[#F43F5E]">
                        <Clock className="h-4 w-4" />
                      </span>
                      <div className="space-y-0.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="text-sm font-bold text-[#0F172A]">{ev.title}</p>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                              ev.clientVisible
                                ? "bg-emerald-50 text-[#059669]"
                                : "bg-slate-100 text-[#64748B]"
                            }`}
                          >
                            {ev.clientVisible ? "Client Visible" : "Internal"}
                          </span>
                        </div>
                        {ev.description ? <p className="text-xs text-[#64748B]">{ev.description}</p> : null}
                        <p className="text-[11px] text-[#64748B]">By {ev.actorName}</p>
                      </div>
                    </div>
                    <span className="shrink-0 text-[11px] font-medium text-[#64748B]">
                      {formatDateTimeIst(ev.createdAt)}
                    </span>
                  </li>
                ))}
              </ol>
            </section>
          ) : null}
        </div>

        {/* RIGHT CONTEXTUAL SIDEBAR (~30%) */}
        <aside className="space-y-5">
          {/* Participants */}
          <section className="rounded-2xl border border-[#E2E8F0] bg-white p-5 space-y-4">
            <h2 className="text-xs font-extrabold uppercase tracking-wider text-[#64748B]">Matter Participants</h2>

            <div className="flex items-center gap-3">
              {matter.lawyerUser.avatarFileId ? (
                <img
                  src={`/api/files/${matter.lawyerUser.avatarFileId}`}
                  alt={lawyerName}
                  className="h-11 w-11 shrink-0 rounded-xl border border-[#E2E8F0] object-cover"
                />
              ) : (
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-[#0F172A] text-xs font-extrabold text-white">
                  {initialsOf(lawyerName)}
                </span>
              )}
              <div className="min-w-0">
                <p className="text-[10px] font-bold uppercase tracking-wider text-[#64748B]">Assigned Advocate</p>
                <p className="truncate text-sm font-bold text-[#0F172A]">{lawyerName}</p>
                <p className="truncate text-xs text-[#E11D48]">{matter.category}</p>
              </div>
            </div>

            <div className="border-t border-[#E2E8F0] pt-3 flex items-start gap-3">
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-[#FFF1F2] text-xs font-extrabold text-[#E11D48]">
                {initialsOf(matter.clientUser.name)}
              </span>
              <div className="min-w-0 space-y-0.5">
                <p className="text-[10px] font-bold uppercase tracking-wider text-[#64748B]">Client</p>
                <p className="truncate text-sm font-bold text-[#0F172A]">{matter.clientUser.name}</p>
                <p className="truncate text-xs text-[#64748B]">{matter.clientUser.email}</p>
                {matter.clientUser.phone ? <p className="text-xs text-[#64748B]">{matter.clientUser.phone}</p> : null}
              </div>
            </div>

            <Link
              href={`/lawyer/dashboard/messages?with=${matter.clientUser.id}`}
              className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-[#F43F5E] px-4 text-xs font-bold text-white transition hover:bg-[#E11D48]"
            >
              <MessageSquare className="h-4 w-4" />
              <span>Open Confidential Chat</span>
            </Link>
          </section>

          {/* Related Consultation & Case Summary */}
          <section className="rounded-2xl border border-[#E2E8F0] bg-white p-5 space-y-3 text-xs">
            <h2 className="text-xs font-extrabold uppercase tracking-wider text-[#64748B]">
              Case &amp; Consultation Summary
            </h2>
            {matter.booking ? (
              <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 space-y-1.5">
                <p className="flex items-center gap-1.5 font-bold text-[#0F172A]">
                  <Calendar className="h-3.5 w-3.5 text-[#F43F5E]" />
                  <span>{formatDateTimeIst(matter.booking.startsAtIso)}</span>
                </p>
                <p className="text-[#64748B]">
                  Mode: <strong className="text-[#0F172A]">{matter.booking.mode || "ONLINE"}</strong> · Status:{" "}
                  <strong className="text-[#0F172A]">{matter.booking.status}</strong>
                </p>
              </div>
            ) : null}
            <div className="space-y-1.5 pt-1 text-[#64748B]">
              <p>
                Updates Published: <strong className="text-[#0F172A]">{parsedShared.updates.length}</strong>
              </p>
              <p>
                Shared Documents: <strong className="text-[#0F172A]">{sharedDocuments.length}</strong>
              </p>
            </div>
            {!closed ? (
              <div className="pt-2 border-t border-[#E2E8F0] flex flex-col gap-2">
                <button
                  type="button"
                  onClick={() => setActiveTab("updates")}
                  className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-white px-3 text-xs font-bold text-[#0F172A] hover:border-[#F43F5E]"
                >
                  <Megaphone className="h-3.5 w-3.5 text-[#F43F5E]" />
                  <span>Publish Client Update</span>
                </button>
                <button
                  type="button"
                  onClick={() => setCloseModalOpen(true)}
                  className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-xl border border-[#FECDD3] bg-[#FFF1F2] px-3 text-xs font-bold text-[#E11D48] hover:bg-[#FFE4E6]"
                >
                  <Scale className="h-3.5 w-3.5" />
                  <span>Close Legal Matter</span>
                </button>
              </div>
            ) : null}
          </section>
        </aside>
      </div>

      {/* UPDATE MATTER STATUS MODAL */}
      {statusModalOpen && typeof document !== "undefined"
        ? createPortal(
            <div
              role="presentation"
              onClick={(e) => {
                if (e.target === e.currentTarget && !savingStatus) setStatusModalOpen(false);
              }}
              style={{ backgroundColor: "rgba(15, 23, 42, 0.45)" }}
              className="fixed inset-0 z-50 flex items-center justify-center p-4 backdrop-blur-[2px]"
            >
              <div
                role="dialog"
                aria-modal="true"
                aria-labelledby="update-status-modal-title"
                className="flex max-h-[88dvh] w-full max-w-[440px] flex-col overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white shadow-2xl"
              >
                <div className="flex items-start justify-between gap-3 border-b border-[#E2E8F0] px-5 py-4">
                  <div>
                    <h2 id="update-status-modal-title" className="text-base font-extrabold text-[#0F172A]">
                      Update Matter Status
                    </h2>
                    <p className="mt-0.5 text-xs text-[#64748B]">
                      {matter.matterNumber} · {matter.title}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={savingStatus}
                    onClick={() => setStatusModalOpen(false)}
                    aria-label="Close modal"
                    className="rounded-lg p-1.5 text-[#64748B] hover:bg-[#F8FAFC] disabled:opacity-50"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <form onSubmit={(e) => void handleUpdateStatus(e)} className="space-y-4 p-5">
                  <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2.5">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
                      Current Matter Status
                    </p>
                    <div className="mt-1.5">
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-bold ${statusMeta.badgeClass}`}
                      >
                        <span>{statusMeta.label}</span>
                      </span>
                    </div>
                  </div>

                  <div>
                    <label htmlFor="select-new-matter-status" className="mb-1.5 block text-xs font-bold text-[#0F172A]">
                      Select New Status
                    </label>
                    <select
                      id="select-new-matter-status"
                      value={pendingStatus}
                      onChange={(e) => setPendingStatus(e.target.value)}
                      className="h-10 w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 text-xs font-semibold text-[#0F172A] focus:border-[#F43F5E] focus:bg-white focus:outline-none"
                    >
                      <option value="INTAKE">Case Opened (Intake)</option>
                      <option value="CONFLICT_REVIEW">Under Review</option>
                      <option value="ACTIVE">In Progress (Active Counsel)</option>
                      <option value="AWAITING_CLIENT">Awaiting Client Information</option>
                      <option value="ON_HOLD">On Hold</option>
                      <option value="COMPLETED">Resolved (Counsel Concluded)</option>
                    </select>
                  </div>

                  <div className="flex items-center justify-end gap-2 border-t border-[#E2E8F0] pt-4">
                    <button
                      type="button"
                      disabled={savingStatus}
                      onClick={() => setStatusModalOpen(false)}
                      className="h-9 rounded-xl border border-[#E2E8F0] bg-white px-4 text-xs font-bold text-[#0F172A] hover:bg-[#F8FAFC] disabled:opacity-50"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={savingStatus || pendingStatus === matter.status}
                      className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#F43F5E] px-4 text-xs font-bold text-white shadow-xs transition hover:bg-[#E11D48] disabled:opacity-50"
                    >
                      {savingStatus ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
                      <span>{savingStatus ? "Saving..." : "Save Changes"}</span>
                    </button>
                  </div>
                </form>
              </div>
            </div>,
            document.body,
          )
        : null}

      {/* STATUS UPDATE SUCCESS POPUP */}
      {statusSuccessModal && typeof document !== "undefined"
        ? createPortal(
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="status-success-title"
              style={{ backgroundColor: "rgba(15, 23, 42, 0.45)" }}
              className="fixed inset-0 z-50 flex items-center justify-center p-4 backdrop-blur-[2px]"
            >
              <div className="w-full max-w-sm rounded-2xl border border-emerald-200 bg-white p-6 text-center shadow-2xl">
                <span className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-[#ECFDF5] text-[#059669]">
                  <CheckCircle2 className="h-7 w-7" />
                </span>
                <h2 id="status-success-title" className="mt-3 text-lg font-extrabold text-[#0F172A]">
                  Matter Status Updated Successfully
                </h2>
                <p className="mt-1 text-xs text-[#64748B]">
                  Case {matter.matterNumber} is now marked as{" "}
                  <strong className="text-[#0F172A]">{updatedStatusLabel || statusMeta.label}</strong>.
                </p>
                <button
                  type="button"
                  onClick={() => setStatusSuccessModal(false)}
                  className="mt-5 h-10 w-full rounded-xl bg-[#059669] px-4 text-xs font-bold text-white transition hover:bg-[#047857]"
                >
                  Done
                </button>
              </div>
            </div>,
            document.body,
          )
        : null}

      {/* CLOSE LEGAL MATTER MODAL */}
      {closeModalOpen && typeof document !== "undefined"
        ? createPortal(
            <div
              role="presentation"
              onClick={(e) => {
                if (e.target === e.currentTarget && !closingCase) setCloseModalOpen(false);
              }}
              style={{ backgroundColor: "rgba(15, 23, 42, 0.45)" }}
              className="fixed inset-0 z-50 flex items-center justify-center p-4 backdrop-blur-[2px]"
            >
              <div
                role="dialog"
                aria-modal="true"
                aria-labelledby="close-matter-modal-title"
                className="flex max-h-[88dvh] w-full max-w-[560px] flex-col overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white shadow-2xl"
              >
                <div className="flex items-start justify-between gap-3 border-b border-[#E2E8F0] px-6 py-4">
                  <div>
                    <h2 id="close-matter-modal-title" className="text-base font-extrabold text-[#0F172A]">
                      Close Legal Matter
                    </h2>
                    <p className="mt-0.5 text-xs text-[#64748B]">
                      Closing {matter.matterNumber} retains the full case history and sends the closure summary to{" "}
                      {matter.clientUser.name}.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setCloseModalOpen(false)}
                    aria-label="Close modal"
                    className="rounded-lg p-1.5 text-[#64748B] hover:bg-[#F8FAFC]"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <form onSubmit={(e) => void handleConfirmCloseCase(e)} className="flex-1 overflow-y-auto p-6 space-y-4">
                  <div>
                    <label className="block text-xs font-bold text-[#0F172A] mb-1">Closure Reason</label>
                    <select
                      value={closeReason}
                      onChange={(e) => setCloseReason(e.target.value)}
                      className="h-10 w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 text-xs font-semibold text-[#0F172A]"
                    >
                      {CLOSURE_REASONS.map((reason) => (
                        <option key={reason} value={reason}>
                          {reason}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#0F172A] mb-1">
                      Final Case Summary (Internal &amp; Archive Record)
                    </label>
                    <textarea
                      rows={3}
                      required
                      value={finalSummary}
                      onChange={(e) => setFinalSummary(e.target.value)}
                      placeholder="Summarize the legal outcome or closure resolution..."
                      className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-sm text-[#0F172A] focus:border-[#F43F5E] focus:bg-white focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#0F172A] mb-1">
                      Member-Visible Closure Message
                    </label>
                    <textarea
                      rows={3}
                      required
                      value={memberMessage}
                      onChange={(e) => setMemberMessage(e.target.value)}
                      placeholder="Clear, supportive closure note shown to the member..."
                      className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-sm text-[#0F172A] focus:border-[#F43F5E] focus:bg-white focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#0F172A] mb-1">
                      Recommended Next Steps (Optional)
                    </label>
                    <input
                      type="text"
                      value={closureNextSteps}
                      onChange={(e) => setClosureNextSteps(e.target.value)}
                      placeholder="e.g. Book a follow-up consultation if further notices are received."
                      className="h-10 w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 text-sm text-[#0F172A]"
                    />
                  </div>

                  <div className="flex justify-end gap-2 border-t border-[#E2E8F0] pt-4">
                    <button
                      type="button"
                      disabled={closingCase}
                      onClick={() => setCloseModalOpen(false)}
                      className="h-10 rounded-xl border border-[#E2E8F0] bg-white px-4 text-xs font-bold text-[#0F172A]"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={closingCase}
                      className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#F43F5E] px-5 text-xs font-bold text-white hover:bg-[#E11D48] disabled:opacity-60"
                    >
                      {closingCase ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                      <span>{closingCase ? "Closing Case..." : "Confirm Case Closure"}</span>
                    </button>
                  </div>
                </form>
              </div>
            </div>,
            document.body,
          )
        : null}

      {/* CLOSURE SUCCESS POPUP */}
      {closedSuccessModal && typeof document !== "undefined"
        ? createPortal(
            <div
              role="dialog"
              aria-modal="true"
              style={{ backgroundColor: "rgba(15, 23, 42, 0.45)" }}
              className="fixed inset-0 z-50 flex items-center justify-center p-4 backdrop-blur-[2px]"
            >
              <div className="w-full max-w-sm rounded-2xl border border-emerald-200 bg-white p-6 text-center shadow-2xl">
                <span className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-[#ECFDF5] text-[#059669]">
                  <CheckCircle2 className="h-7 w-7" />
                </span>
                <h2 className="mt-3 text-lg font-extrabold text-[#0F172A]">Legal Matter Closed Successfully</h2>
                <p className="mt-1 text-xs text-[#64748B]">
                  Case {matter.matterNumber} has been closed and {matter.clientUser.name} has been notified.
                </p>
                <button
                  type="button"
                  onClick={() => setClosedSuccessModal(false)}
                  className="mt-5 h-10 w-full rounded-xl bg-[#059669] px-4 text-xs font-bold text-white hover:bg-[#047857]"
                >
                  Done
                </button>
              </div>
            </div>,
            document.body,
          )
        : null}
    </div>
  );
}

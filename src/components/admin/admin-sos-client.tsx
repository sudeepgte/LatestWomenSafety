"use client";

import { useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  ExternalLink,
  FileAudio,
  FileVideo,
  MapPin,
  RefreshCw,
  ShieldAlert,
  UserCheck,
} from "lucide-react";
import { api } from "@/lib/api-client";
import { useToasts } from "@/components/ui/toast";

export type AdminSosSessionSummary = {
  id: string;
  status: string;
  latitude: number | null;
  longitude: number | null;
  accuracy: number | null;
  locationAvailable: boolean;
  mapsLink: string | null;
  lastLocationAt: string | Date | null;
  activatedAt: string | Date;
  endedAt: string | Date | null;
  endedBy: string | null;
  endReason: string | null;
  isActive: boolean;
  isStaleLocation: boolean;
  isTest: boolean;
  user: { id: string; name: string; email: string; phone: string | null };
  contactAlerts: Array<{
    id: string;
    contactName: string;
    contactPhone: string;
    relation: string | null;
    channel: string;
    deliveryStatus: string;
    responseStatus: string;
    notifiedAt: string | Date;
    respondedAt: string | Date | null;
  }>;
  evidence: Array<{ id: string; fileId: string; kind: string; createdAt: string | Date }>;
  _count: { locations: number };
};

type AdminSosDetail = AdminSosSessionSummary & {
  locations: Array<{
    id: string;
    latitude: number;
    longitude: number;
    accuracy: number | null;
    recordedAt: string | Date;
    isOfflineSync: boolean;
  }>;
  statusHistory: Array<{
    id: string;
    fromStatus: string | null;
    toStatus: string;
    actorId: string | null;
    reason: string | null;
    createdAt: string | Date;
  }>;
};

function fmtDate(raw: string | Date | null | undefined) {
  if (!raw) return "—";
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return String(raw);
  return d.toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" });
}

function statusTone(status: string) {
  switch (status) {
    case "ACTIVE":
    case "ESCALATED":
      return "border-red-200 bg-red-50 text-red-700";
    case "ACCEPTED":
      return "border-emerald-200 bg-emerald-50 text-emerald-700";
    case "RESOLVED":
      return "border-sky-200 bg-sky-50 text-sky-700";
    default:
      return "border-slate-200 bg-slate-100 text-slate-700";
  }
}

export function AdminSosClient({ initialSessions }: { initialSessions: AdminSosSessionSummary[] }) {
  const { push } = useToasts();
  const [sessions, setSessions] = useState<AdminSosSessionSummary[]>(initialSessions);
  const [filter, setFilter] = useState<"ALL" | "OPEN" | "CANCELLED" | "RESOLVED">("ALL");
  const [selected, setSelected] = useState<AdminSosDetail | null>(null);
  const [loadingList, setLoadingList] = useState(false);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [resolveReason, setResolveReason] = useState("");
  const [resolving, setResolving] = useState(false);

  async function refreshList(nextFilter = filter) {
    setLoadingList(true);
    try {
      const res = await api<{ sessions: AdminSosSessionSummary[] }>(
        `/api/admin/sos?status=${encodeURIComponent(nextFilter)}`,
      );
      setSessions(res.sessions || []);
    } catch (e) {
      push(e instanceof Error ? e.message : "Could not load SOS sessions.", "err");
    } finally {
      setLoadingList(false);
    }
  }

  async function openDetail(id: string) {
    setLoadingDetail(true);
    try {
      const detail = await api<AdminSosDetail>(`/api/admin/sos/${id}`);
      setSelected(detail);
      setResolveReason("");
    } catch (e) {
      push(e instanceof Error ? e.message : "Could not load SOS details.", "err");
    } finally {
      setLoadingDetail(false);
    }
  }

  async function handleResolve() {
    if (!selected) return;
    if (resolveReason.trim().length < 5) {
      push("Enter a resolution reason of at least 5 characters.", "err");
      return;
    }
    setResolving(true);
    try {
      await api(`/api/admin/sos/${selected.id}/resolve`, {
        method: "POST",
        body: JSON.stringify({ reason: resolveReason.trim() }),
      });
      push("Incident marked as resolved and audit-logged.", "ok");
      await Promise.all([refreshList(), openDetail(selected.id)]);
    } catch (e) {
      push(e instanceof Error ? e.message : "Could not resolve SOS session.", "err");
    } finally {
      setResolving(false);
    }
  }

  const openCount = sessions.filter((s) => s.isActive).length;
  const staleCount = sessions.filter((s) => s.isStaleLocation).length;
  const evidenceTotal = sessions.reduce((acc, s) => acc + s.evidence.length, 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-[#F43F5E]">Safety Operations</p>
          <h1 className="text-2xl font-extrabold tracking-tight text-[#0F172A]">
            SOS Incident Monitoring
          </h1>
          <p className="mt-1 text-sm text-[#64748B]">
            Audit-logged view of member SOS sessions, location freshness, contact alert delivery, and evidence files.
          </p>
        </div>
        <button
          type="button"
          onClick={() => refreshList()}
          disabled={loadingList}
          className="inline-flex items-center gap-2 rounded-xl border border-[#E2E8F0] bg-white px-4 py-2 text-xs font-bold text-[#0F172A] hover:border-[#FECDD3] hover:bg-[#FFF1F2] transition"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loadingList ? "animate-spin" : ""}`} />
          Refresh
        </button>
      </div>

      {/* Honest Scope Banner */}
      <div className="rounded-2xl border border-[#FECDD3] bg-[#FFF1F2] px-4 py-3 text-xs text-[#9F1239]">
        <strong className="font-bold">Operational notice:</strong> This console displays persisted SOS session records and audited evidence access. It does not automatically dispatch public emergency services (100/112) or provide 24/7 live call-center monitoring.
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#64748B]">Open / Active SOS</span>
            <ShieldAlert className="h-4 w-4 text-[#F43F5E]" />
          </div>
          <p className="mt-2 text-2xl font-black text-[#0F172A]">{openCount}</p>
        </div>
        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#64748B]">Stale Location (&gt;2m)</span>
            <AlertTriangle className="h-4 w-4 text-amber-600" />
          </div>
          <p className="mt-2 text-2xl font-black text-[#0F172A]">{staleCount}</p>
        </div>
        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#64748B]">Displayed Incidents</span>
            <Clock className="h-4 w-4 text-[#64748B]" />
          </div>
          <p className="mt-2 text-2xl font-black text-[#0F172A]">{sessions.length}</p>
        </div>
        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#64748B]">Evidence Attachments</span>
            <FileVideo className="h-4 w-4 text-[#64748B]" />
          </div>
          <p className="mt-2 text-2xl font-black text-[#0F172A]">{evidenceTotal}</p>
        </div>
      </div>

      {/* Filter Pills */}
      <div className="flex flex-wrap gap-2">
        {(["ALL", "OPEN", "CANCELLED", "RESOLVED"] as const).map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => {
              setFilter(tab);
              refreshList(tab);
            }}
            className={`rounded-xl px-3.5 py-1.5 text-xs font-bold transition ${
              filter === tab
                ? "bg-[#F43F5E] text-white"
                : "border border-[#E2E8F0] bg-white text-[#334155] hover:bg-slate-50"
            }`}
          >
            {tab === "ALL" ? "All Incidents" : tab === "OPEN" ? "Open / Active" : tab === "CANCELLED" ? "User Cancelled" : "Admin Resolved"}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Session List */}
        <div className="space-y-3 lg:col-span-6">
          {sessions.length === 0 ? (
            <div className="rounded-2xl border border-[#E2E8F0] bg-white p-8 text-center text-sm text-[#64748B]">
              No SOS sessions match this filter.
            </div>
          ) : (
            sessions.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => openDetail(s.id)}
                className={`w-full rounded-2xl border bg-white p-4 text-left transition hover:border-[#FECDD3] ${
                  selected?.id === s.id ? "border-[#F43F5E] ring-2 ring-[#FFE4E6]" : "border-[#E2E8F0]"
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="truncate text-sm font-bold text-[#0F172A]">{s.user.name}</p>
                      {s.isTest ? (
                        <span className="rounded-md bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-800">
                          QA TEST
                        </span>
                      ) : null}
                    </div>
                    <p className="truncate text-xs text-[#64748B]">
                      {s.user.email} {s.user.phone ? `· ${s.user.phone}` : ""}
                    </p>
                  </div>
                  <span className={`shrink-0 rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${statusTone(s.status)}`}>
                    {s.status}
                  </span>
                </div>

                <div className="mt-3 flex flex-wrap items-center gap-3 text-xs text-[#475569]">
                  <span>Activated: {fmtDate(s.activatedAt)}</span>
                  <span>·</span>
                  <span>{s._count.locations} GPS pts</span>
                  <span>·</span>
                  <span>{s.contactAlerts.length} contacts</span>
                  {s.isStaleLocation ? (
                    <span className="rounded-md bg-amber-50 px-2 py-0.5 text-[11px] font-bold text-amber-700 border border-amber-200">
                      Stale GPS
                    </span>
                  ) : null}
                </div>
              </button>
            ))
          )}
        </div>

        {/* Detail Panel */}
        <div className="lg:col-span-6">
          {loadingDetail ? (
            <div className="rounded-2xl border border-[#E2E8F0] bg-white p-8 text-center text-sm text-[#64748B]">
              Loading incident dossier…
            </div>
          ) : !selected ? (
            <div className="rounded-2xl border border-dashed border-[#CBD5E1] bg-white p-8 text-center text-sm text-[#64748B]">
              Select an SOS session on the left to inspect location history, contact delivery outcomes, and evidence.
            </div>
          ) : (
            <div className="space-y-4 rounded-2xl border border-[#E2E8F0] bg-white p-5">
              <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-4">
                <div>
                  <h2 className="text-base font-extrabold text-[#0F172A]">{selected.user.name}</h2>
                  <p className="text-xs text-[#64748B]">Session ID: {selected.id}</p>
                </div>
                <span className={`rounded-full border px-2.5 py-0.5 text-xs font-bold ${statusTone(selected.status)}`}>
                  {selected.status}
                </span>
              </div>

              {/* Location */}
              <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 font-bold text-[#0F172A]">
                    <MapPin className="h-3.5 w-3.5 text-[#F43F5E]" />
                    Last Location
                  </span>
                  {selected.isStaleLocation ? (
                    <span className="rounded bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                      STALE (&gt;2 min)
                    </span>
                  ) : selected.locationAvailable ? (
                    <span className="rounded bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                      RECEIVED
                    </span>
                  ) : (
                    <span className="rounded bg-slate-200 px-2 py-0.5 text-[10px] font-bold text-slate-700">
                      UNAVAILABLE
                    </span>
                  )}
                </div>
                {selected.locationAvailable && selected.latitude != null && selected.longitude != null ? (
                  <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono text-[#334155]">
                      {selected.latitude.toFixed(6)}, {selected.longitude.toFixed(6)} (at {fmtDate(selected.lastLocationAt)})
                    </span>
                    {selected.mapsLink ? (
                      <a
                        href={selected.mapsLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-bold text-[#E11D48] hover:underline"
                      >
                        Open Map <ExternalLink className="h-3 w-3" />
                      </a>
                    ) : null}
                  </div>
                ) : (
                  <p className="mt-1.5 text-[#64748B]">No verified GPS coordinates were received for this session.</p>
                )}
              </div>

              {/* Contact Alert Outcomes */}
              <div>
                <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-[#64748B]">
                  Contact Notification Outcomes
                </h3>
                {selected.contactAlerts.length === 0 ? (
                  <p className="text-xs text-[#64748B]">No trusted contacts were configured.</p>
                ) : (
                  <div className="space-y-2">
                    {selected.contactAlerts.map((c) => (
                      <div key={c.id} className="flex items-center justify-between rounded-xl border border-[#E2E8F0] px-3 py-2 text-xs">
                        <div>
                          <p className="font-bold text-[#0F172A]">
                            {c.contactName} {c.relation ? `(${c.relation})` : ""}
                          </p>
                          <p className="text-[#64748B]">
                            {c.contactPhone} · Channel: {c.channel} · Delivery: {c.deliveryStatus}
                          </p>
                        </div>
                        <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 text-[10px] font-bold text-[#334155]">
                          <UserCheck className="h-3 w-3" /> {c.responseStatus}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Evidence */}
              <div>
                <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-[#64748B]">
                  Private Evidence ({selected.evidence.length})
                </h3>
                {selected.evidence.length === 0 ? (
                  <p className="text-xs text-[#64748B]">No audio/video evidence uploaded.</p>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {selected.evidence.map((ev) => (
                      <a
                        key={ev.id}
                        href={`/api/files/${ev.fileId}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-xl border border-[#FECDD3] bg-[#FFF1F2] px-3 py-1.5 text-xs font-bold text-[#E11D48] hover:bg-[#FFE4E6]"
                      >
                        {ev.kind === "AUDIO" ? <FileAudio className="h-3.5 w-3.5" /> : <FileVideo className="h-3.5 w-3.5" />}
                        {ev.kind} Evidence
                      </a>
                    ))}
                  </div>
                )}
              </div>

              {/* Admin Audited Resolution */}
              {selected.isActive ? (
                <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3.5">
                  <p className="text-xs font-bold text-amber-900">Resolve Active Incident (Audit-Logged)</p>
                  <p className="mt-0.5 text-[11px] text-amber-800">
                    Admin resolution marks the incident as RESOLVED with an explicit audit trail. It does not replace user-ended safety confirmation.
                  </p>
                  <div className="mt-2.5 flex gap-2">
                    <input
                      type="text"
                      value={resolveReason}
                      onChange={(e) => setResolveReason(e.target.value)}
                      placeholder="Resolution reason (min 5 chars)…"
                      className="h-9 flex-1 rounded-xl border border-amber-300 bg-white px-3 text-xs text-[#0F172A] outline-none focus:border-[#F43F5E]"
                    />
                    <button
                      type="button"
                      onClick={handleResolve}
                      disabled={resolving}
                      className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#F43F5E] px-3.5 text-xs font-bold text-white hover:bg-[#E11D48] disabled:opacity-50"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      {resolving ? "Resolving…" : "Resolve"}
                    </button>
                  </div>
                </div>
              ) : (
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-[#475569]">
                  Ended: {fmtDate(selected.endedAt)} · By: <strong>{selected.endedBy || "USER"}</strong>
                  {selected.endReason ? ` · "${selected.endReason}"` : ""}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

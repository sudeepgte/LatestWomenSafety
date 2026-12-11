"use client";

import { useCallback, useEffect, useState } from "react";
import { api } from "@/lib/api-client";
import { useToasts } from "@/components/ui/toast";
import { CreatorAvatar } from "@/components/creator-hub/avatar";
import {
  AlertTriangle,
  Archive,
  CheckCircle2,
  EyeOff,
  FileText,
  History,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Users,
} from "lucide-react";

type AdminSection =
  | "overview"
  | "reports"
  | "content"
  | "groups"
  | "restricted"
  | "history";

export function CreatorHubAdminPanel({ section }: { section: AdminSection }) {
  const push = useToasts((s) => s.push);
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<Record<string, unknown> | unknown[] | null>(null);
  const [reason, setReason] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const endpoint =
        section === "overview"
          ? "/api/admin/creator-hub/overview"
          : section === "reports"
            ? "/api/admin/creator-hub/reports"
            : section === "content"
              ? "/api/admin/creator-hub/content"
              : section === "groups"
                ? "/api/admin/creator-hub/groups"
                : section === "restricted"
                  ? "/api/admin/creator-hub/restricted"
                  : "/api/admin/creator-hub/history";
      const res = await api<Record<string, unknown> | unknown[]>(endpoint);
      setData(res);
    } catch (err) {
      push(err instanceof Error ? err.message : "Failed to load Creator Hub admin data.", "err");
    } finally {
      setLoading(false);
    }
  }, [section, push]);

  useEffect(() => {
    void load();
  }, [load]);

  const moderate = async (payload: {
    reportId?: string | null;
    targetType: "POST" | "REEL" | "STORY" | "COMMENT" | "MESSAGE" | "GROUP" | "MEMBER";
    targetId: string;
    targetUserId?: string | null;
    action: string;
    defaultReason: string;
  }) => {
    const finalReason = reason.trim() || payload.defaultReason;
    setBusyId(payload.reportId || payload.targetId);
    try {
      await api("/api/admin/creator-hub/moderate", {
        method: "POST",
        body: JSON.stringify({
          reportId: payload.reportId || null,
          targetType: payload.targetType,
          targetId: payload.targetId,
          targetUserId: payload.targetUserId || null,
          action: payload.action,
          reason: finalReason,
        }),
      });
      push("Moderation action applied.");
      setReason("");
      await load();
    } catch (err) {
      push(err instanceof Error ? err.message : "Failed to apply moderation action.", "err");
    } finally {
      setBusyId(null);
    }
  };

  if (loading) {
    return (
      <div className="surface p-6 text-sm text-[#64748B]">
        Loading Creator Hub moderation workspace...
      </div>
    );
  }

  if (section === "overview" && data && !Array.isArray(data)) {
    const stats = [
      { label: "Published Posts", value: Number(data.totalPosts ?? 0), icon: FileText },
      { label: "Published Reels", value: Number(data.totalReels ?? 0), icon: FileText },
      { label: "Active Stories", value: Number(data.activeStories ?? 0), icon: CheckCircle2 },
      { label: "Active Groups", value: Number(data.totalGroups ?? 0), icon: Users },
      { label: "Open Reports", value: Number(data.openReports ?? 0), icon: AlertTriangle },
      { label: "Restricted Accounts", value: Number(data.restrictedAccounts ?? 0), icon: ShieldAlert },
      { label: "Moderation Actions", value: Number(data.recentActions ?? 0), icon: History },
    ];
    return (
      <div className="space-y-6">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {stats.map((st) => {
            const Icon = st.icon;
            return (
              <div key={st.label} className="surface p-5 flex items-center justify-between">
                <div>
                  <p className="text-xs font-medium text-[#64748B]">{st.label}</p>
                  <p className="mt-1 text-2xl font-bold text-[#0F172A]">{st.value}</p>
                </div>
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#FFF1F2] text-[#E11D48]">
                  <Icon className="h-5 w-5" />
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  const rows = Array.isArray(data) ? (data as Array<Record<string, unknown>>) : [];

  return (
    <div className="space-y-4">
      <div className="surface p-4 flex flex-col sm:flex-row gap-3 sm:items-center sm:justify-between">
        <input
          type="text"
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          placeholder="Optional moderation reason (applied to next action)..."
          className="max-w-md text-xs"
        />
        <button
          type="button"
          onClick={() => void load()}
          className="inline-flex h-10 items-center justify-center rounded-xl border border-[#E2E8F0] bg-white px-4 text-xs font-semibold text-[#0F172A] hover:bg-[#F8FAFC]"
        >
          Refresh
        </button>
      </div>

      {rows.length === 0 ? (
        <div className="surface p-10 text-center text-sm text-[#64748B]">
          No records found in this moderation view.
        </div>
      ) : (
        <div className="space-y-3">
          {section === "reports" &&
            rows.map((r) => {
              const reporter = r.reporter as { name?: string; socialProfile?: { username?: string } } | undefined;
              const evidence = r.evidenceSnapshot as Record<string, unknown> | undefined;
              const targetType = String(r.targetType) as "POST" | "REEL" | "STORY" | "COMMENT" | "MESSAGE" | "GROUP" | "MEMBER";
              const targetId = String(r.targetId);
              const reportId = String(r.id);
              const targetAuthorId = r.targetAuthorId ? String(r.targetAuthorId) : null;
              const status = String(r.status);
              return (
                <article key={reportId} className="surface p-5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-full bg-[#FFF1F2] border border-[#FECDD3] px-2.5 py-0.5 text-xs font-semibold text-[#E11D48]">
                        {targetType}
                      </span>
                      <span className="rounded-full bg-amber-50 border border-amber-200 px-2.5 py-0.5 text-xs font-semibold text-amber-700">
                        {String(r.category).replaceAll("_", " ")}
                      </span>
                      <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-[#334155]">
                        {status}
                      </span>
                    </div>
                    <span className="text-xs text-[#64748B]">
                      Reported by {reporter?.name || "Member"} (@{reporter?.socialProfile?.username || "member"})
                    </span>
                  </div>
                  {r.explanation ? <p className="text-sm text-[#334155]">{String(r.explanation)}</p> : null}
                  {evidence ? (
                    <pre className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-3 text-xs text-[#334155] overflow-x-auto">
                      {JSON.stringify(evidence, null, 2)}
                    </pre>
                  ) : null}
                  {status === "OPEN" || status === "UNDER_REVIEW" ? (
                    <div className="flex flex-wrap gap-2 pt-1">
                      <button
                        type="button"
                        disabled={busyId === reportId}
                        onClick={() =>
                          void moderate({
                            reportId,
                            targetType,
                            targetId,
                            targetUserId: targetAuthorId,
                            action: "DISMISS_REPORT",
                            defaultReason: "Reviewed and dismissed as no violation.",
                          })
                        }
                        className="rounded-xl border border-[#E2E8F0] bg-white px-3 py-1.5 text-xs font-semibold text-[#334155] hover:bg-[#F8FAFC]"
                      >
                        Dismiss
                      </button>
                      {(targetType === "POST" || targetType === "REEL" || targetType === "STORY" || targetType === "COMMENT") && (
                        <button
                          type="button"
                          disabled={busyId === reportId}
                          onClick={() =>
                            void moderate({
                              reportId,
                              targetType,
                              targetId,
                              targetUserId: targetAuthorId,
                              action: "REMOVE_CONTENT",
                              defaultReason: "Content removed for violating community guidelines.",
                            })
                          }
                          className="inline-flex items-center gap-1 rounded-xl bg-red-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-700"
                        >
                          <Trash2 className="h-3.5 w-3.5" /> Remove Content
                        </button>
                      )}
                      {targetAuthorId && (
                        <button
                          type="button"
                          disabled={busyId === reportId}
                          onClick={() =>
                            void moderate({
                              reportId,
                              targetType,
                              targetId,
                              targetUserId: targetAuthorId,
                              action: "RESTRICT_CREATOR_HUB",
                              defaultReason: "Creator Hub social activity restricted pending review.",
                            })
                          }
                          className="inline-flex items-center gap-1 rounded-xl bg-[#0F172A] px-3 py-1.5 text-xs font-semibold text-white hover:opacity-90"
                        >
                          <ShieldAlert className="h-3.5 w-3.5" /> Restrict Creator Hub Access
                        </button>
                      )}
                    </div>
                  ) : null}
                </article>
              );
            })}

          {section === "content" &&
            rows.map((p) => {
              const id = String(p.id);
              const kind = String(p.kind) === "REEL" ? "REEL" : "POST";
              const status = String(p.status);
              const author = p.author as { name?: string; socialProfile?: { username?: string } } | undefined;
              return (
                <article key={id} className="surface p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-bold text-[#0F172A]">{author?.name || "Member"}</span>
                      <span className="text-[#64748B]">@{author?.socialProfile?.username}</span>
                      <span className="rounded-full bg-[#FFF1F2] px-2 py-0.5 text-[11px] font-semibold text-[#E11D48]">{kind}</span>
                      <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold">{status}</span>
                    </div>
                    <p className="text-sm text-[#334155] line-clamp-2">{String(p.caption || "(Media post)")}</p>
                  </div>
                  <div className="flex shrink-0 gap-2">
                    {status === "PUBLISHED" ? (
                      <button
                        type="button"
                        disabled={busyId === id}
                        onClick={() =>
                          void moderate({
                            targetType: kind,
                            targetId: id,
                            targetUserId: String(p.authorId),
                            action: "HIDE_CONTENT",
                            defaultReason: "Hidden by platform moderator.",
                          })
                        }
                        className="inline-flex items-center gap-1 rounded-xl border border-[#E2E8F0] bg-white px-3 py-1.5 text-xs font-semibold text-[#334155] hover:bg-[#F8FAFC]"
                      >
                        <EyeOff className="h-3.5 w-3.5" /> Hide
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={busyId === id}
                        onClick={() =>
                          void moderate({
                            targetType: kind,
                            targetId: id,
                            targetUserId: String(p.authorId),
                            action: "RESTORE_CONTENT",
                            defaultReason: "Restored by platform moderator.",
                          })
                        }
                        className="inline-flex items-center gap-1 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700"
                      >
                        <RotateCcw className="h-3.5 w-3.5" /> Restore
                      </button>
                    )}
                  </div>
                </article>
              );
            })}

          {section === "groups" &&
            rows.map((g) => {
              const id = String(g.id);
              const status = String(g.status);
              return (
                <article key={id} className="surface p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-[#0F172A]">{String(g.name)}</span>
                      <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-semibold">{String(g.privacy)}</span>
                      <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-semibold">{status}</span>
                    </div>
                    <p className="text-xs text-[#64748B]">{String(g.category)} · {String(g.memberCount)} members</p>
                  </div>
                  {status === "ACTIVE" && (
                    <button
                      type="button"
                      disabled={busyId === id}
                      onClick={() =>
                        void moderate({
                          targetType: "GROUP",
                          targetId: id,
                          targetUserId: String(g.ownerId),
                          action: "ARCHIVE_GROUP",
                          defaultReason: "Archived by platform moderator.",
                        })
                      }
                      className="inline-flex items-center gap-1 rounded-xl border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700"
                    >
                      <Archive className="h-3.5 w-3.5" /> Archive Group
                    </button>
                  )}
                </article>
              );
            })}

          {section === "restricted" &&
            rows.map((m) => {
              const userId = String(m.userId);
              return (
                <article key={userId} className="surface p-4 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <CreatorAvatar
                      src={typeof m.avatarUrl === "string" ? m.avatarUrl : null}
                      name={String(m.displayName)}
                      size="md"
                    />
                    <div className="min-w-0">
                      <p className="font-bold text-[#0F172A] truncate">{String(m.displayName)} (@{String(m.username)})</p>
                      <p className="text-xs text-[#64748B]">Reason: {String(m.restrictedReason || "Restricted")}</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={busyId === userId}
                    onClick={() =>
                      void moderate({
                        targetType: "MEMBER",
                        targetId: userId,
                        targetUserId: userId,
                        action: "UNRESTRICT_MEMBER",
                        defaultReason: "Creator Hub access restored by admin.",
                      })
                    }
                    className="inline-flex items-center gap-1 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700"
                  >
                    <ShieldCheck className="h-3.5 w-3.5" /> Restore Access
                  </button>
                </article>
              );
            })}

          {section === "history" &&
            rows.map((h) => {
              const admin = h.admin as { name?: string } | undefined;
              return (
                <article key={String(h.id)} className="surface p-4 text-xs space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-[#0F172A]">
                      {String(h.action).replaceAll("_", " ")} · {String(h.targetType)}
                    </span>
                    <span className="text-[#64748B]">
                      {new Date(String(h.createdAt)).toLocaleString("en-IN")}
                    </span>
                  </div>
                  <p className="text-[#334155]">Reason: {String(h.reason)}</p>
                  <p className="text-[#64748B]">Moderator: {admin?.name || "Admin"}</p>
                </article>
              );
            })}
        </div>
      )}
    </div>
  );
}

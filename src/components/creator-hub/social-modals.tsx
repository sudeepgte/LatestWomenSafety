"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Check, Search, UserMinus, UserPlus, Users, X } from "lucide-react";
import { api } from "@/lib/api-client";
import { useToasts } from "@/components/ui/toast";
import type { SuggestedMember } from "./types";

type ConnectionUser = {
  id: string;
  displayName: string;
  username: string;
  avatarUrl: string | null;
  followState: "SELF" | "FOLLOWING" | "REQUESTED" | "FOLLOW";
};

export function ConnectionsModal({
  open,
  onClose,
  targetUserId,
  initialTab = "followers",
  isOwner = false,
  onChanged,
}: {
  open: boolean;
  onClose: () => void;
  targetUserId: string;
  initialTab?: "followers" | "following";
  isOwner?: boolean;
  onChanged?: () => void;
}) {
  const push = useToasts((s) => s.push);
  const [tab, setTab] = useState<"followers" | "following">(initialTab);
  const [q, setQ] = useState("");
  const [loading, setLoading] = useState(false);
  const [followers, setFollowers] = useState<ConnectionUser[]>([]);
  const [following, setFollowing] = useState<ConnectionUser[]>([]);

  const load = useCallback(async () => {
    if (!targetUserId) return;
    setLoading(true);
    try {
      const res = await api<{ followers: ConnectionUser[]; following: ConnectionUser[] }>(
        `/api/creator-hub/profiles/${targetUserId}/connections`,
      );
      setFollowers(res.followers);
      setFollowing(res.following);
    } catch (err) {
      push(err instanceof Error ? err.message : "Could not load connections.", "err");
    } finally {
      setLoading(false);
    }
  }, [targetUserId, push]);

  useEffect(() => {
    if (open) {
      setTab(initialTab);
      setQ("");
      void load();
    }
  }, [open, initialTab, load]);

  if (!open) return null;

  const list = (tab === "followers" ? followers : following).filter(
    (u) =>
      !q.trim() ||
      u.displayName.toLowerCase().includes(q.trim().toLowerCase()) ||
      u.username.toLowerCase().includes(q.trim().toLowerCase()),
  );

  const handleFollowAction = async (u: ConnectionUser) => {
    try {
      if (u.followState === "FOLLOW") {
        await api(`/api/creator-hub/follow/${u.id}`, { method: "POST" });
        push(`Follow request sent to ${u.displayName}.`);
      } else if (u.followState === "REQUESTED") {
        await api(`/api/creator-hub/follow/${u.id}/cancel`, { method: "POST" });
        push("Follow request cancelled.");
      } else if (u.followState === "FOLLOWING") {
        await api(`/api/creator-hub/follow/${u.id}`, { method: "DELETE" });
        push(`Unfollowed @${u.username}.`);
      }
      await load();
      onChanged?.();
    } catch (err) {
      push(err instanceof Error ? err.message : "Action failed.", "err");
    }
  };

  const removeFollower = async (followerId: string) => {
    try {
      await api(`/api/creator-hub/followers/${followerId}`, { method: "DELETE" });
      push("Follower removed.");
      await load();
      onChanged?.();
    } catch (err) {
      push(err instanceof Error ? err.message : "Could not remove follower.", "err");
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#0F172A]/50 p-0 sm:p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Followers and Following"
    >
      <div className="w-full sm:max-w-md rounded-t-2xl sm:rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-xl flex flex-col max-h-[85vh] space-y-3">
        <div className="flex items-center justify-between border-b border-[#F1F5F9] pb-3 shrink-0">
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setTab("followers")}
              className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold ${
                tab === "followers" ? "bg-[#F43F5E] text-white" : "text-[#64748B] hover:bg-[#F8FAFC]"
              }`}
            >
              Followers ({followers.length})
            </button>
            <button
              type="button"
              onClick={() => setTab("following")}
              className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold ${
                tab === "following" ? "bg-[#F43F5E] text-white" : "text-[#64748B] hover:bg-[#F8FAFC]"
              }`}
            >
              Following ({following.length})
            </button>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close connections"
            className="rounded-lg p-1.5 text-[#64748B] hover:bg-[#F8FAFC]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="relative shrink-0">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#94A3B8]" />
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={`Search ${tab}...`}
            className="has-left-icon min-h-[38px] py-1.5 text-xs"
          />
        </div>

        <div className="flex-1 overflow-y-auto space-y-2 pr-1">
          {loading ? (
            <p className="py-8 text-center text-xs text-[#64748B]">Loading...</p>
          ) : list.length === 0 ? (
            <p className="py-8 text-center text-xs text-[#64748B]">No members found.</p>
          ) : (
            list.map((u) => (
              <div
                key={u.id}
                className="flex items-center justify-between gap-2 rounded-xl border border-[#F1F5F9] p-2.5"
              >
                <Link
                  href={`/dashboard/creator-hub/profile/${u.username}`}
                  onClick={onClose}
                  className="flex items-center gap-2.5 min-w-0 flex-1"
                >
                  {u.avatarUrl ? (
                    <img
                      src={u.avatarUrl}
                      alt={u.displayName}
                      className="h-9 w-9 shrink-0 rounded-full object-cover border border-[#E2E8F0]"
                    />
                  ) : (
                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[#FFF1F2] text-xs font-bold text-[#E11D48]">
                      {u.displayName.slice(0, 2).toUpperCase()}
                    </span>
                  )}
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-[#0F172A] truncate">{u.displayName}</p>
                    <p className="text-[11px] text-[#64748B] truncate">@{u.username}</p>
                  </div>
                </Link>

                <div className="flex items-center gap-1.5 shrink-0">
                  {u.followState !== "SELF" && (
                    <button
                      type="button"
                      onClick={() => void handleFollowAction(u)}
                      className={`rounded-xl px-3 py-1.5 text-[11px] font-semibold ${
                        u.followState === "FOLLOW"
                          ? "bg-[#F43F5E] text-white hover:bg-[#E11D48]"
                          : "border border-[#E2E8F0] bg-[#F8FAFC] text-[#334155]"
                      }`}
                    >
                      {u.followState === "FOLLOWING"
                        ? "Following"
                        : u.followState === "REQUESTED"
                          ? "Requested"
                          : tab === "followers"
                            ? "Follow Back"
                            : "Follow"}
                    </button>
                  )}
                  {isOwner && tab === "followers" && (
                    <button
                      type="button"
                      onClick={() => void removeFollower(u.id)}
                      title="Remove follower"
                      className="rounded-lg border border-[#E2E8F0] p-1.5 text-[#64748B] hover:bg-red-50 hover:text-red-600"
                    >
                      <UserMinus className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

type FollowReqItem = {
  id: string;
  user: { id: string; displayName: string; username: string; avatarUrl: string | null };
};

export function FollowRequestsModal({
  open,
  onClose,
  onUpdated,
}: {
  open: boolean;
  onClose: () => void;
  onUpdated?: () => void;
}) {
  const push = useToasts((s) => s.push);
  const [tab, setTab] = useState<"incoming" | "outgoing">("incoming");
  const [loading, setLoading] = useState(false);
  const [incoming, setIncoming] = useState<FollowReqItem[]>([]);
  const [outgoing, setOutgoing] = useState<FollowReqItem[]>([]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api<{ incoming: FollowReqItem[]; outgoing: FollowReqItem[] }>(
        "/api/creator-hub/follow-requests",
      );
      setIncoming(res.incoming);
      setOutgoing(res.outgoing);
    } catch (err) {
      push(err instanceof Error ? err.message : "Failed to load follow requests.", "err");
    } finally {
      setLoading(false);
    }
  }, [push]);

  useEffect(() => {
    if (open) void load();
  }, [open, load]);

  if (!open) return null;

  const respond = async (reqId: string, decision: "ACCEPT" | "REJECT") => {
    try {
      await api(`/api/creator-hub/follow-requests/${reqId}/respond`, {
        method: "POST",
        body: JSON.stringify({ decision }),
      });
      push(decision === "ACCEPT" ? "Follow request confirmed." : "Follow request deleted.");
      await load();
      onUpdated?.();
    } catch (err) {
      push(err instanceof Error ? err.message : "Action failed.", "err");
    }
  };

  const cancelSent = async (targetUserId: string) => {
    try {
      await api(`/api/creator-hub/follow/${targetUserId}/cancel`, { method: "POST" });
      push("Follow request cancelled.");
      await load();
      onUpdated?.();
    } catch (err) {
      push(err instanceof Error ? err.message : "Action failed.", "err");
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#0F172A]/50 p-0 sm:p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Follow Requests"
    >
      <div className="w-full sm:max-w-md rounded-t-2xl sm:rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-xl flex flex-col max-h-[85vh] space-y-3">
        <div className="flex items-center justify-between border-b border-[#F1F5F9] pb-3 shrink-0">
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setTab("incoming")}
              className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold ${
                tab === "incoming" ? "bg-[#F43F5E] text-white" : "text-[#64748B] hover:bg-[#F8FAFC]"
              }`}
            >
              Incoming ({incoming.length})
            </button>
            <button
              type="button"
              onClick={() => setTab("outgoing")}
              className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold ${
                tab === "outgoing" ? "bg-[#F43F5E] text-white" : "text-[#64748B] hover:bg-[#F8FAFC]"
              }`}
            >
              Sent ({outgoing.length})
            </button>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close follow requests"
            className="rounded-lg p-1.5 text-[#64748B] hover:bg-[#F8FAFC]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto space-y-2 pr-1">
          {loading ? (
            <p className="py-8 text-center text-xs text-[#64748B]">Loading...</p>
          ) : tab === "incoming" ? (
            incoming.length === 0 ? (
              <p className="py-8 text-center text-xs text-[#64748B]">No incoming follow requests.</p>
            ) : (
              incoming.map((r) => (
                <div
                  key={r.id}
                  className="flex items-center justify-between gap-2 rounded-xl border border-[#F1F5F9] p-2.5"
                >
                  <Link
                    href={`/dashboard/creator-hub/profile/${r.user.username}`}
                    onClick={onClose}
                    className="flex items-center gap-2.5 min-w-0 flex-1"
                  >
                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[#FFF1F2] text-xs font-bold text-[#E11D48]">
                      {r.user.displayName.slice(0, 2).toUpperCase()}
                    </span>
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-[#0F172A] truncate">{r.user.displayName}</p>
                      <p className="text-[11px] text-[#64748B] truncate">@{r.user.username}</p>
                    </div>
                  </Link>
                  <div className="flex gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => void respond(r.id, "ACCEPT")}
                      className="inline-flex h-8 items-center gap-1 rounded-xl bg-[#F43F5E] px-3 text-xs font-semibold text-white hover:bg-[#E11D48]"
                    >
                      <Check className="h-3.5 w-3.5" /> Confirm
                    </button>
                    <button
                      type="button"
                      onClick={() => void respond(r.id, "REJECT")}
                      className="inline-flex h-8 items-center rounded-xl border border-[#E2E8F0] px-3 text-xs font-semibold text-[#334155]"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              ))
            )
          ) : outgoing.length === 0 ? (
            <p className="py-8 text-center text-xs text-[#64748B]">No pending sent requests.</p>
          ) : (
            outgoing.map((r) => (
              <div
                key={r.id}
                className="flex items-center justify-between gap-2 rounded-xl border border-[#F1F5F9] p-2.5"
              >
                <Link
                  href={`/dashboard/creator-hub/profile/${r.user.username}`}
                  onClick={onClose}
                  className="flex items-center gap-2.5 min-w-0 flex-1"
                >
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[#FFF1F2] text-xs font-bold text-[#E11D48]">
                    {r.user.displayName.slice(0, 2).toUpperCase()}
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-[#0F172A] truncate">{r.user.displayName}</p>
                    <p className="text-[11px] text-[#64748B] truncate">@{r.user.username}</p>
                  </div>
                </Link>
                <button
                  type="button"
                  onClick={() => void cancelSent(r.user.id)}
                  className="rounded-xl border border-[#E2E8F0] px-3 py-1.5 text-xs font-semibold text-[#334155] hover:bg-[#F8FAFC]"
                >
                  Cancel Request
                </button>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

export function SuggestionsModal({
  open,
  onClose,
  onChanged,
}: {
  open: boolean;
  onClose: () => void;
  onChanged?: () => void;
}) {
  const push = useToasts((s) => s.push);
  const [q, setQ] = useState("");
  const [items, setItems] = useState<SuggestedMember[]>([]);
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ limit: "25" });
      if (q.trim()) params.set("q", q.trim());
      const res = await api<SuggestedMember[]>(`/api/creator-hub/suggestions?${params.toString()}`);
      setItems(res);
    } catch {
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, [q]);

  useEffect(() => {
    if (open) void load();
  }, [open, load]);

  if (!open) return null;

  const toggleFollow = async (m: SuggestedMember) => {
    try {
      if (m.followState === "FOLLOW") {
        await api(`/api/creator-hub/follow/${m.userId}`, { method: "POST" });
        setItems((prev) =>
          prev.map((x) => (x.userId === m.userId ? { ...x, followState: "REQUESTED" } : x)),
        );
        push(`Follow request sent to ${m.displayName}.`);
      } else {
        await api(`/api/creator-hub/follow/${m.userId}/cancel`, { method: "POST" });
        setItems((prev) =>
          prev.map((x) => (x.userId === m.userId ? { ...x, followState: "FOLLOW" } : x)),
        );
        push("Follow request cancelled.");
      }
      onChanged?.();
    } catch (err) {
      push(err instanceof Error ? err.message : "Action failed.", "err");
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#0F172A]/50 p-0 sm:p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Suggested Members"
    >
      <div className="w-full sm:max-w-md rounded-t-2xl sm:rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-xl flex flex-col max-h-[85vh] space-y-3">
        <div className="flex items-center justify-between border-b border-[#F1F5F9] pb-3 shrink-0">
          <div className="flex items-center gap-2">
            <Users className="h-4 w-4 text-[#F43F5E]" />
            <h3 className="text-base font-bold text-[#0F172A]">Suggested Members</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close suggestions"
            className="rounded-lg p-1.5 text-[#64748B] hover:bg-[#F8FAFC]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="relative shrink-0">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#94A3B8]" />
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search members by name or username..."
            className="has-left-icon min-h-[38px] py-1.5 text-xs"
          />
        </div>

        <div className="flex-1 overflow-y-auto space-y-2 pr-1">
          {loading ? (
            <p className="py-8 text-center text-xs text-[#64748B]">Searching...</p>
          ) : items.length === 0 ? (
            <p className="py-8 text-center text-xs text-[#64748B]">No suggested members found.</p>
          ) : (
            items.map((m) => (
              <div
                key={m.userId}
                className="flex items-center justify-between gap-2 rounded-xl border border-[#F1F5F9] p-2.5"
              >
                <Link
                  href={`/dashboard/creator-hub/profile/${m.username}`}
                  onClick={onClose}
                  className="flex items-center gap-2.5 min-w-0 flex-1"
                >
                  {m.avatarUrl ? (
                    <img
                      src={m.avatarUrl}
                      alt={m.displayName}
                      className="h-9 w-9 shrink-0 rounded-full object-cover border border-[#E2E8F0]"
                    />
                  ) : (
                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[#FFF1F2] text-xs font-bold text-[#E11D48]">
                      {m.displayName.slice(0, 2).toUpperCase()}
                    </span>
                  )}
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-[#0F172A] truncate">{m.displayName}</p>
                    <p className="text-[11px] text-[#64748B] truncate">@{m.username}</p>
                  </div>
                </Link>
                <button
                  type="button"
                  onClick={() => void toggleFollow(m)}
                  className={`inline-flex h-8 items-center gap-1 rounded-xl px-3 text-xs font-semibold ${
                    m.followState === "REQUESTED"
                      ? "border border-[#E2E8F0] bg-[#F8FAFC] text-[#334155]"
                      : "bg-[#F43F5E] text-white hover:bg-[#E11D48]"
                  }`}
                >
                  {m.followState === "REQUESTED" ? (
                    "Requested"
                  ) : (
                    <>
                      <UserPlus className="h-3.5 w-3.5" /> Follow
                    </>
                  )}
                </button>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

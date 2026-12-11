"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  Check,
  Clock,
  Compass,
  ExternalLink,
  Loader2,
  RefreshCw,
  Search,
  Send,
  UserCheck,
  UserPlus,
  X,
} from "lucide-react";
import { api } from "@/lib/api-client";
import { useToasts } from "@/components/ui/toast";
import { CreatorAvatar, formatRelativeTime } from "@/components/creator-hub/avatar";

type RequestItem = {
  id: string;
  createdAt: string;
  user: {
    id: string;
    displayName: string;
    username: string;
    bio: string | null;
    avatarUrl: string | null;
  };
};

export default function CreatorHubRequestsPage() {
  const push = useToasts((s) => s.push);
  const [tab, setTab] = useState<"incoming" | "sent">("incoming");
  const [query, setQuery] = useState("");
  const [incoming, setIncoming] = useState<RequestItem[]>([]);
  const [outgoing, setOutgoing] = useState<RequestItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [busyKey, setBusyKey] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const res = await api<{ incoming: RequestItem[]; outgoing: RequestItem[] }>(
        "/api/creator-hub/follow-requests",
      );
      setIncoming(res.incoming);
      setOutgoing(res.outgoing);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to load follow requests.";
      setLoadError(msg);
      push(msg, "err");
    } finally {
      setLoading(false);
    }
  }, [push]);

  useEffect(() => {
    void load();
  }, [load]);

  const respond = async (requestId: string, decision: "ACCEPT" | "REJECT") => {
    const actionKey = `${requestId}:${decision}`;
    if (busyKey) return;
    setBusyKey(actionKey);
    try {
      await api(`/api/creator-hub/follow-requests/${requestId}/respond`, {
        method: "POST",
        body: JSON.stringify({ decision }),
      });
      push(
        decision === "ACCEPT" ? "Follow request accepted!" : "Follow request declined.",
        "ok",
      );
      await load();
    } catch (err) {
      push(err instanceof Error ? err.message : "Failed to respond.", "err");
    } finally {
      setBusyKey(null);
    }
  };

  const cancelOutgoing = async (targetUserId: string) => {
    const actionKey = `cancel:${targetUserId}`;
    if (busyKey) return;
    setBusyKey(actionKey);
    try {
      await api(`/api/creator-hub/follow/${targetUserId}/cancel`, { method: "POST" });
      push("Follow request cancelled.", "ok");
      await load();
    } catch (err) {
      push(err instanceof Error ? err.message : "Failed to cancel request.", "err");
    } finally {
      setBusyKey(null);
    }
  };

  const activeList = tab === "incoming" ? incoming : outgoing;
  const trimmedQuery = query.trim().toLowerCase();
  const filteredList = trimmedQuery
    ? activeList.filter(
        (r) =>
          r.user.displayName.toLowerCase().includes(trimmedQuery) ||
          r.user.username.toLowerCase().includes(trimmedQuery),
      )
    : activeList;

  return (
    <div className="w-full space-y-5">
      {/* Compact Premium Header */}
      <div className="flex flex-col gap-3.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FFF1F2] text-[#F43F5E] border border-[#FECDD3]">
            <UserPlus className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-[26px] sm:text-[30px] font-bold tracking-tight text-[#0F172A] leading-tight">
              Follow Requests
            </h1>
            <p className="mt-0.5 text-sm text-[#64748B]">
              Manage your connections and decide who can follow your journey.
            </p>
          </div>
        </div>

        <Link
          href="/dashboard/creator-hub/explore"
          className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-xl border border-[#FECDD3] bg-white px-4 text-xs sm:text-sm font-semibold text-[#E11D48] hover:bg-[#FFF1F2] transition shadow-2xs"
        >
          <Compass className="h-4 w-4" />
          Discover Members
        </Link>
      </div>

      {/* Unified Connection Management Workspace */}
      <section className="overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white shadow-2xs">
        {/* Tabs + Compact Search Bar */}
        <div className="flex flex-col gap-3 border-b border-[#E2E8F0] p-4 sm:flex-row sm:items-center sm:justify-between">
          <div
            role="tablist"
            aria-label="Follow request tabs"
            className="grid grid-cols-2 sm:inline-flex rounded-xl bg-[#F8FAFC] p-1 border border-[#E2E8F0]"
          >
            <button
              type="button"
              role="tab"
              aria-selected={tab === "incoming"}
              onClick={() => setTab("incoming")}
              className={`inline-flex h-9 items-center justify-center gap-1.5 rounded-lg px-3.5 text-xs font-semibold transition duration-200 ${
                tab === "incoming"
                  ? "bg-[#FFF1F2] text-[#E11D48] border border-[#FECDD3] shadow-2xs"
                  : "text-[#64748B] hover:text-[#0F172A]"
              }`}
            >
              <UserCheck className="h-3.5 w-3.5 shrink-0" />
              <span className="sm:hidden">Incoming ({incoming.length})</span>
              <span className="hidden sm:inline">Incoming Requests ({incoming.length})</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === "sent"}
              onClick={() => setTab("sent")}
              className={`inline-flex h-9 items-center justify-center gap-1.5 rounded-lg px-3.5 text-xs font-semibold transition duration-200 ${
                tab === "sent"
                  ? "bg-[#FFF1F2] text-[#E11D48] border border-[#FECDD3] shadow-2xs"
                  : "text-[#64748B] hover:text-[#0F172A]"
              }`}
            >
              <Send className="h-3.5 w-3.5 shrink-0" />
              <span className="sm:hidden">Sent ({outgoing.length})</span>
              <span className="hidden sm:inline">Sent Requests ({outgoing.length})</span>
            </button>
          </div>

          <div className="relative w-full sm:w-72">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#94A3B8]" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search requests..."
              aria-label="Search requests"
              className="has-left-icon has-right-icon !min-h-[40px] py-1.5 text-xs sm:text-sm"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery("")}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-[#64748B] hover:bg-[#F1F5F9]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Body: Loading / Error / Empty / Rows */}
        {loading ? (
          <div className="divide-y divide-[#F1F5F9]">
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="flex items-center justify-between gap-4 p-4 sm:px-5">
                <div className="flex items-center gap-3.5 flex-1">
                  <div className="h-12 w-12 shrink-0 animate-pulse rounded-full bg-[#F1F5F9]" />
                  <div className="space-y-2 flex-1 max-w-xs">
                    <div className="h-3.5 w-36 animate-pulse rounded bg-[#F1F5F9]" />
                    <div className="h-3 w-24 animate-pulse rounded bg-[#F1F5F9]" />
                  </div>
                </div>
                <div className="h-9 w-24 animate-pulse rounded-xl bg-[#F1F5F9]" />
              </div>
            ))}
          </div>
        ) : loadError ? (
          <div className="flex min-h-[220px] flex-col items-center justify-center p-8 text-center space-y-3">
            <AlertCircle className="h-8 w-8 text-[#E11D48]" />
            <div className="space-y-1">
              <p className="text-sm font-bold text-[#0F172A]">Unable to load follow requests</p>
              <p className="text-xs text-[#64748B]">{loadError}</p>
            </div>
            <button
              type="button"
              onClick={() => void load()}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#F43F5E] px-4 text-xs font-semibold text-white hover:bg-[#E11D48] transition"
            >
              <RefreshCw className="h-3.5 w-3.5" /> Retry
            </button>
          </div>
        ) : filteredList.length === 0 ? (
          trimmedQuery ? (
            <div className="flex min-h-[220px] flex-col items-center justify-center p-8 text-center space-y-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#FFF1F2] text-[#F43F5E] border border-[#FECDD3]">
                <Search className="h-5 w-5" />
              </div>
              <div className="space-y-1">
                <p className="text-base font-bold text-[#0F172A]">No matching requests</p>
                <p className="text-xs text-[#64748B]">
                  No {tab === "incoming" ? "incoming" : "sent"} requests match &ldquo;{query.trim()}&rdquo;.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setQuery("")}
                className="inline-flex h-10 items-center rounded-xl border border-[#FECDD3] bg-[#FFF1F2] px-4 text-xs font-semibold text-[#E11D48] hover:bg-[#FFE4E6] transition"
              >
                Clear Search
              </button>
            </div>
          ) : tab === "incoming" ? (
            <div className="flex min-h-[230px] flex-col items-center justify-center p-8 text-center space-y-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#FFF1F2] text-[#F43F5E] border border-[#FECDD3]">
                <UserCheck className="h-6 w-6" />
              </div>
              <div className="space-y-1 max-w-md">
                <h2 className="text-base font-bold text-[#0F172A]">You&apos;re all caught up!</h2>
                <p className="text-xs leading-relaxed text-[#64748B]">
                  New follow requests will appear here when members request to connect with you.
                </p>
              </div>
              <Link
                href="/dashboard/creator-hub/explore"
                className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#F43F5E] px-4 text-xs font-semibold text-white hover:bg-[#E11D48] transition shadow-xs"
              >
                <Compass className="h-4 w-4" /> Discover Members
              </Link>
            </div>
          ) : (
            <div className="flex min-h-[230px] flex-col items-center justify-center p-8 text-center space-y-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#FFF1F2] text-[#F43F5E] border border-[#FECDD3]">
                <Send className="h-5 w-5" />
              </div>
              <div className="space-y-1 max-w-md">
                <h2 className="text-base font-bold text-[#0F172A]">No pending requests</h2>
                <p className="text-xs leading-relaxed text-[#64748B]">
                  Explore the community and connect with members who inspire you.
                </p>
              </div>
              <Link
                href="/dashboard/creator-hub/explore"
                className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#F43F5E] px-4 text-xs font-semibold text-white hover:bg-[#E11D48] transition shadow-xs"
              >
                <Compass className="h-4 w-4" /> Discover Members
              </Link>
            </div>
          )
        ) : (
          <div className="divide-y divide-[#F1F5F9]">
            {filteredList.map((r) => {
              const profileHref = `/dashboard/creator-hub/profile/${encodeURIComponent(r.user.username)}`;
              const isAccepting = busyKey === `${r.id}:ACCEPT`;
              const isDeclining = busyKey === `${r.id}:REJECT`;
              const isCancelling = busyKey === `cancel:${r.user.id}`;
              const rowBusy = isAccepting || isDeclining || isCancelling;

              return (
                <div
                  key={r.id}
                  className="flex flex-col gap-3.5 p-4 sm:px-5 lg:flex-row lg:items-center lg:justify-between hover:bg-[#F8FAFC]/70 transition duration-150"
                >
                  {/* Member Info */}
                  <div className="flex items-start sm:items-center gap-3.5 min-w-0 flex-1">
                    <Link href={profileHref} className="shrink-0">
                      <CreatorAvatar
                        src={r.user.avatarUrl}
                        name={r.user.displayName}
                        size="lg"
                        className="h-12 w-12"
                      />
                    </Link>

                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        <Link
                          href={profileHref}
                          className="text-sm font-semibold text-[#0F172A] hover:text-[#E11D48] truncate transition"
                        >
                          {r.user.displayName}
                        </Link>
                        <span className="text-xs text-[#64748B] truncate">@{r.user.username}</span>
                        <span className="text-[11px] text-[#94A3B8]">
                          · {tab === "sent" ? "Sent " : ""}
                          {formatRelativeTime(r.createdAt)}
                        </span>
                      </div>

                      {r.user.bio && (
                        <p className="text-xs text-[#64748B] line-clamp-1">{r.user.bio}</p>
                      )}

                      {tab === "sent" && (
                        <div className="pt-0.5">
                          <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11px] font-medium text-amber-700">
                            <Clock className="h-3 w-3" /> Pending Approval
                          </span>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 shrink-0">
                    <Link
                      href={profileHref}
                      className="inline-flex h-11 sm:h-9 items-center justify-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-white px-3 text-xs font-semibold text-[#334155] hover:border-[#FECDD3] hover:text-[#E11D48] transition"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                      <span className="hidden sm:inline">View Profile</span>
                      <span className="sm:hidden">Profile</span>
                    </Link>

                    {tab === "incoming" ? (
                      <>
                        <button
                          type="button"
                          disabled={rowBusy}
                          onClick={() => void respond(r.id, "ACCEPT")}
                          className="inline-flex h-11 sm:h-9 flex-1 sm:flex-none items-center justify-center gap-1.5 rounded-xl bg-[#F43F5E] px-4 text-xs font-semibold text-white hover:bg-[#E11D48] active:scale-[0.99] disabled:opacity-50 transition shadow-2xs"
                        >
                          {isAccepting ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Check className="h-3.5 w-3.5" />
                          )}
                          Accept
                        </button>
                        <button
                          type="button"
                          disabled={rowBusy}
                          onClick={() => void respond(r.id, "REJECT")}
                          className="inline-flex h-11 sm:h-9 flex-1 sm:flex-none items-center justify-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-white px-4 text-xs font-semibold text-[#334155] hover:bg-[#F8FAFC] hover:text-[#0F172A] disabled:opacity-50 transition"
                        >
                          {isDeclining ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <X className="h-3.5 w-3.5" />
                          )}
                          Decline
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        disabled={rowBusy}
                        onClick={() => void cancelOutgoing(r.user.id)}
                        className="inline-flex h-11 sm:h-9 flex-1 sm:flex-none items-center justify-center gap-1.5 rounded-xl border border-[#FECDD3] bg-white px-4 text-xs font-semibold text-[#E11D48] hover:bg-[#FFF1F2] disabled:opacity-50 transition"
                      >
                        {isCancelling ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <X className="h-3.5 w-3.5" />
                        )}
                        Cancel Request
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}

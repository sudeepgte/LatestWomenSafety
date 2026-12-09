"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Check, UserPlus, X } from "lucide-react";
import { api } from "@/lib/api-client";
import { useToasts } from "@/components/ui/toast";
import { CreatorAvatar } from "@/components/creator-hub/avatar";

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
  const [incoming, setIncoming] = useState<RequestItem[]>([]);
  const [outgoing, setOutgoing] = useState<RequestItem[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api<{ incoming: RequestItem[]; outgoing: RequestItem[] }>(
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
    void load();
  }, [load]);

  const respond = async (requestId: string, decision: "ACCEPT" | "REJECT") => {
    try {
      await api(`/api/creator-hub/follow-requests/${requestId}/respond`, {
        method: "POST",
        body: JSON.stringify({ decision }),
      });
      push(decision === "ACCEPT" ? "Follow request accepted!" : "Follow request declined.");
      await load();
    } catch (err) {
      push(err instanceof Error ? err.message : "Failed to respond.", "err");
    }
  };

  const cancelOutgoing = async (targetUserId: string) => {
    try {
      await api(`/api/creator-hub/follow/${targetUserId}/cancel`, { method: "POST" });
      push("Follow request cancelled.");
      await load();
    } catch (err) {
      push(err instanceof Error ? err.message : "Failed to cancel request.", "err");
    }
  };

  return (
    <div className="mx-auto w-full max-w-4xl space-y-5">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold text-[#0F172A]">Follow Requests</h1>
        <p className="text-xs text-[#64748B]">
          Approve who can follow you and view your follower-only posts, reels, and stories.
        </p>
      </div>

      {loading ? (
        <div className="grid gap-5 lg:grid-cols-2">
          <div className="h-44 animate-pulse rounded-2xl border border-[#E2E8F0] bg-white" />
          <div className="h-44 animate-pulse rounded-2xl border border-[#E2E8F0] bg-white" />
        </div>
      ) : (
        <div className="grid gap-5 lg:grid-cols-2">
          {/* Incoming */}
          <section className="rounded-2xl border border-[#E2E8F0] bg-white p-5 space-y-3.5">
            <div className="flex items-center justify-between border-b border-[#F1F5F9] pb-3">
              <h2 className="text-sm font-bold text-[#0F172A]">
                Incoming Requests ({incoming.length})
              </h2>
              <UserPlus className="h-4 w-4 text-[#F43F5E]" />
            </div>

            {incoming.length === 0 ? (
              <p className="py-8 text-center text-xs text-[#64748B]">
                No pending incoming follow requests.
              </p>
            ) : (
              <div className="space-y-2.5">
                {incoming.map((r) => (
                  <div
                    key={r.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#F1F5F9] p-3"
                  >
                    <Link
                      href={`/dashboard/creator-hub/profile/${r.user.username}`}
                      className="flex items-center gap-2.5 min-w-0 flex-1"
                    >
                      <CreatorAvatar src={r.user.avatarUrl} name={r.user.displayName} size="md" />
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-[#0F172A] truncate">
                          {r.user.displayName}
                        </p>
                        <p className="text-[11px] text-[#64748B] truncate">@{r.user.username}</p>
                      </div>
                    </Link>
                    <div className="flex gap-1.5">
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
                        className="inline-flex h-8 items-center gap-1 rounded-xl border border-[#E2E8F0] bg-white px-3 text-xs font-semibold text-[#0F172A] hover:bg-[#F8FAFC]"
                      >
                        <X className="h-3.5 w-3.5" /> Delete
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Outgoing */}
          <section className="rounded-2xl border border-[#E2E8F0] bg-white p-5 space-y-3.5">
            <div className="flex items-center justify-between border-b border-[#F1F5F9] pb-3">
              <h2 className="text-sm font-bold text-[#0F172A]">
                Sent Requests ({outgoing.length})
              </h2>
            </div>

            {outgoing.length === 0 ? (
              <p className="py-8 text-center text-xs text-[#64748B]">
                No pending outgoing follow requests.
              </p>
            ) : (
              <div className="space-y-2.5">
                {outgoing.map((r) => (
                  <div
                    key={r.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-[#F1F5F9] p-3"
                  >
                    <Link
                      href={`/dashboard/creator-hub/profile/${r.user.username}`}
                      className="flex items-center gap-2.5 min-w-0 flex-1"
                    >
                      <CreatorAvatar src={r.user.avatarUrl} name={r.user.displayName} size="md" />
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-[#0F172A] truncate">
                          {r.user.displayName}
                        </p>
                        <p className="text-[11px] text-[#64748B] truncate">@{r.user.username}</p>
                      </div>
                    </Link>
                    <button
                      type="button"
                      onClick={() => void cancelOutgoing(r.user.id)}
                      className="inline-flex h-8 items-center rounded-xl border border-[#E2E8F0] bg-white px-3 text-xs font-semibold text-[#0F172A] hover:bg-[#F8FAFC]"
                    >
                      Cancel
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}

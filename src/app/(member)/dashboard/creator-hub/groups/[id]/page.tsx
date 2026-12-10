"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  ArrowLeft,
  Check,
  Flag,
  LogOut,
  MessageSquare,
  Pin,
  Send,
  Shield,
  UserPlus,
  Users,
} from "lucide-react";
import { api } from "@/lib/api-client";
import { useToasts } from "@/components/ui/toast";
import { PostComposer } from "@/components/creator-hub/post-composer";
import { PostCard } from "@/components/creator-hub/post-card";
import { ReportModal } from "@/components/creator-hub/report-modal";
import type { CreatorPost } from "@/components/creator-hub/types";

type GroupDetailResponse = {
  group: {
    id: string;
    name: string;
    description: string;
    category: string;
    privacy: string;
    guidelines: string | null;
    pinnedAnnouncement: string | null;
    status: string;
    memberCount: number;
    myRole: "OWNER" | "ADMIN" | "MODERATOR" | "MEMBER" | null;
    isMember: boolean;
    hasPendingRequest: boolean;
    conversationId: string | null;
  };
  members: Array<{
    userId: string;
    role: string;
    displayName: string;
    username: string;
    avatarUrl: string | null;
  }>;
  joinRequests: Array<{
    id: string;
    userId: string;
    note: string | null;
    displayName: string;
    username: string;
  }>;
  posts: CreatorPost[];
};

export default function CreatorHubGroupDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const push = useToasts((s) => s.push);
  const [data, setData] = useState<GroupDetailResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<"feed" | "chat" | "members" | "manage">("feed");
  const [reportOpen, setReportOpen] = useState(false);

  // Group Chat state
  const [chatMessages, setChatMessages] = useState<
    Array<{ id: string; senderName: string; parsed: { kind: string; text: string }; createdAt: string }>
  >([]);
  const [chatText, setChatText] = useState("");
  const [sendingChat, setSendingChat] = useState(false);

  // Admin management state
  const [announcement, setAnnouncement] = useState("");
  const [inviteSearch, setInviteSearch] = useState("");
  const [inviteCandidates, setInviteCandidates] = useState<
    Array<{ userId: string; displayName: string; username: string }>
  >([]);

  const loadGroup = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api<GroupDetailResponse>(`/api/creator-hub/groups/${id}`);
      setData(res);
      setAnnouncement(res.group.pinnedAnnouncement || "");
    } catch (err) {
      push(err instanceof Error ? err.message : "Failed to load group.", "err");
    } finally {
      setLoading(false);
    }
  }, [id, push]);

  useEffect(() => {
    void loadGroup();
  }, [loadGroup]);

  const loadChat = useCallback(async (convId: string) => {
    try {
      const res = await api<{
        messages: Array<{ id: string; senderName: string; parsed: { kind: string; text: string }; createdAt: string }>;
      }>(`/api/creator-hub/conversations/${convId}`);
      setChatMessages(res.messages);
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    if (tab === "chat" && data?.group.conversationId) {
      void loadChat(data.group.conversationId);
    }
  }, [tab, data?.group.conversationId, loadChat]);

  const sendGroupChat = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!data?.group.conversationId || !chatText.trim()) return;
    setSendingChat(true);
    try {
      await api(`/api/creator-hub/conversations/${data.group.conversationId}/messages`, {
        method: "POST",
        body: JSON.stringify({ text: chatText.trim() }),
      });
      setChatText("");
      await loadChat(data.group.conversationId);
    } catch (err) {
      push(err instanceof Error ? err.message : "Failed to send message.", "err");
    } finally {
      setSendingChat(false);
    }
  };

  const joinGroup = async () => {
    try {
      const res = await api<{ joined: boolean }>(`/api/creator-hub/groups/${id}/join`, {
        method: "POST",
        body: JSON.stringify({}),
      });
      push(res.joined ? "Joined group!" : "Join request sent.");
      await loadGroup();
    } catch (err) {
      push(err instanceof Error ? err.message : "Failed to join group.", "err");
    }
  };

  const leaveGroup = async () => {
    if (!window.confirm("Leave this community group?")) return;
    try {
      await api(`/api/creator-hub/groups/${id}/leave`, { method: "POST" });
      push("Left group.");
      router.push("/dashboard/creator-hub/groups");
    } catch (err) {
      push(err instanceof Error ? err.message : "Could not leave group.", "err");
    }
  };

  const respondRequest = async (reqId: string, decision: "ACCEPT" | "REJECT") => {
    try {
      await api(`/api/creator-hub/groups/${id}/requests/${reqId}`, {
        method: "POST",
        body: JSON.stringify({ decision }),
      });
      push(decision === "ACCEPT" ? "Member approved." : "Request declined.");
      await loadGroup();
    } catch (err) {
      push(err instanceof Error ? err.message : "Action failed.", "err");
    }
  };

  const saveAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api(`/api/creator-hub/groups/${id}`, {
        method: "PATCH",
        body: JSON.stringify({ pinnedAnnouncement: announcement.trim() || null }),
      });
      push("Pinned announcement updated.");
      await loadGroup();
    } catch (err) {
      push(err instanceof Error ? err.message : "Failed to update announcement.", "err");
    }
  };

  const searchInvitees = async (query: string) => {
    setInviteSearch(query);
    if (query.trim().length < 2) {
      setInviteCandidates([]);
      return;
    }
    try {
      const res = await api<{
        members: Array<{ userId: string; displayName: string; username: string }>;
      }>(`/api/creator-hub/explore?q=${encodeURIComponent(query.trim())}`);
      setInviteCandidates(res.members);
    } catch {
      setInviteCandidates([]);
    }
  };

  const inviteMember = async (inviteeId: string) => {
    try {
      await api(`/api/creator-hub/groups/${id}/invite`, {
        method: "POST",
        body: JSON.stringify({ inviteeId }),
      });
      push("Invitation sent.");
      setInviteSearch("");
      setInviteCandidates([]);
    } catch (err) {
      push(err instanceof Error ? err.message : "Could not send invitation.", "err");
    }
  };

  const changeRole = async (targetUserId: string, role: "ADMIN" | "MODERATOR" | "MEMBER") => {
    try {
      await api(`/api/creator-hub/groups/${id}/members/${targetUserId}`, {
        method: "PATCH",
        body: JSON.stringify({ role }),
      });
      push("Member role updated.");
      await loadGroup();
    } catch (err) {
      push(err instanceof Error ? err.message : "Failed to update role.", "err");
    }
  };

  if (loading) {
    return (
      <div className="rounded-2xl border border-[#E2E8F0] bg-white p-10 text-center text-sm text-[#64748B]">
        Loading community group...
      </div>
    );
  }

  if (!data) return null;

  const { group, members, joinRequests, posts } = data;
  const isAdmin = group.myRole === "OWNER" || group.myRole === "ADMIN";
  const isMod = isAdmin || group.myRole === "MODERATOR";

  return (
    <div className="w-full space-y-5">
      <Link
        href="/dashboard/creator-hub/groups"
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#E11D48] hover:underline"
      >
        <ArrowLeft className="h-3.5 w-3.5" /> Back to Community Groups
      </Link>

      {/* Group Header */}
      <section className="rounded-2xl border border-[#E2E8F0] bg-white p-5 sm:p-6 shadow-2xs space-y-4">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-[#FFF1F2] border border-[#FECDD3] px-2.5 py-0.5 text-xs font-semibold text-[#E11D48]">
                {group.category}
              </span>
              <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-[#334155]">
                {group.privacy.replaceAll("_", " ")}
              </span>
              <span className="text-xs font-semibold text-[#64748B]">
                {group.memberCount} {group.memberCount === 1 ? "member" : "members"}
              </span>
            </div>
            <h1 className="text-2xl font-bold text-[#0F172A]">{group.name}</h1>
            <p className="text-sm text-[#334155] max-w-2xl">{group.description}</p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {group.isMember ? (
              group.myRole !== "OWNER" && (
                <button
                  type="button"
                  onClick={() => void leaveGroup()}
                  className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-white px-3.5 text-xs font-semibold text-[#334155] hover:bg-[#F8FAFC]"
                >
                  <LogOut className="h-3.5 w-3.5" /> Leave Group
                </button>
              )
            ) : group.hasPendingRequest ? (
              <span className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-2 text-xs font-semibold text-amber-700">
                Request Pending
              </span>
            ) : (
              <button
                type="button"
                onClick={() => void joinGroup()}
                className="inline-flex h-10 items-center rounded-xl bg-[#F43F5E] px-4 text-xs font-semibold text-white hover:bg-[#E11D48]"
              >
                {group.privacy === "COMMUNITY" ? "Join Group" : "Request to Join"}
              </button>
            )}

            <button
              type="button"
              onClick={() => setReportOpen(true)}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-white px-3.5 text-xs font-semibold text-[#64748B] hover:text-[#E11D48]"
            >
              <Flag className="h-3.5 w-3.5" /> Report
            </button>
          </div>
        </div>

        {group.pinnedAnnouncement && (
          <div className="flex items-start gap-2.5 rounded-xl border border-[#FECDD3] bg-[#FFF1F2]/70 p-3.5 text-xs text-[#0F172A]">
            <Pin className="mt-0.5 h-4 w-4 shrink-0 text-[#E11D48]" />
            <div>
              <p className="font-bold text-[#E11D48]">Pinned Announcement</p>
              <p className="mt-0.5 leading-relaxed">{group.pinnedAnnouncement}</p>
            </div>
          </div>
        )}

        {group.guidelines && (
          <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-xs text-[#334155]">
            <span className="font-bold text-[#0F172A]">Guidelines: </span>
            {group.guidelines}
          </div>
        )}
      </section>

      {/* Navigation Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-[#E2E8F0] pb-3">
        <button
          type="button"
          onClick={() => setTab("feed")}
          className={`rounded-xl px-4 py-2 text-xs font-semibold ${
            tab === "feed" ? "bg-[#F43F5E] text-white" : "bg-white border border-[#E2E8F0] text-[#334155]"
          }`}
        >
          Group Feed
        </button>
        {group.isMember && (
          <button
            type="button"
            onClick={() => setTab("chat")}
            className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold ${
              tab === "chat" ? "bg-[#F43F5E] text-white" : "bg-white border border-[#E2E8F0] text-[#334155]"
            }`}
          >
            <MessageSquare className="h-3.5 w-3.5" /> Group Chat
          </button>
        )}
        <button
          type="button"
          onClick={() => setTab("members")}
          className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold ${
            tab === "members" ? "bg-[#F43F5E] text-white" : "bg-white border border-[#E2E8F0] text-[#334155]"
          }`}
        >
          <Users className="h-3.5 w-3.5" /> Members ({members.length})
        </button>
        {isMod && (
          <button
            type="button"
            onClick={() => setTab("manage")}
            className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold ${
              tab === "manage" ? "bg-[#F43F5E] text-white" : "bg-white border border-[#E2E8F0] text-[#334155]"
            }`}
          >
            <Shield className="h-3.5 w-3.5" /> Manage ({joinRequests.length})
          </button>
        )}
      </div>

      {/* Tab Content */}
      {tab === "feed" && (
        <div className="space-y-4">
          {group.isMember && (
            <PostComposer
              groupId={group.id}
              onCreated={(created) =>
                setData((prev) => (prev ? { ...prev, posts: [created, ...prev.posts] } : prev))
              }
            />
          )}
          {posts.length === 0 ? (
            <div className="rounded-2xl border border-[#E2E8F0] bg-white p-10 text-center text-sm text-[#64748B]">
              {group.isMember || group.privacy === "COMMUNITY"
                ? "No posts in this group yet. Start the conversation!"
                : "Join this private group to view and share posts."}
            </div>
          ) : (
            posts.map((p) => (
              <PostCard
                key={p.id}
                post={p}
                onRemoved={(postId) =>
                  setData((prev) =>
                    prev ? { ...prev, posts: prev.posts.filter((x) => x.id !== postId) } : prev,
                  )
                }
              />
            ))
          )}
        </div>
      )}

      {tab === "chat" && group.isMember && (
        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-2xs flex flex-col h-[520px]">
          <div className="flex-1 overflow-y-auto space-y-2.5 pr-1">
            {chatMessages.length === 0 ? (
              <p className="py-12 text-center text-xs text-[#64748B]">
                No group messages yet. Say hello to the community!
              </p>
            ) : (
              chatMessages.map((m) => (
                <div key={m.id} className="rounded-xl border border-[#F1F5F9] bg-[#F8FAFC] p-3">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-bold text-[#0F172A]">{m.senderName}</span>
                    <span className="text-[#94A3B8]">
                      {new Date(m.createdAt).toLocaleTimeString("en-IN", {
                        hour: "numeric",
                        minute: "2-digit",
                      })}
                    </span>
                  </div>
                  <p className="mt-1 text-sm text-[#334155] break-words">{m.parsed.text}</p>
                </div>
              ))
            )}
          </div>
          <form onSubmit={sendGroupChat} className="mt-3 flex gap-2 border-t border-[#F1F5F9] pt-3">
            <input
              type="text"
              value={chatText}
              onChange={(e) => setChatText(e.target.value)}
              placeholder="Write a message to the group..."
              className="text-sm"
            />
            <button
              type="submit"
              disabled={sendingChat || !chatText.trim()}
              className="inline-flex h-11 shrink-0 items-center gap-1.5 rounded-xl bg-[#F43F5E] px-4 text-xs font-semibold text-white hover:bg-[#E11D48] disabled:opacity-50"
            >
              <Send className="h-4 w-4" /> Send
            </button>
          </form>
        </div>
      )}

      {tab === "members" && (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {members.map((m) => (
            <div
              key={m.userId}
              className="flex items-center justify-between gap-2 rounded-2xl border border-[#E2E8F0] bg-white p-4"
            >
              <Link
                href={`/dashboard/creator-hub/profile/${m.username}`}
                className="min-w-0 flex-1"
              >
                <p className="text-sm font-bold text-[#0F172A] truncate">{m.displayName}</p>
                <p className="text-xs text-[#64748B] truncate">@{m.username}</p>
              </Link>
              <span className="rounded-full bg-[#FFF1F2] px-2.5 py-0.5 text-[10px] font-bold text-[#E11D48]">
                {m.role}
              </span>
            </div>
          ))}
        </div>
      )}

      {tab === "manage" && isMod && (
        <div className="space-y-5">
          {/* Invite Member */}
          <section className="rounded-2xl border border-[#E2E8F0] bg-white p-5 space-y-3">
            <h2 className="flex items-center gap-2 text-sm font-bold text-[#0F172A]">
              <UserPlus className="h-4 w-4 text-[#F43F5E]" /> Invite Member
            </h2>
            <input
              type="search"
              value={inviteSearch}
              onChange={(e) => void searchInvitees(e.target.value)}
              placeholder="Search member by name or username..."
              className="text-xs max-w-md"
            />
            {inviteCandidates.length > 0 && (
              <div className="space-y-1.5 max-w-md">
                {inviteCandidates.map((c) => (
                  <div
                    key={c.userId}
                    className="flex items-center justify-between rounded-xl border border-[#E2E8F0] px-3 py-2 text-xs"
                  >
                    <span>
                      <strong>{c.displayName}</strong> (@{c.username})
                    </span>
                    <button
                      type="button"
                      onClick={() => void inviteMember(c.userId)}
                      className="rounded-lg bg-[#F43F5E] px-3 py-1 font-semibold text-white"
                    >
                      Invite
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Join Requests */}
          <section className="rounded-2xl border border-[#E2E8F0] bg-white p-5 space-y-3">
            <h2 className="text-sm font-bold text-[#0F172A]">
              Pending Join Requests ({joinRequests.length})
            </h2>
            {joinRequests.length === 0 ? (
              <p className="text-xs text-[#64748B]">No pending requests.</p>
            ) : (
              <div className="space-y-2">
                {joinRequests.map((r) => (
                  <div
                    key={r.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-[#E2E8F0] p-3"
                  >
                    <div>
                      <p className="text-xs font-bold text-[#0F172A]">
                        {r.displayName} (@{r.username})
                      </p>
                      {r.note ? <p className="text-[11px] text-[#64748B]">{r.note}</p> : null}
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => void respondRequest(r.id, "ACCEPT")}
                        className="inline-flex h-8 items-center gap-1 rounded-lg bg-[#16A34A] px-3 text-xs font-semibold text-white"
                      >
                        <Check className="h-3.5 w-3.5" /> Approve
                      </button>
                      <button
                        type="button"
                        onClick={() => void respondRequest(r.id, "REJECT")}
                        className="inline-flex h-8 items-center rounded-lg border border-[#E2E8F0] px-3 text-xs font-semibold"
                      >
                        Reject
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Pinned Announcement & Roles (Admin/Owner only) */}
          {isAdmin && (
            <section className="rounded-2xl border border-[#E2E8F0] bg-white p-5 space-y-4">
              <form onSubmit={saveAnnouncement} className="space-y-2">
                <label className="text-sm font-bold text-[#0F172A]">Pinned Announcement</label>
                <textarea
                  value={announcement}
                  onChange={(e) => setAnnouncement(e.target.value)}
                  rows={2}
                  placeholder="Share an important group announcement..."
                  className="text-xs"
                />
                <button
                  type="submit"
                  className="h-9 rounded-xl bg-[#F43F5E] px-4 text-xs font-semibold text-white"
                >
                  Save Announcement
                </button>
              </form>

              <div className="border-t border-[#F1F5F9] pt-4 space-y-2">
                <h3 className="text-sm font-bold text-[#0F172A]">Member Roles</h3>
                {members
                  .filter((m) => m.role !== "OWNER")
                  .map((m) => (
                    <div
                      key={m.userId}
                      className="flex items-center justify-between rounded-xl border border-[#E2E8F0] px-3 py-2 text-xs"
                    >
                      <span>
                        <strong>{m.displayName}</strong> (@{m.username})
                      </span>
                      <select
                        value={m.role}
                        onChange={(e) =>
                          void changeRole(m.userId, e.target.value as "ADMIN" | "MODERATOR" | "MEMBER")
                        }
                        className="w-36 min-h-[32px] py-1 text-xs"
                      >
                        <option value="MEMBER">Member</option>
                        <option value="MODERATOR">Moderator</option>
                        <option value="ADMIN">Admin</option>
                      </select>
                    </div>
                  ))}
              </div>
            </section>
          )}
        </div>
      )}

      <ReportModal
        open={reportOpen}
        onClose={() => setReportOpen(false)}
        targetType="GROUP"
        targetId={group.id}
        title="Report Community Group"
      />
    </div>
  );
}

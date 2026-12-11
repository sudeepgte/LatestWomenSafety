"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  Check,
  FileText,
  Flag,
  Globe,
  Info,
  Lock,
  LogOut,
  MessageSquare,
  MoreHorizontal,
  Paperclip,
  Pencil,
  Pin,
  Search,
  Send,
  Shield,
  Trash2,
  UserCheck,
  UserMinus,
  UserPlus,
  Users,
} from "lucide-react";
import { api } from "@/lib/api-client";
import { useToasts } from "@/components/ui/toast";
import { CreatorAvatar, formatRelativeTime } from "@/components/creator-hub/avatar";
import { ConfirmDialog } from "@/components/creator-hub/confirm-dialog";
import { EmojiPicker, insertAtCursor } from "@/components/creator-hub/emoji-picker";
import { GroupFormModal } from "@/components/creator-hub/group-form-modal";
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
    privacy: "COMMUNITY" | "PRIVATE" | "INVITE_ONLY";
    guidelines: string | null;
    pinnedAnnouncement: string | null;
    status: string;
    memberCount: number;
    avatarUrl: string | null;
    coverUrl: string | null;
    myRole: "OWNER" | "ADMIN" | "MODERATOR" | "MEMBER" | null;
    isMember: boolean;
    hasPendingRequest: boolean;
    conversationId: string | null;
  };
  members: Array<{
    userId: string;
    role: string;
    joinedAt?: string;
    displayName: string;
    username: string;
    avatarUrl: string | null;
  }>;
  joinRequests: Array<{
    id: string;
    userId: string;
    note: string | null;
    createdAt?: string;
    displayName: string;
    username: string;
  }>;
  posts: CreatorPost[];
};

type GroupChatMessage = {
  id: string;
  senderId: string;
  senderName: string;
  senderUsername?: string;
  senderAvatarUrl?: string | null;
  parsed: {
    kind: string;
    text: string;
    attachment?: { fileId: string; fileName: string; mimeType: string; url?: string } | null;
  };
  createdAt: string;
};

type TabKey = "feed" | "chat" | "members" | "about" | "manage";

const PRIVACY_LABELS: Record<string, { label: string; Icon: typeof Globe }> = {
  COMMUNITY: { label: "Public Community", Icon: Globe },
  PRIVATE: { label: "Private Community", Icon: Lock },
  INVITE_ONLY: { label: "Invite Only", Icon: UserCheck },
};

export default function CreatorHubGroupDetailPage() {
  const { id } = useParams<{ id: string }>();
  const searchParams = useSearchParams();
  const router = useRouter();
  const push = useToasts((s) => s.push);

  const initialTabParam = searchParams.get("tab");
  const initialTab: TabKey =
    initialTabParam === "chat" ||
    initialTabParam === "members" ||
    initialTabParam === "about" ||
    initialTabParam === "manage"
      ? initialTabParam
      : "feed";

  const [data, setData] = useState<GroupDetailResponse | null>(null);
  const [myUserId, setMyUserId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<TabKey>(initialTab);
  const [reportOpen, setReportOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  const [confirmState, setConfirmState] = useState<{
    type: "leave" | "delete" | "remove-member";
    memberUserId?: string;
    memberName?: string;
  } | null>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);

  // Members search
  const [memberSearch, setMemberSearch] = useState("");

  // Group Chat state
  const [chatMessages, setChatMessages] = useState<GroupChatMessage[]>([]);
  const [chatText, setChatText] = useState("");
  const [sendingChat, setSendingChat] = useState(false);
  const [chatInfoOpen, setChatInfoOpen] = useState(true);
  const [uploadingAttachment, setUploadingAttachment] = useState(false);
  const chatInputRef = useRef<HTMLInputElement | null>(null);
  const chatAttachmentRef = useRef<HTMLInputElement | null>(null);
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  // Admin management state
  const [announcement, setAnnouncement] = useState("");
  const [inviteSearch, setInviteSearch] = useState("");
  const [inviteCandidates, setInviteCandidates] = useState<
    Array<{ userId: string; displayName: string; username: string; avatarUrl: string | null }>
  >([]);

  const loadGroup = useCallback(async () => {
    setLoading(true);
    try {
      const [res, meRes] = await Promise.all([
        api<GroupDetailResponse>(`/api/creator-hub/groups/${id}`),
        api<{ profile: { userId: string } }>("/api/creator-hub/profiles/me").catch(() => null),
      ]);
      setData(res);
      if (meRes?.profile?.userId) setMyUserId(meRes.profile.userId);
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
      const res = await api<{ messages: GroupChatMessage[] }>(
        `/api/creator-hub/conversations/${convId}`,
      );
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

  useEffect(() => {
    if (tab === "chat") {
      chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [tab, chatMessages.length]);

  useEffect(() => {
    if (!moreMenuOpen) return;
    const close = () => setMoreMenuOpen(false);
    window.addEventListener("click", close);
    return () => window.removeEventListener("click", close);
  }, [moreMenuOpen]);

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

  const sendChatAttachment = async (file: File | null) => {
    if (!file || !data?.group.conversationId) return;
    setUploadingAttachment(true);
    try {
      const form = new FormData();
      form.append("file", file);
      form.append("purpose", "creator_hub_chat_media");
      const upRes = await fetch("/api/creator-hub/upload", { method: "POST", body: form });
      const upJson = (await upRes.json()) as {
        data?: { id: string; fileName: string; mimeType: string };
        error?: { message?: string };
      };
      if (!upRes.ok || !upJson.data) {
        throw new Error(upJson.error?.message || "Upload failed.");
      }
      await api(`/api/creator-hub/conversations/${data.group.conversationId}/messages`, {
        method: "POST",
        body: JSON.stringify({
          text: chatText.trim() || undefined,
          attachment: {
            fileId: upJson.data.id,
            fileName: upJson.data.fileName,
            mimeType: upJson.data.mimeType,
          },
        }),
      });
      setChatText("");
      await loadChat(data.group.conversationId);
    } catch (err) {
      push(err instanceof Error ? err.message : "Failed to send attachment.", "err");
    } finally {
      setUploadingAttachment(false);
    }
  };

  const joinGroup = async () => {
    try {
      const res = await api<{ joined: boolean }>(`/api/creator-hub/groups/${id}/join`, {
        method: "POST",
        body: JSON.stringify({}),
      });
      push(res.joined ? "Joined community group!" : "Join request sent for approval.", "ok");
      await loadGroup();
    } catch (err) {
      push(err instanceof Error ? err.message : "Failed to join group.", "err");
    }
  };

  const executeConfirm = async () => {
    if (!confirmState) return;
    setConfirmBusy(true);
    try {
      if (confirmState.type === "leave") {
        await api(`/api/creator-hub/groups/${id}/leave`, { method: "POST" });
        push("Left community group.", "ok");
        router.push("/dashboard/creator-hub/groups");
      } else if (confirmState.type === "delete") {
        await api(`/api/creator-hub/groups/${id}`, { method: "DELETE" });
        push("Community group deleted.", "ok");
        router.push("/dashboard/creator-hub/groups");
      } else if (confirmState.type === "remove-member" && confirmState.memberUserId) {
        await api(`/api/creator-hub/groups/${id}/members/${confirmState.memberUserId}`, {
          method: "DELETE",
        });
        push(`Removed ${confirmState.memberName || "member"}.`, "ok");
        setConfirmState(null);
        await loadGroup();
      }
    } catch (err) {
      push(err instanceof Error ? err.message : "Action failed.", "err");
    } finally {
      setConfirmBusy(false);
    }
  };

  const respondRequest = async (reqId: string, decision: "ACCEPT" | "REJECT") => {
    try {
      await api(`/api/creator-hub/groups/${id}/requests/${reqId}`, {
        method: "POST",
        body: JSON.stringify({ decision }),
      });
      push(decision === "ACCEPT" ? "Member approved." : "Request declined.", "ok");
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
      push("Pinned announcement updated.", "ok");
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
        members: Array<{
          userId: string;
          displayName: string;
          username: string;
          avatarUrl: string | null;
        }>;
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
      push("Invitation sent.", "ok");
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
      push("Member role updated.", "ok");
      await loadGroup();
    } catch (err) {
      push(err instanceof Error ? err.message : "Failed to update role.", "err");
    }
  };

  if (loading) {
    return (
      <div className="w-full space-y-4">
        <div className="h-44 animate-pulse rounded-2xl border border-[#E2E8F0] bg-white" />
        <div className="h-64 animate-pulse rounded-2xl border border-[#E2E8F0] bg-white" />
      </div>
    );
  }

  if (!data) return null;

  const { group, members, joinRequests, posts } = data;
  const isOwner = group.myRole === "OWNER";
  const isAdmin = isOwner || group.myRole === "ADMIN";
  const isMod = isAdmin || group.myRole === "MODERATOR";
  const privMeta = PRIVACY_LABELS[group.privacy] ?? PRIVACY_LABELS.COMMUNITY;
  const PrivIcon = privMeta.Icon;

  const filteredMembers = members.filter((m) => {
    const term = memberSearch.trim().toLowerCase();
    if (!term) return true;
    return (
      m.displayName.toLowerCase().includes(term) || m.username.toLowerCase().includes(term)
    );
  });

  return (
    <div className="w-full space-y-5">
      <Link
        href="/dashboard/creator-hub/groups"
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#E11D48] hover:underline"
      >
        <ArrowLeft className="h-3.5 w-3.5" /> Back to Communities
      </Link>

      {/* Group Identity Header */}
      <section className="overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white shadow-2xs">
        {group.coverUrl && (
          <div className="h-32 sm:h-40 w-full overflow-hidden bg-[#0F172A]">
            <img src={group.coverUrl} alt={group.name} className="h-full w-full object-cover" />
          </div>
        )}
        <div className="p-5 sm:p-6 space-y-4">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div className="flex items-start gap-4 min-w-0">
              <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-[#FECDD3] bg-[#FFF1F2]">
                {group.avatarUrl ? (
                  <img
                    src={group.avatarUrl}
                    alt={group.name}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <Users className="h-7 w-7 text-[#F43F5E]" />
                )}
              </div>

              <div className="min-w-0 space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full bg-[#FFF1F2] border border-[#FECDD3] px-2.5 py-0.5 text-[11px] font-semibold text-[#E11D48]">
                    {group.category}
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#F8FAFC] border border-[#E2E8F0] px-2.5 py-0.5 text-[11px] font-semibold text-[#334155]">
                    <PrivIcon className="h-3 w-3 text-[#64748B]" /> {privMeta.label}
                  </span>
                  {group.myRole && (
                    <span className="rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                      {group.myRole}
                    </span>
                  )}
                  <span className="text-xs font-semibold text-[#64748B]">
                    {group.memberCount} {group.memberCount === 1 ? "member" : "members"}
                  </span>
                </div>

                <h1 className="text-xl sm:text-2xl font-bold text-[#0F172A] break-words">
                  {group.name}
                </h1>
                <p className="text-sm text-[#334155] max-w-3xl leading-relaxed">
                  {group.description}
                </p>
              </div>
            </div>

            {/* Organized Header Actions */}
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {group.isMember ? (
                <>
                  {tab !== "chat" && (
                    <button
                      type="button"
                      onClick={() => setTab("chat")}
                      className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#F43F5E] px-4 text-xs font-semibold text-white hover:bg-[#E11D48] transition shadow-xs"
                    >
                      <MessageSquare className="h-3.5 w-3.5" /> Open Chat
                    </button>
                  )}
                  {isAdmin && (
                    <button
                      type="button"
                      onClick={() => setEditOpen(true)}
                      className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[#FECDD3] bg-[#FFF1F2] px-3.5 text-xs font-semibold text-[#E11D48] hover:bg-[#FFE4E6] transition"
                    >
                      <Pencil className="h-3.5 w-3.5" /> Edit Group
                    </button>
                  )}
                </>
              ) : group.hasPendingRequest ? (
                <span className="inline-flex h-10 items-center rounded-xl border border-amber-200 bg-amber-50 px-4 text-xs font-semibold text-amber-700">
                  Request Pending
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() => void joinGroup()}
                  className="inline-flex h-10 items-center rounded-xl bg-[#F43F5E] px-4 text-xs font-semibold text-white hover:bg-[#E11D48] transition shadow-xs"
                >
                  {group.privacy === "COMMUNITY" ? "Join Group" : "Request to Join"}
                </button>
              )}

              {/* Compact More Options Menu */}
              <div className="relative">
                <button
                  type="button"
                  aria-label="More group options"
                  onClick={(e) => {
                    e.stopPropagation();
                    setMoreMenuOpen((v) => !v);
                  }}
                  className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[#E2E8F0] bg-white text-[#334155] hover:border-[#FECDD3] hover:text-[#E11D48] transition"
                >
                  <MoreHorizontal className="h-4 w-4" />
                </button>
                {moreMenuOpen && (
                  <div
                    onClick={(e) => e.stopPropagation()}
                    className="absolute right-0 top-11 z-20 w-44 rounded-xl border border-[#E2E8F0] bg-white p-1.5 shadow-lg text-xs"
                  >
                    {group.isMember && !isOwner && (
                      <button
                        type="button"
                        onClick={() => {
                          setMoreMenuOpen(false);
                          setConfirmState({ type: "leave" });
                        }}
                        className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left font-medium text-[#334155] hover:bg-[#FFF1F2] hover:text-[#E11D48]"
                      >
                        <LogOut className="h-3.5 w-3.5" /> Leave Group
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setMoreMenuOpen(false);
                        setReportOpen(true);
                      }}
                      className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left font-medium text-[#334155] hover:bg-[#FFF1F2] hover:text-[#E11D48]"
                    >
                      <Flag className="h-3.5 w-3.5" /> Report Group
                    </button>
                    {isOwner && (
                      <button
                        type="button"
                        onClick={() => {
                          setMoreMenuOpen(false);
                          setConfirmState({ type: "delete" });
                        }}
                        className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left font-medium text-[#DC2626] hover:bg-red-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" /> Delete Group
                      </button>
                    )}
                  </div>
                )}
              </div>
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
        </div>
      </section>

      {/* Navigation Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto border-b border-[#E2E8F0] pb-3 scrollbar-none">
        {(
          [
            { key: "feed", label: "Discussion", show: true },
            { key: "chat", label: "Group Chat", show: group.isMember, Icon: MessageSquare },
            { key: "members", label: `Members (${members.length})`, show: true, Icon: Users },
            { key: "about", label: "About", show: true, Icon: Info },
            {
              key: "manage",
              label: `Manage (${joinRequests.length})`,
              show: isMod,
              Icon: Shield,
            },
          ] as Array<{ key: TabKey; label: string; show: boolean; Icon?: typeof Users }>
        )
          .filter((t) => t.show)
          .map((t) => {
            const Icon = t.Icon;
            const active = tab === t.key;
            return (
              <button
                key={t.key}
                type="button"
                onClick={() => setTab(t.key)}
                className={`inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl px-4 text-xs font-semibold border transition ${
                  active
                    ? "bg-[#FFF1F2] border-[#FECDD3] text-[#E11D48]"
                    : "bg-white border-[#E2E8F0] text-[#334155] hover:border-[#FECDD3]"
                }`}
              >
                {Icon && <Icon className="h-3.5 w-3.5" />}
                {t.label}
              </button>
            );
          })}
      </div>

      {/* DISCUSSION TAB */}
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
                ? "No discussions in this community yet. Start the conversation!"
                : "Join this private community to view and share discussions."}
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

      {/* GROUP CHAT TAB */}
      {tab === "chat" && group.isMember && (
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_280px] gap-4">
          <div className="flex h-[560px] flex-col overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white shadow-2xs">
            {/* Chat Header */}
            <div className="flex items-center justify-between border-b border-[#E2E8F0] px-4 py-3 shrink-0 bg-white">
              <div className="flex items-center gap-3 min-w-0">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full border border-[#FECDD3] bg-[#FFF1F2]">
                  {group.avatarUrl ? (
                    <img src={group.avatarUrl} alt={group.name} className="h-full w-full object-cover" />
                  ) : (
                    <Users className="h-4 w-4 text-[#F43F5E]" />
                  )}
                </div>
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold text-[#0F172A]">{group.name}</p>
                  <p className="text-[11px] text-[#64748B]">
                    {group.memberCount} {group.memberCount === 1 ? "member" : "members"}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setChatInfoOpen((v) => !v)}
                aria-label="Toggle group info"
                className={`inline-flex h-9 items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition ${
                  chatInfoOpen
                    ? "bg-[#FFF1F2] border-[#FECDD3] text-[#E11D48]"
                    : "bg-white border-[#E2E8F0] text-[#334155]"
                }`}
              >
                <Info className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Group Info</span>
              </button>
            </div>

            {/* Messages Area */}
            <div className="flex-1 overflow-y-auto bg-[#F8FAFC]/60 p-4 space-y-3">
              {chatMessages.length === 0 ? (
                <div className="flex h-full flex-col items-center justify-center text-center space-y-2">
                  <MessageSquare className="h-8 w-8 text-[#F43F5E]" />
                  <p className="text-sm font-semibold text-[#0F172A]">Start the group chat</p>
                  <p className="text-xs text-[#64748B]">
                    Send a message to connect with members of {group.name}.
                  </p>
                </div>
              ) : (
                chatMessages.map((m) => {
                  const isMine = Boolean(myUserId && m.senderId === myUserId);
                  return (
                    <div
                      key={m.id}
                      className={`flex items-end gap-2 ${isMine ? "justify-end" : "justify-start"}`}
                    >
                      {!isMine && (
                        <CreatorAvatar
                          src={m.senderAvatarUrl}
                          name={m.senderName}
                          size="xs"
                          className="mb-1 shrink-0"
                        />
                      )}
                      <div
                        className={`max-w-[78%] sm:max-w-[68%] rounded-2xl px-3.5 py-2.5 text-sm shadow-2xs ${
                          isMine
                            ? "bg-[#F43F5E] text-white rounded-br-sm"
                            : "bg-white border border-[#E2E8F0] text-[#0F172A] rounded-bl-sm"
                        }`}
                      >
                        {!isMine && (
                          <p className="mb-0.5 text-[11px] font-bold text-[#E11D48]">
                            {m.senderName}
                          </p>
                        )}
                        {m.parsed.attachment && (
                          <a
                            href={
                              m.parsed.attachment.url ||
                              `/api/creator-hub/media/${m.parsed.attachment.fileId}`
                            }
                            target="_blank"
                            rel="noreferrer"
                            className={`mb-1.5 flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold underline ${
                              isMine ? "bg-white/15 text-white" : "bg-[#F8FAFC] text-[#E11D48]"
                            }`}
                          >
                            <FileText className="h-3.5 w-3.5 shrink-0" />
                            <span className="truncate">{m.parsed.attachment.fileName}</span>
                          </a>
                        )}
                        {m.parsed.text && (
                          <p className="break-words whitespace-pre-wrap leading-relaxed">
                            {m.parsed.text}
                          </p>
                        )}
                        <p
                          className={`mt-1 text-[10px] ${
                            isMine ? "text-white/75 text-right" : "text-[#94A3B8]"
                          }`}
                        >
                          {new Date(m.createdAt).toLocaleTimeString("en-IN", {
                            hour: "numeric",
                            minute: "2-digit",
                          })}
                        </p>
                      </div>
                    </div>
                  );
                })
              )}
              <div ref={chatEndRef} />
            </div>

            {/* Sticky Message Composer */}
            <form
              onSubmit={sendGroupChat}
              className="flex items-center gap-2 border-t border-[#E2E8F0] bg-white px-3.5 py-3 shrink-0"
            >
              <EmojiPicker
                onSelect={(em) =>
                  insertAtCursor(chatInputRef.current, chatText, em, setChatText)
                }
              />
              <button
                type="button"
                disabled={uploadingAttachment}
                onClick={() => chatAttachmentRef.current?.click()}
                aria-label="Attach file"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#E2E8F0] text-[#64748B] hover:border-[#FECDD3] hover:text-[#E11D48] transition"
              >
                <Paperclip className="h-4 w-4" />
              </button>
              <input
                ref={chatAttachmentRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,application/pdf"
                className="hidden"
                onChange={(e) => void sendChatAttachment(e.target.files?.[0] || null)}
              />
              <input
                ref={chatInputRef}
                type="text"
                value={chatText}
                onChange={(e) => setChatText(e.target.value)}
                placeholder="Write a message to the group..."
                className="!min-h-[42px] text-sm flex-1"
              />
              <button
                type="submit"
                disabled={sendingChat || !chatText.trim()}
                className="inline-flex h-[42px] shrink-0 items-center gap-1.5 rounded-xl bg-[#F43F5E] px-4 text-xs font-semibold text-white hover:bg-[#E11D48] disabled:opacity-50 transition"
              >
                <Send className="h-4 w-4" /> Send
              </button>
            </form>
          </div>

          {/* Collapsible Group Info Side Panel */}
          {chatInfoOpen && (
            <aside className="rounded-2xl border border-[#E2E8F0] bg-white p-4 space-y-4 h-fit">
              <div className="space-y-1">
                <h3 className="text-xs font-bold uppercase tracking-wide text-[#64748B]">
                  About Group
                </h3>
                <p className="text-xs leading-relaxed text-[#334155]">{group.description}</p>
              </div>
              {group.guidelines && (
                <div className="space-y-1 border-t border-[#F1F5F9] pt-3">
                  <h3 className="text-xs font-bold uppercase tracking-wide text-[#64748B]">
                    Guidelines
                  </h3>
                  <p className="text-xs leading-relaxed text-[#334155]">{group.guidelines}</p>
                </div>
              )}
              <div className="space-y-2 border-t border-[#F1F5F9] pt-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold uppercase tracking-wide text-[#64748B]">
                    Members ({members.length})
                  </h3>
                  <button
                    type="button"
                    onClick={() => setTab("members")}
                    className="text-[11px] font-semibold text-[#E11D48] hover:underline"
                  >
                    View all
                  </button>
                </div>
                <div className="space-y-2">
                  {members.slice(0, 5).map((m) => (
                    <Link
                      key={m.userId}
                      href={`/dashboard/creator-hub/profile/${m.username}`}
                      className="flex items-center gap-2 rounded-lg p-1 hover:bg-[#F8FAFC]"
                    >
                      <CreatorAvatar src={m.avatarUrl} name={m.displayName} size="xs" />
                      <span className="truncate text-xs font-medium text-[#0F172A] flex-1">
                        {m.displayName}
                      </span>
                      <span className="text-[10px] font-semibold text-[#64748B]">{m.role}</span>
                    </Link>
                  ))}
                </div>
              </div>
            </aside>
          )}
        </div>
      )}

      {/* MEMBERS DIRECTORY TAB */}
      {tab === "members" && (
        <div className="space-y-4">
          <div className="relative max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#94A3B8]" />
            <input
              type="search"
              value={memberSearch}
              onChange={(e) => setMemberSearch(e.target.value)}
              placeholder="Search members by name or @username..."
              className="has-left-icon !min-h-[40px] text-xs"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {filteredMembers.map((m) => (
              <div
                key={m.userId}
                className="flex items-center justify-between gap-3 rounded-2xl border border-[#E2E8F0] bg-white p-3.5 hover:border-[#FECDD3] transition"
              >
                <Link
                  href={`/dashboard/creator-hub/profile/${m.username}`}
                  className="flex items-center gap-3 min-w-0 flex-1"
                >
                  <CreatorAvatar src={m.avatarUrl} name={m.displayName} size="sm" />
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#0F172A] truncate">{m.displayName}</p>
                    <p className="text-xs text-[#64748B] truncate">@{m.username}</p>
                  </div>
                </Link>
                <div className="flex items-center gap-1.5 shrink-0">
                  <span className="rounded-full bg-[#FFF1F2] border border-[#FECDD3] px-2.5 py-0.5 text-[10px] font-bold text-[#E11D48]">
                    {m.role}
                  </span>
                  {isAdmin && m.role !== "OWNER" && m.userId !== myUserId && (
                    <button
                      type="button"
                      aria-label={`Remove ${m.displayName}`}
                      onClick={() =>
                        setConfirmState({
                          type: "remove-member",
                          memberUserId: m.userId,
                          memberName: m.displayName,
                        })
                      }
                      className="rounded-lg p-1.5 text-[#64748B] hover:bg-red-50 hover:text-[#DC2626] transition"
                    >
                      <UserMinus className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ABOUT TAB */}
      {tab === "about" && (
        <div className="grid gap-4 md:grid-cols-2">
          <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 space-y-2">
            <h2 className="text-sm font-bold text-[#0F172A]">About This Community</h2>
            <p className="text-sm leading-relaxed text-[#334155]">{group.description}</p>
          </div>
          <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 space-y-3">
            <h2 className="text-sm font-bold text-[#0F172A]">Guidelines &amp; Privacy</h2>
            <p className="text-xs text-[#64748B]">
              Visibility: <strong className="text-[#0F172A]">{privMeta.label}</strong>
            </p>
            <p className="text-xs leading-relaxed text-[#334155]">
              {group.guidelines || "Be respectful, supportive, and protect member privacy."}
            </p>
          </div>
        </div>
      )}

      {/* MANAGE TAB */}
      {tab === "manage" && isMod && (
        <div className="space-y-5">
          {/* Invite Member */}
          <section className="rounded-2xl border border-[#E2E8F0] bg-white p-5 space-y-3">
            <h2 className="flex items-center gap-2 text-sm font-bold text-[#0F172A]">
              <UserPlus className="h-4 w-4 text-[#F43F5E]" /> Invite Member
            </h2>
            <div className="relative max-w-md">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#94A3B8]" />
              <input
                type="search"
                value={inviteSearch}
                onChange={(e) => void searchInvitees(e.target.value)}
                placeholder="Search member by name or username..."
                className="has-left-icon text-xs"
              />
            </div>
            {inviteCandidates.length > 0 && (
              <div className="space-y-1.5 max-w-md">
                {inviteCandidates.map((c) => (
                  <div
                    key={c.userId}
                    className="flex items-center justify-between rounded-xl border border-[#E2E8F0] px-3 py-2 text-xs"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <CreatorAvatar src={c.avatarUrl} name={c.displayName} size="xs" />
                      <div className="min-w-0">
                        <p className="font-semibold text-[#0F172A] truncate">{c.displayName}</p>
                        <p className="text-[11px] text-[#64748B] truncate">@{c.username}</p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => void inviteMember(c.userId)}
                      className="rounded-lg bg-[#F43F5E] px-3 py-1.5 font-semibold text-white hover:bg-[#E11D48] transition"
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
              Pending Membership Requests ({joinRequests.length})
            </h2>
            {joinRequests.length === 0 ? (
              <p className="text-xs text-[#64748B]">No pending requests.</p>
            ) : (
              <div className="space-y-2">
                {joinRequests.map((r) => (
                  <div
                    key={r.id}
                    className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-3 rounded-xl border border-[#E2E8F0] p-3"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-[#0F172A]">
                        {r.displayName}{" "}
                        <span className="font-normal text-[#64748B]">@{r.username}</span>
                        {r.createdAt ? (
                          <span className="font-normal text-[#94A3B8]">
                            {" "}
                            · {formatRelativeTime(r.createdAt)}
                          </span>
                        ) : null}
                      </p>
                      {r.note ? <p className="mt-0.5 text-[11px] text-[#64748B]">{r.note}</p> : null}
                    </div>
                    <div className="flex gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => void respondRequest(r.id, "ACCEPT")}
                        className="inline-flex h-9 items-center gap-1 rounded-xl bg-[#F43F5E] px-3.5 text-xs font-semibold text-white hover:bg-[#E11D48] transition"
                      >
                        <Check className="h-3.5 w-3.5" /> Accept
                      </button>
                      <button
                        type="button"
                        onClick={() => void respondRequest(r.id, "REJECT")}
                        className="inline-flex h-9 items-center rounded-xl border border-[#E2E8F0] bg-white px-3.5 text-xs font-semibold text-[#334155] hover:bg-[#F8FAFC] transition"
                      >
                        Decline
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Pinned Announcement & Member Roles (Admin/Owner only) */}
          {isAdmin && (
            <section className="rounded-2xl border border-[#E2E8F0] bg-white p-5 space-y-5">
              <form onSubmit={saveAnnouncement} className="space-y-2.5">
                <label htmlFor="pinned-announcement-input" className="text-sm font-bold text-[#0F172A]">
                  Pinned Announcement
                </label>
                <textarea
                  id="pinned-announcement-input"
                  value={announcement}
                  onChange={(e) => setAnnouncement(e.target.value)}
                  rows={2}
                  placeholder="Share an important group announcement..."
                  className="text-xs"
                />
                <button
                  type="submit"
                  className="h-9 rounded-xl bg-[#F43F5E] px-4 text-xs font-semibold text-white hover:bg-[#E11D48] transition"
                >
                  Save Announcement
                </button>
              </form>

              <div className="border-t border-[#F1F5F9] pt-4 space-y-2">
                <h3 className="text-sm font-bold text-[#0F172A]">Member Roles</h3>
                {members.filter((m) => m.role !== "OWNER").length === 0 ? (
                  <p className="text-xs text-[#64748B]">No other members yet.</p>
                ) : (
                  members
                    .filter((m) => m.role !== "OWNER")
                    .map((m) => (
                      <div
                        key={m.userId}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E2E8F0] px-3 py-2 text-xs"
                      >
                        <span>
                          <strong>{m.displayName}</strong> (@{m.username})
                        </span>
                        <select
                          value={m.role}
                          onChange={(e) =>
                            void changeRole(
                              m.userId,
                              e.target.value as "ADMIN" | "MODERATOR" | "MEMBER",
                            )
                          }
                          className="!w-36 !min-h-[34px] py-1 text-xs"
                        >
                          <option value="MEMBER">Member</option>
                          <option value="MODERATOR">Moderator</option>
                          <option value="ADMIN">Admin</option>
                        </select>
                      </div>
                    ))
                )}
              </div>
            </section>
          )}
        </div>
      )}

      {/* Edit Group Modal */}
      <GroupFormModal
        open={editOpen}
        mode="edit"
        initialData={{
          id: group.id,
          name: group.name,
          description: group.description,
          category: group.category,
          privacy: group.privacy,
          guidelines: group.guidelines,
          avatarUrl: group.avatarUrl,
        }}
        onClose={() => setEditOpen(false)}
        onSaved={() => void loadGroup()}
      />

      {/* Confirm Leave / Delete / Remove Member */}
      <ConfirmDialog
        open={Boolean(confirmState)}
        title={
          confirmState?.type === "delete"
            ? `Delete "${group.name}"?`
            : confirmState?.type === "remove-member"
              ? `Remove ${confirmState.memberName}?`
              : `Leave "${group.name}"?`
        }
        description={
          confirmState?.type === "delete"
            ? "This will permanently archive the community group and remove access to its discussions and chat."
            : confirmState?.type === "remove-member"
              ? "They will be removed from this group and lose access to group chat and private posts."
              : "You will no longer receive updates or access private discussions unless you rejoin."
        }
        confirmLabel={
          confirmState?.type === "delete"
            ? "Delete Group"
            : confirmState?.type === "remove-member"
              ? "Remove Member"
              : "Leave Group"
        }
        destructive={confirmState?.type === "delete" || confirmState?.type === "remove-member"}
        loading={confirmBusy}
        onConfirm={() => void executeConfirm()}
        onCancel={() => setConfirmState(null)}
      />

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

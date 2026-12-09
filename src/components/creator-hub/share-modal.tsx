"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Copy, Loader2, Search, Send, Share2, Users, X } from "lucide-react";
import { api } from "@/lib/api-client";
import { useToasts } from "@/components/ui/toast";
import { EmojiPicker, insertAtCursor } from "./emoji-picker";
import type { CreatorPost } from "./types";

type ConversationOption = {
  id: string;
  kind: "DIRECT" | "GROUP";
  title: string;
  subtitle: string;
  avatarUrl: string | null;
};

type GroupOption = {
  id: string;
  name: string;
  memberCount: number;
  isMember: boolean;
};

type MemberOption = {
  id: string;
  displayName: string;
  username: string;
  avatarUrl: string | null;
};

export function ShareModal({
  open,
  onClose,
  post,
  onShared,
}: {
  open: boolean;
  onClose: () => void;
  post: CreatorPost | null;
  onShared?: (addedCount: number) => void;
}) {
  const push = useToasts((s) => s.push);
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [conversations, setConversations] = useState<ConversationOption[]>([]);
  const [members, setMembers] = useState<MemberOption[]>([]);
  const [groups, setGroups] = useState<GroupOption[]>([]);
  const [selectedConvs, setSelectedConvs] = useState<string[]>([]);
  const [selectedUsers, setSelectedUsers] = useState<string[]>([]);
  const [selectedGroups, setSelectedGroups] = useState<string[]>([]);
  const [note, setNote] = useState("");
  const [search, setSearch] = useState("");
  const [copied, setCopied] = useState(false);
  const noteRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
    setLoading(true);
    setSelectedConvs([]);
    setSelectedUsers([]);
    setSelectedGroups([]);
    setNote("");
    Promise.all([
      api<ConversationOption[]>("/api/creator-hub/conversations"),
      api<{ groups: GroupOption[] }>("/api/creator-hub/groups?filter=my"),
      api<{ profile: { userId: string } }>("/api/creator-hub/profiles/me").then((p) =>
        api<{ followers: MemberOption[]; following: MemberOption[] }>(
          `/api/creator-hub/profiles/${p.profile.userId}/connections`,
        ),
      ),
    ])
      .then(([convs, grpRes, conns]) => {
        setConversations(convs);
        setGroups(grpRes.groups.filter((g) => g.isMember));
        const dedup = new Map<string, MemberOption>();
        for (const m of [...conns.following, ...conns.followers]) {
          dedup.set(m.id, m);
        }
        setMembers(Array.from(dedup.values()));
      })
      .catch(() => {
        setConversations([]);
        setGroups([]);
        setMembers([]);
      })
      .finally(() => setLoading(false));
  }, [open]);

  if (!open || !post) return null;

  const canCopyLink = post.audience === "COMMUNITY";
  const postUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}/dashboard/creator-hub?post=${post.id}`
      : "";

  const toggleItem = (id: string, setter: React.Dispatch<React.SetStateAction<string[]>>) => {
    setter((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const copyLink = async () => {
    if (!canCopyLink) return;
    try {
      await navigator.clipboard.writeText(postUrl);
      setCopied(true);
      push("Permitted content link copied.");
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      push("Could not copy link.", "err");
    }
  };

  const totalSelected = selectedConvs.length + selectedUsers.length + selectedGroups.length;

  const handleShare = async () => {
    if (totalSelected === 0) {
      push("Select at least one member, conversation, or group.", "err");
      return;
    }
    setSending(true);
    try {
      const res = await api<{ sharedCount: number }>("/api/creator-hub/share", {
        method: "POST",
        body: JSON.stringify({
          postId: post.id,
          conversationIds: selectedConvs,
          recipientUserIds: selectedUsers,
          groupIds: selectedGroups,
          message: note.trim() || undefined,
        }),
      });
      push(`Shared with ${res.sharedCount} recipient${res.sharedCount === 1 ? "" : "s"}.`);
      onShared?.(res.sharedCount);
      onClose();
    } catch (err) {
      push(err instanceof Error ? err.message : "Failed to share content.", "err");
    } finally {
      setSending(false);
    }
  };

  const q = search.trim().toLowerCase();
  const filteredConvs = conversations.filter(
    (c) => !q || c.title.toLowerCase().includes(q) || c.subtitle.toLowerCase().includes(q),
  );
  const filteredMembers = members.filter(
    (m) => !q || m.displayName.toLowerCase().includes(q) || m.username.toLowerCase().includes(q),
  );
  const filteredGroups = groups.filter((g) => !q || g.name.toLowerCase().includes(q));

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#0F172A]/50 p-0 sm:p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Share Content"
    >
      <div className="w-full sm:max-w-lg rounded-t-2xl sm:rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-xl space-y-3.5 max-h-[88vh] flex flex-col">
        <div className="flex justify-center sm:hidden shrink-0">
          <span className="h-1 w-10 rounded-full bg-[#CBD5E1]" />
        </div>

        <div className="flex items-center justify-between border-b border-[#F1F5F9] pb-3 shrink-0">
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#FFF1F2] text-[#E11D48]">
              <Share2 className="h-4 w-4" />
            </span>
            <div>
              <h3 className="text-base font-bold text-[#0F172A]">Share</h3>
              <p className="text-[11px] text-[#64748B]">
                Send to eligible members, chats, or community groups.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close share dialog"
            className="rounded-lg p-1.5 text-[#64748B] hover:bg-[#F8FAFC]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="relative shrink-0">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#94A3B8]" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search members, conversations, or groups..."
            className="has-left-icon min-h-[38px] py-1.5 text-xs"
          />
        </div>

        <div className="flex-1 overflow-y-auto space-y-4 pr-1">
          {loading ? (
            <div className="py-8 text-center text-xs text-[#64748B]">Loading recipients...</div>
          ) : (
            <>
              {filteredMembers.length > 0 && (
                <div className="space-y-2">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                    Followers &amp; Following
                  </p>
                  <div className="space-y-1.5">
                    {filteredMembers.map((m) => {
                      const checked = selectedUsers.includes(m.id);
                      return (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => toggleItem(m.id, setSelectedUsers)}
                          className={`flex w-full items-center justify-between rounded-xl border px-3 py-2 text-left transition ${
                            checked
                              ? "border-[#FECDD3] bg-[#FFF1F2]"
                              : "border-[#E2E8F0] bg-white hover:bg-[#F8FAFC]"
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-[#FFF1F2] text-xs font-bold text-[#E11D48]">
                              {m.displayName.slice(0, 2).toUpperCase()}
                            </span>
                            <div className="min-w-0">
                              <p className="text-xs font-bold text-[#0F172A] truncate">{m.displayName}</p>
                              <p className="text-[11px] text-[#64748B] truncate">@{m.username}</p>
                            </div>
                          </div>
                          <span
                            className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${
                              checked
                                ? "border-[#F43F5E] bg-[#F43F5E] text-white"
                                : "border-[#CBD5E1] bg-white"
                            }`}
                          >
                            {checked ? <Check className="h-3 w-3" /> : null}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="space-y-2">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                  Recent Conversations
                </p>
                {filteredConvs.length === 0 ? (
                  <p className="text-xs text-[#94A3B8]">No recent conversations.</p>
                ) : (
                  <div className="space-y-1.5">
                    {filteredConvs.map((c) => {
                      const checked = selectedConvs.includes(c.id);
                      return (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => toggleItem(c.id, setSelectedConvs)}
                          className={`flex w-full items-center justify-between rounded-xl border px-3 py-2 text-left transition ${
                            checked
                              ? "border-[#FECDD3] bg-[#FFF1F2]"
                              : "border-[#E2E8F0] bg-white hover:bg-[#F8FAFC]"
                          }`}
                        >
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-[#0F172A] truncate">{c.title}</p>
                            <p className="text-[11px] text-[#64748B] truncate">{c.subtitle}</p>
                          </div>
                          <span
                            className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${
                              checked
                                ? "border-[#F43F5E] bg-[#F43F5E] text-white"
                                : "border-[#CBD5E1] bg-white"
                            }`}
                          >
                            {checked ? <Check className="h-3 w-3" /> : null}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {filteredGroups.length > 0 && (
                <div className="space-y-2">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                    Community Groups
                  </p>
                  <div className="space-y-1.5">
                    {filteredGroups.map((g) => {
                      const checked = selectedGroups.includes(g.id);
                      return (
                        <button
                          key={g.id}
                          type="button"
                          onClick={() => toggleItem(g.id, setSelectedGroups)}
                          className={`flex w-full items-center justify-between rounded-xl border px-3 py-2 text-left transition ${
                            checked
                              ? "border-[#FECDD3] bg-[#FFF1F2]"
                              : "border-[#E2E8F0] bg-white hover:bg-[#F8FAFC]"
                          }`}
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <Users className="h-4 w-4 shrink-0 text-[#F43F5E]" />
                            <div className="min-w-0">
                              <p className="text-xs font-bold text-[#0F172A] truncate">{g.name}</p>
                              <p className="text-[11px] text-[#64748B]">{g.memberCount} members</p>
                            </div>
                          </div>
                          <span
                            className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${
                              checked
                                ? "border-[#F43F5E] bg-[#F43F5E] text-white"
                                : "border-[#CBD5E1] bg-white"
                            }`}
                          >
                            {checked ? <Check className="h-3 w-3" /> : null}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        <div className="space-y-2.5 border-t border-[#F1F5F9] pt-3 shrink-0">
          <div className="flex items-center gap-1.5">
            <EmojiPicker onSelect={(em) => insertAtCursor(noteRef.current, note, em, setNote)} />
            <input
              ref={noteRef}
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Write an optional message..."
              maxLength={500}
              className="min-h-[38px] py-1.5 text-xs flex-1"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            {canCopyLink ? (
              <button
                type="button"
                onClick={copyLink}
                className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-white px-3.5 text-xs font-semibold text-[#334155] hover:bg-[#F8FAFC]"
              >
                {copied ? <Check className="h-3.5 w-3.5 text-[#16A34A]" /> : <Copy className="h-3.5 w-3.5" />}
                {copied ? "Link Copied" : "Copy Link"}
              </button>
            ) : (
              <span className="text-[11px] text-[#64748B]">
                Private/follower-only links cannot be copied externally.
              </span>
            )}

            <button
              type="button"
              disabled={sending || totalSelected === 0}
              onClick={handleShare}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#F43F5E] px-4 text-xs font-semibold text-white hover:bg-[#E11D48] disabled:opacity-50"
            >
              {sending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
              Send {totalSelected > 0 ? `(${totalSelected})` : ""}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

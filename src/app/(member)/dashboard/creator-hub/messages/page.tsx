"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { io } from "socket.io-client";
import {
  Archive,
  ArrowLeft,
  Ban,
  Check,
  CheckCheck,
  Flag,
  ImagePlus,
  MessageSquare,
  Search,
  Send,
  VolumeX,
  X,
} from "lucide-react";
import { api } from "@/lib/api-client";
import { useToasts } from "@/components/ui/toast";
import { EmojiPicker, QUICK_REACTIONS, insertAtCursor } from "@/components/creator-hub/emoji-picker";
import { ReportModal } from "@/components/creator-hub/report-modal";
import type { ParsedChatMessage } from "@/lib/chat-message";

type SocialConversation = {
  id: string;
  kind: "DIRECT" | "GROUP";
  status: string;
  isPendingIncomingRequest: boolean;
  muted: boolean;
  archived: boolean;
  unreadCount: number;
  title: string;
  subtitle: string;
  avatarUrl: string | null;
  peerUserId: string | null;
  groupId: string | null;
  lastMessagePreview: string;
  lastMessageAt: string;
};

type SocialMessage = {
  id: string;
  conversationId: string;
  senderId: string;
  senderName: string;
  senderUsername: string;
  senderAvatarUrl: string | null;
  parsed: ParsedChatMessage;
  reactions?: Array<{ emoji: string; count: number; byMe: boolean }>;
  createdAt: string;
  readAt: string | null;
};

export default function CreatorHubMessagesPage() {
  const push = useToasts((s) => s.push);
  const searchParams = useSearchParams();
  const initialConv = searchParams.get("c");

  const [conversations, setConversations] = useState<SocialConversation[]>([]);
  const [convFilter, setConvFilter] = useState<"ALL" | "DIRECT" | "GROUP">("ALL");
  const [myUserId, setMyUserId] = useState<string | null>(null);
  const [mobileShowChat, setMobileShowChat] = useState(Boolean(initialConv));
  const [selectedId, setSelectedId] = useState<string | null>(initialConv);
  const [messages, setMessages] = useState<SocialMessage[]>([]);
  const [loadingList, setLoadingList] = useState(true);
  const [loadingMsgs, setLoadingMsgs] = useState(false);
  const [search, setSearch] = useState("");
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [reportMsgId, setReportMsgId] = useState<string | null>(null);
  const msgInputRef = useRef<HTMLInputElement | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);

  const loadConversations = useCallback(async () => {
    try {
      const list = await api<SocialConversation[]>("/api/creator-hub/conversations");
      setConversations(list);
      setSelectedId((prev) => prev || list[0]?.id || null);
    } catch {
      // ignore
    } finally {
      setLoadingList(false);
    }
  }, []);

  const loadMessages = useCallback(async (convId: string) => {
    setLoadingMsgs(true);
    try {
      const res = await api<{ messages: SocialMessage[] }>(
        `/api/creator-hub/conversations/${convId}`,
      );
      setMessages(res.messages);
      window.setTimeout(() => endRef.current?.scrollIntoView({ behavior: "smooth" }), 50);
    } catch (err) {
      push(err instanceof Error ? err.message : "Could not load conversation.", "err");
    } finally {
      setLoadingMsgs(false);
    }
  }, [push]);

  useEffect(() => {
    void loadConversations();
    api<{ profile: { userId: string } }>("/api/creator-hub/profiles/me")
      .then((res) => setMyUserId(res.profile.userId))
      .catch(() => {});
  }, [loadConversations]);

  useEffect(() => {
    if (selectedId) {
      void loadMessages(selectedId);
    }
  }, [selectedId, loadMessages]);

  // Real-time Socket.IO subscription with polling fallback
  useEffect(() => {
    let mounted = true;
    let socket: ReturnType<typeof io> | null = null;

    api<{ token: string; realtimeUrl: string }>("/api/realtime/token")
      .then((auth) => {
        if (!mounted || !auth?.token || !auth?.realtimeUrl) return;
        socket = io(auth.realtimeUrl, {
          auth: { token: auth.token },
          transports: ["websocket", "polling"],
        });
        socket.on("user:event", (ev: { kind?: string; conversationId?: string }) => {
          if (ev?.kind === "chat_message") {
            void loadConversations();
            if (ev.conversationId && ev.conversationId === selectedId) {
              void loadMessages(ev.conversationId);
            }
          }
        });
      })
      .catch(() => {});

    const interval = window.setInterval(() => {
      if (selectedId) void loadMessages(selectedId);
      void loadConversations();
    }, 12000);

    return () => {
      mounted = false;
      window.clearInterval(interval);
      socket?.disconnect();
    };
  }, [selectedId, loadConversations, loadMessages]);

  const activeConv = conversations.find((c) => c.id === selectedId) ?? null;

  const sendText = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedId || !text.trim() || sending) return;
    setSending(true);
    try {
      await api(`/api/creator-hub/conversations/${selectedId}/messages`, {
        method: "POST",
        body: JSON.stringify({ text: text.trim() }),
      });
      setText("");
      await loadMessages(selectedId);
      await loadConversations();
    } catch (err) {
      push(err instanceof Error ? err.message : "Failed to send message.", "err");
    } finally {
      setSending(false);
    }
  };

  const sendAttachment = async (file: File | null) => {
    if (!file || !selectedId) return;
    setUploading(true);
    try {
      const form = new FormData();
      form.append("file", file);
      form.append("purpose", "creator_hub_chat_media");
      const upRes = await fetch("/api/creator-hub/upload", { method: "POST", body: form });
      const upJson = await upRes.json();
      if (!upRes.ok) throw new Error(upJson.error?.message || "Upload failed");
      const uploaded = upJson.data ?? upJson;

      await api(`/api/creator-hub/conversations/${selectedId}/messages`, {
        method: "POST",
        body: JSON.stringify({
          text: file.name,
          attachment: {
            fileId: uploaded.id,
            fileName: uploaded.fileName,
            mimeType: uploaded.mimeType,
            sizeBytes: uploaded.sizeBytes,
          },
        }),
      });
      await loadMessages(selectedId);
      await loadConversations();
    } catch (err) {
      push(err instanceof Error ? err.message : "Failed to send attachment.", "err");
    } finally {
      setUploading(false);
    }
  };

  const respondRequest = async (accept: boolean) => {
    if (!selectedId) return;
    try {
      await api(`/api/creator-hub/conversations/${selectedId}/respond`, {
        method: "POST",
        body: JSON.stringify({ accept }),
      });
      push(accept ? "Message request accepted." : "Message request declined.");
      await loadConversations();
      if (accept) await loadMessages(selectedId);
    } catch (err) {
      push(err instanceof Error ? err.message : "Action failed.", "err");
    }
  };

  const toggleMute = async () => {
    if (!activeConv) return;
    try {
      await api(`/api/creator-hub/conversations/${activeConv.id}/state`, {
        method: "PATCH",
        body: JSON.stringify({ muted: !activeConv.muted }),
      });
      push(activeConv.muted ? "Conversation unmuted." : "Conversation muted.");
      await loadConversations();
    } catch {
      // ignore
    }
  };

  const archiveConv = async () => {
    if (!activeConv) return;
    try {
      await api(`/api/creator-hub/conversations/${activeConv.id}/state`, {
        method: "PATCH",
        body: JSON.stringify({ archived: true }),
      });
      push("Conversation archived.");
      setSelectedId(null);
      await loadConversations();
    } catch {
      // ignore
    }
  };

  const blockPeer = async () => {
    if (!activeConv?.peerUserId) return;
    if (!window.confirm(`Block ${activeConv.title}?`)) return;
    try {
      await api(`/api/creator-hub/safety/block/${activeConv.peerUserId}`, { method: "POST" });
      push("Member blocked.");
      setSelectedId(null);
      await loadConversations();
    } catch (err) {
      push(err instanceof Error ? err.message : "Failed to block member.", "err");
    }
  };

  const reactMessage = async (messageId: string, emoji: string) => {
    try {
      await api(`/api/creator-hub/messages/${messageId}/react`, {
        method: "POST",
        body: JSON.stringify({ emoji }),
      });
      if (selectedId) await loadMessages(selectedId);
    } catch (err) {
      push(err instanceof Error ? err.message : "Failed to react.", "err");
    }
  };

  const filteredConvs = conversations.filter((c) => {
    if (convFilter !== "ALL" && c.kind !== convFilter) return false;
    return (
      !search.trim() ||
      c.title.toLowerCase().includes(search.trim().toLowerCase()) ||
      c.subtitle.toLowerCase().includes(search.trim().toLowerCase())
    );
  });

  return (
    <div className="w-full space-y-4">
      <div>
        <h1 className="text-2xl font-bold text-[#0F172A]">Messages</h1>
        <p className="text-sm text-[#64748B]">
          Private member-to-member chats, shared posts, and community group conversations.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[320px_1fr] rounded-2xl border border-[#E2E8F0] bg-white overflow-hidden min-h-[600px]">
        {/* Left Conversation List */}
        <aside
          className={`border-b lg:border-b-0 lg:border-r border-[#E2E8F0] flex-col ${
            mobileShowChat ? "hidden lg:flex" : "flex"
          }`}
        >
          <div className="p-3 border-b border-[#F1F5F9] space-y-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#94A3B8]" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search conversations..."
                className="has-left-icon min-h-[38px] py-1.5 text-xs"
              />
            </div>
            <div className="grid grid-cols-3 gap-1 rounded-xl bg-[#F8FAFC] p-1">
              {(
                [
                  { id: "ALL", label: "All" },
                  { id: "DIRECT", label: "Direct" },
                  { id: "GROUP", label: "Groups" },
                ] as const
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setConvFilter(t.id)}
                  className={`rounded-lg py-1 text-[11px] font-semibold transition ${
                    convFilter === t.id
                      ? "bg-white text-[#E11D48] shadow-2xs"
                      : "text-[#64748B] hover:text-[#0F172A]"
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-[#F1F5F9]">
            {loadingList ? (
              <div className="p-6 text-center text-xs text-[#64748B]">Loading chats...</div>
            ) : filteredConvs.length === 0 ? (
              <div className="p-6 text-center text-xs text-[#64748B]">
                No Creator Hub conversations yet. Visit a member&apos;s profile or join a group to start chatting.
              </div>
            ) : (
              filteredConvs.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => {
                    setSelectedId(c.id);
                    setMobileShowChat(true);
                  }}
                  className={`flex w-full items-start gap-3 p-3.5 text-left transition ${
                    selectedId === c.id ? "bg-[#FFF1F2]/70" : "hover:bg-[#F8FAFC]"
                  }`}
                >
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[#FFF1F2] border border-[#FECDD3] text-xs font-bold text-[#E11D48]">
                    {c.title.slice(0, 2).toUpperCase()}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-1">
                      <p className="text-xs font-bold text-[#0F172A] truncate">{c.title}</p>
                      {c.unreadCount > 0 && (
                        <span className="rounded-full bg-[#F43F5E] px-1.5 py-0.5 text-[10px] font-bold text-white">
                          {c.unreadCount}
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-[#64748B] truncate">{c.lastMessagePreview}</p>
                  </div>
                </button>
              ))
            )}
          </div>
        </aside>

        {/* Right Chat Window */}
        <section
          className={`flex-col min-w-0 h-[600px] ${
            mobileShowChat ? "flex" : "hidden lg:flex"
          }`}
        >
          {!activeConv ? (
            <div className="flex flex-1 flex-col items-center justify-center p-8 text-center text-sm text-[#64748B]">
              <MessageSquare className="h-10 w-10 text-[#F43F5E] mb-2" />
              Select a conversation to view messages.
            </div>
          ) : (
            <>
              {/* Chat Header */}
              <div className="flex items-center justify-between gap-3 border-b border-[#E2E8F0] px-4 py-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <button
                    type="button"
                    onClick={() => setMobileShowChat(false)}
                    aria-label="Back to conversations"
                    className="rounded-lg p-1.5 text-[#334155] hover:bg-[#F8FAFC] lg:hidden"
                  >
                    <ArrowLeft className="h-4 w-4" />
                  </button>
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-[#0F172A] truncate">{activeConv.title}</p>
                    <p className="text-[11px] text-[#64748B] truncate">{activeConv.subtitle}</p>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => void toggleMute()}
                    title={activeConv.muted ? "Unmute" : "Mute"}
                    className="rounded-lg border border-[#E2E8F0] p-2 text-[#64748B] hover:bg-[#F8FAFC]"
                  >
                    <VolumeX className={`h-4 w-4 ${activeConv.muted ? "text-[#E11D48]" : ""}`} />
                  </button>
                  <button
                    type="button"
                    onClick={() => void archiveConv()}
                    title="Archive"
                    className="rounded-lg border border-[#E2E8F0] p-2 text-[#64748B] hover:bg-[#F8FAFC]"
                  >
                    <Archive className="h-4 w-4" />
                  </button>
                  {activeConv.peerUserId && (
                    <button
                      type="button"
                      onClick={() => void blockPeer()}
                      title="Block Member"
                      className="rounded-lg border border-[#E2E8F0] p-2 text-red-600 hover:bg-red-50"
                    >
                      <Ban className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </div>

              {/* Message Request Banner */}
              {activeConv.isPendingIncomingRequest && (
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-amber-200 bg-amber-50 px-4 py-2.5 text-xs">
                  <span className="font-semibold text-amber-800">
                    Message request from {activeConv.title}
                  </span>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => void respondRequest(true)}
                      className="inline-flex items-center gap-1 rounded-lg bg-[#16A34A] px-3 py-1 font-semibold text-white"
                    >
                      <Check className="h-3.5 w-3.5" /> Accept
                    </button>
                    <button
                      type="button"
                      onClick={() => void respondRequest(false)}
                      className="inline-flex items-center gap-1 rounded-lg border border-amber-300 bg-white px-3 py-1 font-semibold text-amber-800"
                    >
                      <X className="h-3.5 w-3.5" /> Decline
                    </button>
                  </div>
                </div>
              )}

              {/* Messages Feed */}
              <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-[#F8FAFC]">
                {loadingMsgs ? (
                  <div className="py-10 text-center text-xs text-[#64748B]">Loading messages...</div>
                ) : messages.length === 0 ? (
                  <div className="py-10 text-center text-xs text-[#64748B]">
                    No messages yet. Start the conversation below.
                  </div>
                ) : (
                  messages.map((m) => {
                    const isMine = Boolean(myUserId && m.senderId === myUserId);
                    return (
                      <div
                        key={m.id}
                        className={`group flex flex-col ${isMine ? "items-end" : "items-start"}`}
                      >
                        <div
                          className={`max-w-[82%] sm:max-w-[72%] rounded-2xl px-3.5 py-2.5 shadow-2xs ${
                            isMine
                              ? "bg-[#F43F5E] text-white rounded-br-sm"
                              : "bg-white border border-[#E2E8F0] text-[#0F172A] rounded-bl-sm"
                          }`}
                        >
                          {!isMine && activeConv.kind === "GROUP" && (
                            <p className="mb-1 text-[11px] font-bold text-[#E11D48]">{m.senderName}</p>
                          )}

                          {m.parsed.kind === "SHARED_CONTENT" ? (
                            <div
                              className={`rounded-xl border p-2.5 space-y-1.5 ${
                                isMine
                                  ? "border-white/25 bg-white/10 text-white"
                                  : "border-[#FECDD3] bg-[#FFF1F2]/60 text-[#0F172A]"
                              }`}
                            >
                              <p
                                className={`text-[11px] font-bold uppercase tracking-wider ${
                                  isMine ? "text-white/90" : "text-[#E11D48]"
                                }`}
                              >
                                Shared {m.parsed.shared.contentType === "REEL" ? "Reel" : "Post"} ·{" "}
                                {m.parsed.shared.creatorName}
                              </p>
                              <p className="text-xs opacity-90">
                                {m.parsed.shared.captionPreview || "View shared content"}
                              </p>
                              {m.parsed.shared.creatorName !== "Unavailable" && (
                                <Link
                                  href={
                                    m.parsed.shared.contentType === "REEL"
                                      ? `/dashboard/creator-hub/reels?reel=${m.parsed.shared.postId}`
                                      : `/dashboard/creator-hub?post=${m.parsed.shared.postId}`
                                  }
                                  className="inline-block text-xs font-semibold underline"
                                >
                                  {m.parsed.shared.contentType === "REEL" ? "Watch Reel →" : "View Post →"}
                                </Link>
                              )}
                            </div>
                          ) : m.parsed.kind === "ATTACHMENT" ? (
                            <div className="space-y-1.5">
                              {m.parsed.attachment.mimeType.startsWith("image/") ? (
                                <img
                                  src={`/api/creator-hub/media/${m.parsed.attachment.fileId}`}
                                  alt={m.parsed.attachment.fileName}
                                  className="max-h-56 rounded-xl object-cover"
                                />
                              ) : m.parsed.attachment.mimeType.startsWith("video/") ? (
                                <video
                                  src={`/api/creator-hub/media/${m.parsed.attachment.fileId}`}
                                  controls
                                  className="max-h-56 rounded-xl bg-black"
                                />
                              ) : (
                                <a
                                  href={`/api/creator-hub/media/${m.parsed.attachment.fileId}`}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="text-xs font-semibold underline"
                                >
                                  {m.parsed.attachment.fileName}
                                </a>
                              )}
                            </div>
                          ) : (
                            <p className="text-sm break-words">{m.parsed.text}</p>
                          )}

                          <div
                            className={`mt-1 flex items-center justify-end gap-1.5 text-[10px] ${
                              isMine ? "text-white/80" : "text-[#94A3B8]"
                            }`}
                          >
                            <span>
                              {new Date(m.createdAt).toLocaleTimeString("en-IN", {
                                hour: "numeric",
                                minute: "2-digit",
                              })}
                            </span>
                            {isMine &&
                              (m.readAt ? (
                                <CheckCheck className="h-3 w-3" />
                              ) : (
                                <Check className="h-3 w-3" />
                              ))}
                            {!isMine && (
                              <button
                                type="button"
                                onClick={() => setReportMsgId(m.id)}
                                aria-label="Report message"
                                className="opacity-0 group-hover:opacity-100 hover:text-[#E11D48] transition"
                              >
                                <Flag className="h-3 w-3" />
                              </button>
                            )}
                          </div>
                        </div>

                        {/* Persistent Emoji Reactions */}
                        <div className="mt-1 flex flex-wrap items-center gap-1">
                          {m.reactions?.map((r) => (
                            <button
                              key={r.emoji}
                              type="button"
                              onClick={() => void reactMessage(m.id, r.emoji)}
                              className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] ${
                                r.byMe
                                  ? "border-[#FECDD3] bg-[#FFF1F2] text-[#E11D48] font-semibold"
                                  : "border-[#E2E8F0] bg-white text-[#334155]"
                              }`}
                            >
                              <span>{r.emoji}</span>
                              <span>{r.count}</span>
                            </button>
                          ))}
                          <div className="opacity-0 group-hover:opacity-100 transition inline-flex items-center gap-0.5">
                            {QUICK_REACTIONS.slice(0, 4).map((em) => (
                              <button
                                key={em}
                                type="button"
                                onClick={() => void reactMessage(m.id, em)}
                                className="rounded px-1 text-xs hover:bg-[#FFF1F2]"
                              >
                                {em}
                              </button>
                            ))}
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
                <div ref={endRef} />
              </div>

              {/* Message Input */}
              <form onSubmit={sendText} className="flex items-center gap-2 border-t border-[#E2E8F0] p-3 bg-white">
                <label className="cursor-pointer rounded-xl border border-[#E2E8F0] p-2.5 text-[#64748B] hover:bg-[#F8FAFC] hover:text-[#E11D48]">
                  <ImagePlus className="h-4 w-4" />
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp,video/mp4,video/webm"
                    disabled={uploading}
                    className="hidden"
                    onChange={(e) => void sendAttachment(e.target.files?.[0] || null)}
                  />
                </label>
                <EmojiPicker
                  onSelect={(em) => insertAtCursor(msgInputRef.current, text, em, setText)}
                />
                <input
                  ref={msgInputRef}
                  type="text"
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  placeholder={uploading ? "Uploading attachment..." : "Write a message..."}
                  className="text-sm flex-1"
                />
                <button
                  type="submit"
                  disabled={sending || uploading || !text.trim()}
                  className="inline-flex h-11 shrink-0 items-center gap-1.5 rounded-xl bg-[#F43F5E] px-4 text-xs font-semibold text-white hover:bg-[#E11D48] disabled:opacity-50"
                >
                  <Send className="h-4 w-4" />
                </button>
              </form>
            </>
          )}
        </section>
      </div>

      <ReportModal
        open={Boolean(reportMsgId)}
        onClose={() => setReportMsgId(null)}
        targetType="MESSAGE"
        targetId={reportMsgId || ""}
        title="Report Message"
      />
    </div>
  );
}

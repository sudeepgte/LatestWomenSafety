"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  ArrowLeft,
  Calendar,
  Check,
  CheckCheck,
  Clock,
  FileDown,
  Info,
  Loader2,
  MessageSquare,
  Mic,
  Paperclip,
  Phone,
  PhoneCall,
  RefreshCw,
  RotateCcw,
  Search,
  Send,
  Smile,
  Square,
  Trash2,
  Video,
  Wifi,
  WifiOff,
  X,
} from "lucide-react";
import { api } from "@/lib/api-client";
import {
  encodeChatMessage,
  parseChatMessage,
  type ChatAttachmentPayload,
} from "@/lib/chat-message";
import { generateUniqueId } from "@/lib/id";
import { EmojiPicker } from "@/components/chat/emoji-picker";
import { useRealtimeCall } from "@/components/chat/realtime-call-provider";
import { useDoctorsLiveAvailabilityMap } from "@/components/doctors/doctor-live-status-badge";
import { useToasts } from "@/components/ui/toast";

export type ConversationListItem = {
  id: string;
  module: string;
  createdAt: string;
  siblingIds?: string[];
  peer: {
    id: string;
    name: string;
    role: string;
    avatarFileId: string | null;
    subtitle: string;
  } | null;
  unreadCount: number;
  latestMessage: {
    id: string;
    body: string;
    preview: string;
    senderId: string;
    createdAt: string;
    readAt: string | null;
  } | null;
  appointments: Array<{
    id: string;
    startsAt: string;
    endsAt: string;
    mode: string | null;
    status: string;
    amountMinor: number;
    paymentStatus: string | null;
  }>;
  communicationAccess: {
    canMessage: boolean;
    canVoiceCall: boolean;
    canVideoCall: boolean;
    reason: string | null;
  };
};

export type ChatMessageRow = {
  id: string;
  conversationId: string;
  senderId: string;
  body: string;
  createdAt: string;
  readAt: string | null;
  clientStatus?: "SENDING" | "SENT" | "DELIVERED" | "READ" | "FAILED";
};

type ConversationDetail = {
  id: string;
  messages: ChatMessageRow[];
  hasMore?: boolean;
  appointments: ConversationListItem["appointments"];
  communicationAccess: ConversationListItem["communicationAccess"];
};

function initialsOf(name: string) {
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || "")
    .join("");
}

function formatTime(iso: string) {
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(iso));
}

function formatDateLabel(iso: string) {
  const target = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date(iso));
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());
  const yesterday = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(
    new Date(Date.now() - 86_400_000),
  );
  if (target === today) return "Today";
  if (target === yesterday) return "Yesterday";
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date(iso));
}

function humanMode(mode: string | null | undefined) {
  if (mode === "VIDEO") return "Video";
  if (mode === "AUDIO") return "Audio";
  if (mode === "CHAT") return "Chat";
  if (mode === "ONLINE") return "Online";
  return "In-Person";
}

function humanStatus(status: string) {
  if (status === "CONFIRMED") return "Confirmed";
  if (status === "IN_PROGRESS") return "In Progress";
  if (status === "COMPLETED") return "Completed";
  if (status === "PENDING") return "Awaiting Approval";
  return status;
}

export function ClinicalConnect({
  currentUser,
  initialConversations,
  initialActiveId,
}: {
  currentUser: { id: string; name: string; role: string; avatarFileId?: string | null };
  initialConversations: ConversationListItem[];
  initialActiveId?: string | null;
}) {
  const push = useToasts((state) => state.push);
  const { socket, connected, reconnecting, presence, queryPresence, startCall, inCall } =
    useRealtimeCall();

  const [conversations, setConversations] = useState<ConversationListItem[]>(initialConversations);
  const doctorPeerIds = useMemo(
    () =>
      conversations
        .filter((c) => c.peer?.role === "DOCTOR" && c.peer?.id)
        .map((c) => c.peer!.id),
    [conversations],
  );
  const doctorAvailabilityMap = useDoctorsLiveAvailabilityMap(doctorPeerIds);
  const [activeId, setActiveId] = useState<string | null>(
    initialActiveId || initialConversations[0]?.id || null,
  );
  const [mobileShowChat, setMobileShowChat] = useState<boolean>(Boolean(initialActiveId));
  const [filterMode, setFilterMode] = useState<"ALL" | "UNREAD">("ALL");
  const [search, setSearch] = useState("");
  const [infoOpen, setInfoOpen] = useState(false);

  const [messages, setMessages] = useState<ChatMessageRow[]>([]);
  const [hasMore, setHasMore] = useState(false);
  const [loadingThread, setLoadingThread] = useState(false);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [selectedApptId, setSelectedApptId] = useState<string>("");

  const [draft, setDraft] = useState("");
  const [emojiOpen, setEmojiOpen] = useState(false);
  const [pendingAttachment, setPendingAttachment] = useState<ChatAttachmentPayload | null>(null);
  const [uploadingFile, setUploadingFile] = useState(false);

  // Voice recording state
  const [recording, setRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [pendingVoice, setPendingVoice] = useState<{ blob: Blob; durationSeconds: number; url: string } | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordChunksRef = useRef<Blob[]>([]);
  const recordTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const [typingByConv, setTypingByConv] = useState<Record<string, boolean>>({});
  const [showNewMsgPill, setShowNewMsgPill] = useState(false);

  const listRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const typingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const activeConv = useMemo(
    () => conversations.find((c) => c.id === activeId) || null,
    [conversations, activeId],
  );

  const totalUnread = useMemo(
    () => conversations.reduce((sum, c) => sum + c.unreadCount, 0),
    [conversations],
  );

  // Query online presence for all peers
  useEffect(() => {
    const peerIds = conversations.map((c) => c.peer?.id).filter((id): id is string => Boolean(id));
    if (connected && peerIds.length > 0) {
      queryPresence(peerIds);
    }
  }, [connected, conversations, queryPresence]);

  const scrollToBottom = useCallback((smooth = false) => {
    const el = listRef.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior: smooth ? "smooth" : "auto" });
    setShowNewMsgPill(false);
  }, []);

  const loadConversation = useCallback(
    async (convId: string) => {
      setLoadingThread(true);
      try {
        const res = await api<ConversationDetail>(`/api/conversations/${convId}?limit=60`);
        setMessages(
          res.messages.map((m) => ({
            ...m,
            clientStatus: m.readAt ? "READ" : "DELIVERED",
          })),
        );
        setHasMore(Boolean(res.hasMore));
        setSelectedApptId(res.appointments[0]?.id || "");
        setConversations((prev) =>
          prev.map((c) =>
            c.id === convId
              ? { ...c, unreadCount: 0, appointments: res.appointments, communicationAccess: res.communicationAccess }
              : c,
          ),
        );
        socket?.emit("conv:join", convId);
        requestAnimationFrame(() => scrollToBottom(false));
      } catch {
        push("Could not load conversation messages.", "err");
      } finally {
        setLoadingThread(false);
      }
    },
    [push, scrollToBottom, socket],
  );

  useEffect(() => {
    if (activeId) {
      void loadConversation(activeId);
    }
  }, [activeId, loadConversation]);

  // Listen to real-time Socket.IO events
  useEffect(() => {
    if (!socket) return;

    const onChatMessage = (msg: ChatMessageRow) => {
      if (!msg?.id) return;
      const isCurrent =
        msg.conversationId === activeId ||
        Boolean(activeConv?.siblingIds?.includes(msg.conversationId));

      setConversations((prev) =>
        prev
          .map((c) => {
            if (c.id !== msg.conversationId && !c.siblingIds?.includes(msg.conversationId)) return c;
            const parsed = parseChatMessage(msg.body);
            const preview =
              parsed.kind === "ATTACHMENT"
                ? `Attachment: ${parsed.attachment.fileName}`
                : parsed.kind === "VOICE"
                  ? `Voice message (${parsed.durationSeconds}s)`
                  : parsed.text;
            return {
              ...c,
              unreadCount: isCurrent || msg.senderId === currentUser.id ? 0 : c.unreadCount + 1,
              latestMessage: {
                id: msg.id,
                body: msg.body,
                preview,
                senderId: msg.senderId,
                createdAt: msg.createdAt,
                readAt: msg.readAt,
              },
            };
          })
          .sort((a, b) => {
            const ta = a.latestMessage ? new Date(a.latestMessage.createdAt).getTime() : 0;
            const tb = b.latestMessage ? new Date(b.latestMessage.createdAt).getTime() : 0;
            return tb - ta;
          }),
      );

      if (isCurrent) {
        setMessages((prev) => {
          if (prev.some((m) => m.id === msg.id)) return prev;
          return [...prev, { ...msg, clientStatus: msg.readAt ? "READ" : "DELIVERED" }];
        });
        const el = listRef.current;
        const nearBottom = el ? el.scrollHeight - el.scrollTop - el.clientHeight < 140 : true;
        if (nearBottom || msg.senderId === currentUser.id) {
          requestAnimationFrame(() => scrollToBottom(true));
        } else {
          setShowNewMsgPill(true);
        }
        if (msg.senderId !== currentUser.id) {
          void api(`/api/conversations/${activeId}?limit=1`).catch(() => {});
        }
      }
    };

    const onChatRead = (ev: { conversationId?: string; readAt?: string }) => {
      if (!ev?.conversationId) return;
      if (ev.conversationId === activeId || activeConv?.siblingIds?.includes(ev.conversationId)) {
        setMessages((prev) =>
          prev.map((m) =>
            m.senderId === currentUser.id && !m.readAt
              ? { ...m, readAt: ev.readAt || new Date().toISOString(), clientStatus: "READ" }
              : m,
          ),
        );
      }
    };

    const onTyping = (ev: { conversationId?: string; userId?: string; typing?: boolean }) => {
      if (!ev?.conversationId || ev.userId === currentUser.id) return;
      setTypingByConv((prev) => ({ ...prev, [ev.conversationId!]: Boolean(ev.typing) }));
    };

    socket.on("chat:message", onChatMessage);
    socket.on("chat:read", onChatRead);
    socket.on("typing:update", onTyping);

    return () => {
      socket.off("chat:message", onChatMessage);
      socket.off("chat:read", onChatRead);
      socket.off("typing:update", onTyping);
    };
  }, [socket, activeId, activeConv, currentUser.id, scrollToBottom]);

  async function loadOlderMessages() {
    if (!activeId || !hasMore || loadingOlder || messages.length === 0) return;
    setLoadingOlder(true);
    const el = listRef.current;
    const prevHeight = el?.scrollHeight || 0;
    try {
      const oldest = messages[0].createdAt;
      const res = await api<ConversationDetail>(
        `/api/conversations/${activeId}?before=${encodeURIComponent(oldest)}&limit=50`,
      );
      setMessages((prev) => {
        const existingIds = new Set(prev.map((m) => m.id));
        const older = res.messages
          .filter((m) => !existingIds.has(m.id))
          .map((m) => ({ ...m, clientStatus: (m.readAt ? "READ" : "DELIVERED") as ChatMessageRow["clientStatus"] }));
        return [...older, ...prev];
      });
      setHasMore(res.messages.length >= 50);
      requestAnimationFrame(() => {
        if (el) {
          el.scrollTop = el.scrollHeight - prevHeight;
        }
      });
    } catch {
      push("Could not load older messages.", "err");
    } finally {
      setLoadingOlder(false);
    }
  }

  function emitTyping(isTyping: boolean) {
    if (!socket || !activeId) return;
    socket.emit(isTyping ? "typing:start" : "typing:stop", { conversationId: activeId });
  }

  async function sendPayload(encodedBody: string, optimisticId?: string) {
    if (!activeId) return;
    const tempId = optimisticId || `temp-${generateUniqueId()}`;
    if (!optimisticId) {
      setMessages((prev) => [
        ...prev,
        {
          id: tempId,
          conversationId: activeId,
          senderId: currentUser.id,
          body: encodedBody,
          createdAt: new Date().toISOString(),
          readAt: null,
          clientStatus: "SENDING",
        },
      ]);
      requestAnimationFrame(() => scrollToBottom(true));
    } else {
      setMessages((prev) =>
        prev.map((m) => (m.id === tempId ? { ...m, clientStatus: "SENDING" } : m)),
      );
    }

    try {
      const saved = await api<ChatMessageRow>(`/api/conversations/${activeId}/messages`, {
        method: "POST",
        body: JSON.stringify({ body: encodedBody }),
      });
      setMessages((prev) => {
        const withoutDup = prev.filter((m) => m.id !== saved.id);
        return withoutDup.map((m) =>
          m.id === tempId ? { ...saved, clientStatus: "SENT" } : m,
        );
      });
      emitTyping(false);
    } catch (err) {
      setMessages((prev) =>
        prev.map((m) => (m.id === tempId ? { ...m, clientStatus: "FAILED" } : m)),
      );
      push(err instanceof Error ? err.message : "Message failed to send.", "err");
    }
  }

  async function handleSend() {
    if (!activeConv?.communicationAccess.canMessage) return;
    const text = draft.trim();
    if (!text && !pendingAttachment && !pendingVoice) return;

    if (pendingVoice) {
      await uploadAndSendVoice(pendingVoice.blob, pendingVoice.durationSeconds);
      return;
    }

    if (pendingAttachment) {
      const body = encodeChatMessage({
        kind: "ATTACHMENT",
        text,
        attachment: pendingAttachment,
      });
      setPendingAttachment(null);
      setDraft("");
      await sendPayload(body);
      return;
    }

    if (text.length > 4000) {
      push("Message must be under 4,000 characters.", "err");
      return;
    }
    setDraft("");
    if (textareaRef.current) textareaRef.current.style.height = "auto";
    await sendPayload(text);
  }

  async function handleFileSelect(file: File) {
    setUploadingFile(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("purpose", "chat_attachment");
      const res = await fetch("/api/uploads", {
        method: "POST",
        body: fd,
        credentials: "same-origin",
      });
      const json = (await res.json()) as { id?: string; error?: string };
      if (!res.ok || !json.id) {
        throw new Error(json.error || "File upload failed.");
      }
      setPendingAttachment({
        fileId: json.id,
        fileName: file.name,
        mimeType: file.type,
        sizeBytes: file.size,
      });
    } catch (err) {
      push(err instanceof Error ? err.message : "Could not upload attachment.", "err");
    } finally {
      setUploadingFile(false);
    }
  }

  async function startVoiceRecording() {
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      push("Voice recording is not supported in this browser.", "err");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeType = MediaRecorder.isTypeSupported("audio/webm") ? "audio/webm" : "audio/ogg";
      const rec = new MediaRecorder(stream, { mimeType });
      recordChunksRef.current = [];
      rec.ondataavailable = (e) => {
        if (e.data.size > 0) recordChunksRef.current.push(e.data);
      };
      rec.onstop = () => {
        for (const t of stream.getTracks()) t.stop();
        const blob = new Blob(recordChunksRef.current, { type: mimeType });
        const url = URL.createObjectURL(blob);
        setPendingVoice({ blob, durationSeconds: Math.max(1, recordSeconds), url });
      };
      mediaRecorderRef.current = rec;
      rec.start();
      setRecording(true);
      setRecordSeconds(0);
      recordTimerRef.current = setInterval(() => setRecordSeconds((s) => s + 1), 1000);
    } catch {
      push("Microphone permission was denied or unavailable.", "err");
    }
  }

  function stopVoiceRecording(cancel = false) {
    if (recordTimerRef.current) {
      clearInterval(recordTimerRef.current);
      recordTimerRef.current = null;
    }
    setRecording(false);
    const rec = mediaRecorderRef.current;
    if (!rec) return;
    if (cancel) {
      rec.onstop = () => {
        for (const t of rec.stream.getTracks()) t.stop();
      };
    }
    if (rec.state !== "inactive") rec.stop();
  }

  async function uploadAndSendVoice(blob: Blob, durationSeconds: number) {
    setUploadingFile(true);
    try {
      const ext = blob.type.includes("ogg") ? "ogg" : "webm";
      const file = new File([blob], `voice-note-${Date.now()}.${ext}`, { type: blob.type });
      const fd = new FormData();
      fd.append("file", file);
      fd.append("purpose", "chat_voice");
      const res = await fetch("/api/uploads", {
        method: "POST",
        body: fd,
        credentials: "same-origin",
      });
      const json = (await res.json()) as { id?: string; error?: string };
      if (!res.ok || !json.id) {
        throw new Error(json.error || "Voice upload failed.");
      }
      if (pendingVoice?.url) URL.revokeObjectURL(pendingVoice.url);
      setPendingVoice(null);
      const body = encodeChatMessage({
        kind: "VOICE",
        text: `Voice message (${durationSeconds}s)`,
        attachment: {
          fileId: json.id,
          fileName: file.name,
          mimeType: file.type,
          sizeBytes: file.size,
        },
        durationSeconds,
      });
      await sendPayload(body);
    } catch (err) {
      push(err instanceof Error ? err.message : "Could not send voice message.", "err");
    } finally {
      setUploadingFile(false);
    }
  }

  function insertEmojiAtCursor(emoji: string) {
    const el = textareaRef.current;
    if (!el) {
      setDraft((d) => d + emoji);
      return;
    }
    const start = el.selectionStart ?? draft.length;
    const end = el.selectionEnd ?? draft.length;
    const next = draft.slice(0, start) + emoji + draft.slice(end);
    setDraft(next);
    requestAnimationFrame(() => {
      el.focus();
      const pos = start + emoji.length;
      el.setSelectionRange(pos, pos);
    });
  }

  const filteredConversations = useMemo(() => {
    const q = search.trim().toLowerCase();
    return conversations.filter((c) => {
      if (filterMode === "UNREAD" && c.unreadCount === 0) return false;
      if (!q) return true;
      return (
        (c.peer?.name || "").toLowerCase().includes(q) ||
        (c.latestMessage?.preview || "").toLowerCase().includes(q)
      );
    });
  }, [conversations, filterMode, search]);

  const activePeerPresence = activeConv?.peer ? presence[activeConv.peer.id] : undefined;
  const activeAppt =
    activeConv?.appointments.find((a) => a.id === selectedApptId) || activeConv?.appointments[0] || null;
  const isPeerTyping = activeId ? Boolean(typingByConv[activeId]) : false;

  return (
    <div className="w-full min-w-0 space-y-4">
      {/* Header */}
      <header className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#FECDD3] bg-gradient-to-r from-[#FFF1F2] via-white to-white px-5 py-4 shadow-xs">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl font-extrabold text-[#0F172A] sm:text-2xl">Clinical Connect</h1>
            {totalUnread > 0 ? (
              <span className="rounded-full bg-[#F43F5E] px-2.5 py-0.5 text-xs font-bold text-white">
                {totalUnread} unread
              </span>
            ) : null}
          </div>
          <p className="mt-0.5 text-xs text-[#64748B]">
            Real-time consultations, secure document sharing, and voice/video calling for authorized appointments.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold ${
              connected
                ? "border-emerald-200 bg-[#ECFDF5] text-[#059669]"
                : "border-amber-200 bg-amber-50 text-[#D97706]"
            }`}
          >
            {connected ? <Wifi className="h-3.5 w-3.5" /> : <WifiOff className="h-3.5 w-3.5" />}
            <span>{connected ? "Connected" : reconnecting ? "Reconnecting…" : "Offline"}</span>
          </span>
        </div>
      </header>

      {/* Main 3-Area Workspace */}
      <div className="grid min-h-[38rem] overflow-hidden rounded-3xl border border-[#E2E8F0] bg-white shadow-xs lg:grid-cols-[300px_minmax(0,1fr)]">
        {/* Left: Conversation List */}
        <aside
          className={`flex flex-col border-r border-[#E2E8F0] bg-[#F8FAFC]/60 ${
            mobileShowChat ? "hidden lg:flex" : "flex"
          }`}
        >
          <div className="space-y-2.5 border-b border-[#E2E8F0] p-3.5">
            <label className="relative flex items-center">
              <Search className="pointer-events-none absolute left-3 h-3.5 w-3.5 text-[#64748B]" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search conversations…"
                aria-label="Search conversations"
                className="w-full rounded-xl border border-[#E2E8F0] bg-white py-2 pl-8 pr-3 text-xs text-[#0F172A] focus:border-[#F43F5E] focus:outline-none"
              />
            </label>
            <div className="grid grid-cols-2 gap-1.5 text-xs">
              <button
                type="button"
                onClick={() => setFilterMode("ALL")}
                className={`rounded-xl py-1.5 font-bold transition ${
                  filterMode === "ALL"
                    ? "bg-[#F43F5E] text-white"
                    : "border border-[#E2E8F0] bg-white text-[#334155]"
                }`}
              >
                All ({conversations.length})
              </button>
              <button
                type="button"
                onClick={() => setFilterMode("UNREAD")}
                className={`rounded-xl py-1.5 font-bold transition ${
                  filterMode === "UNREAD"
                    ? "bg-[#F43F5E] text-white"
                    : "border border-[#E2E8F0] bg-white text-[#334155]"
                }`}
              >
                Unread ({conversations.filter((c) => c.unreadCount > 0).length})
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-[#E2E8F0] max-h-[34rem]">
            {filteredConversations.length === 0 ? (
              <div className="p-8 text-center text-xs text-[#64748B]">
                {conversations.length === 0 ? "No conversations yet." : "No matching conversations."}
              </div>
            ) : (
              filteredConversations.map((conv) => {
                const isActive = conv.id === activeId;
                const docAvail =
                  conv.peer?.role === "DOCTOR" ? doctorAvailabilityMap[conv.peer.id] : undefined;
                const peerOnline = docAvail
                  ? docAvail.effectiveStatus === "ONLINE"
                  : conv.peer
                    ? presence[conv.peer.id]?.online
                    : false;
                const peerBusy = docAvail?.effectiveStatus === "BUSY";
                return (
                  <button
                    key={conv.id}
                    type="button"
                    onClick={() => {
                      setActiveId(conv.id);
                      setMobileShowChat(true);
                    }}
                    className={`flex w-full items-start gap-3 p-3.5 text-left transition ${
                      isActive ? "bg-[#FFF1F2] border-l-4 border-l-[#F43F5E]" : "hover:bg-white"
                    }`}
                  >
                    <div className="relative shrink-0">
                      {conv.peer?.avatarFileId ? (
                        <img
                          src={`/api/files/${conv.peer.avatarFileId}`}
                          alt={conv.peer.name}
                          className="h-11 w-11 rounded-full border border-[#E2E8F0] object-cover"
                        />
                      ) : (
                        <span className="grid h-11 w-11 place-items-center rounded-full bg-[#0F172A] text-xs font-bold text-white">
                          {initialsOf(conv.peer?.name || "U")}
                        </span>
                      )}
                      {peerOnline ? (
                        <span
                          title="Online — Accepting Consultations"
                          className="absolute bottom-0 right-0 h-3 w-3 rounded-full border-2 border-white bg-[#059669]"
                        />
                      ) : peerBusy ? (
                        <span
                          title="Busy — In Consultation"
                          className="absolute bottom-0 right-0 h-3 w-3 rounded-full border-2 border-white bg-amber-500"
                        />
                      ) : null}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-1">
                        <span className="truncate text-xs font-extrabold text-[#0F172A]">
                          {conv.peer?.name || "Consultation"}
                        </span>
                        {conv.latestMessage ? (
                          <span className="shrink-0 text-[10px] text-[#64748B]">
                            {formatTime(conv.latestMessage.createdAt)}
                          </span>
                        ) : null}
                      </div>
                      <p className="text-[10px] font-semibold text-[#F43F5E]">{conv.peer?.subtitle}</p>
                      <div className="mt-0.5 flex items-center justify-between gap-2">
                        <span className="truncate text-[11px] text-[#64748B]">
                          {conv.latestMessage?.preview || "No messages yet"}
                        </span>
                        {conv.unreadCount > 0 ? (
                          <span className="shrink-0 rounded-full bg-[#F43F5E] px-1.5 py-0.5 text-[10px] font-bold text-white">
                            {conv.unreadCount}
                          </span>
                        ) : null}
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </aside>

        {/* Center + Optional Right Panel */}
        <div
          className={`flex min-w-0 flex-col lg:flex-row ${
            mobileShowChat ? "flex" : "hidden lg:flex"
          }`}
        >
          {/* Active Conversation Column */}
          {!activeConv ? (
            <div className="flex flex-1 flex-col items-center justify-center p-10 text-center">
              <MessageSquare className="h-10 w-10 text-[#F43F5E]" />
              <p className="mt-3 text-base font-bold text-[#0F172A]">Select a conversation</p>
              <p className="mt-1 max-w-sm text-xs text-[#64748B]">
                Choose a patient or doctor from the left panel to view messages, share documents, or start a call.
              </p>
            </div>
          ) : (
            <div className="flex min-w-0 flex-1 flex-col h-[74vh] min-h-[34rem]">
              {/* Sticky Chat Header */}
              <div className="flex items-center justify-between gap-3 border-b border-[#E2E8F0] bg-white px-4 py-3">
                <div className="flex min-w-0 items-center gap-3">
                  <button
                    type="button"
                    aria-label="Back to conversations"
                    onClick={() => setMobileShowChat(false)}
                    className="rounded-xl border border-[#E2E8F0] p-2 text-[#0F172A] lg:hidden"
                  >
                    <ArrowLeft className="h-4 w-4" />
                  </button>
                  {activeConv.peer?.avatarFileId ? (
                    <img
                      src={`/api/files/${activeConv.peer.avatarFileId}`}
                      alt={activeConv.peer.name}
                      className="h-10 w-10 shrink-0 rounded-full border border-[#E2E8F0] object-cover"
                    />
                  ) : (
                    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[#0F172A] text-xs font-bold text-white">
                      {initialsOf(activeConv.peer?.name || "U")}
                    </span>
                  )}
                  <div className="min-w-0">
                    <p className="truncate text-sm font-extrabold text-[#0F172A]">
                      {activeConv.peer?.name || "Consultation"}
                    </p>
                    <p className="text-[11px] text-[#64748B]">
                      {isPeerTyping ? (
                        <span className="font-bold text-[#F43F5E]">
                          {activeConv.peer?.name} is typing…
                        </span>
                      ) : activeConv.peer?.role === "DOCTOR" && doctorAvailabilityMap[activeConv.peer.id] ? (
                        (() => {
                          const docAvail = doctorAvailabilityMap[activeConv.peer!.id];
                          if (docAvail.effectiveStatus === "ONLINE") {
                            return <span className="font-semibold text-[#059669]">Online — Accepting Consultations</span>;
                          }
                          if (docAvail.effectiveStatus === "BUSY") {
                            return <span className="font-semibold text-amber-600">Busy — In Consultation</span>;
                          }
                          return <span>{docAvail.reason || "Offline"}</span>;
                        })()
                      ) : activePeerPresence?.online ? (
                        <span className="font-semibold text-[#059669]">Online</span>
                      ) : activePeerPresence?.lastSeenAt ? (
                        `Last seen ${formatTime(activePeerPresence.lastSeenAt)}`
                      ) : (
                        activeConv.peer?.subtitle || "Offline"
                      )}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {(() => {
                    const docAvail =
                      activeConv.peer?.role === "DOCTOR"
                        ? doctorAvailabilityMap[activeConv.peer.id]
                        : undefined;
                    const hasInProgressAppt = activeConv.appointments.some(
                      (a) => a.status === "IN_PROGRESS",
                    );
                    const doctorUnavailableForCall = Boolean(
                      docAvail && docAvail.effectiveStatus !== "ONLINE" && !hasInProgressAppt,
                    );
                    const voiceDisabled =
                      !activeConv.communicationAccess.canVoiceCall ||
                      doctorUnavailableForCall ||
                      inCall;
                    const videoDisabled =
                      !activeConv.communicationAccess.canVideoCall ||
                      doctorUnavailableForCall ||
                      inCall;
                    const unavailableReason = doctorUnavailableForCall
                      ? `${docAvail?.reason || "Doctor is unavailable for immediate calls"}. You can still send asynchronous messages.`
                      : activeConv.communicationAccess.reason;

                    return (
                      <>
                        <button
                          type="button"
                          disabled={voiceDisabled}
                          title={
                            !voiceDisabled
                              ? "Start voice call"
                              : unavailableReason || "Voice calling unavailable"
                          }
                          onClick={() => {
                            if (!activeConv.peer) return;
                            void startCall({
                              conversationId: activeConv.id,
                              peerUserId: activeConv.peer.id,
                              peerName: activeConv.peer.name,
                              peerAvatarFileId: activeConv.peer.avatarFileId,
                              callType: "VOICE",
                              callerName: currentUser.name,
                              callerAvatarFileId: currentUser.avatarFileId,
                            });
                          }}
                          className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[#E2E8F0] bg-white text-[#0F172A] transition hover:border-[#FECDD3] hover:bg-[#FFF1F2] disabled:opacity-40"
                        >
                          <Phone className="h-4 w-4 text-[#059669]" />
                        </button>
                        <button
                          type="button"
                          disabled={videoDisabled}
                          title={
                            !videoDisabled
                              ? "Start video call"
                              : unavailableReason || "Video calling unavailable"
                          }
                          onClick={() => {
                            if (!activeConv.peer) return;
                            void startCall({
                              conversationId: activeConv.id,
                              peerUserId: activeConv.peer.id,
                              peerName: activeConv.peer.name,
                              peerAvatarFileId: activeConv.peer.avatarFileId,
                              callType: "VIDEO",
                              callerName: currentUser.name,
                              callerAvatarFileId: currentUser.avatarFileId,
                            });
                          }}
                          className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[#E2E8F0] bg-white text-[#0F172A] transition hover:border-[#FECDD3] hover:bg-[#FFF1F2] disabled:opacity-40"
                        >
                          <Video className="h-4 w-4 text-[#F43F5E]" />
                        </button>
                      </>
                    );
                  })()}
                  <button
                    type="button"
                    aria-label="Toggle appointment info panel"
                    onClick={() => setInfoOpen((v) => !v)}
                    className={`inline-flex h-9 w-9 items-center justify-center rounded-xl border transition ${
                      infoOpen
                        ? "border-[#FECDD3] bg-[#FFF1F2] text-[#E11D48]"
                        : "border-[#E2E8F0] bg-white text-[#334155]"
                    }`}
                  >
                    <Info className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {/* Compact Appointment Context Strip */}
              {activeAppt ? (
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E8F0] bg-[#FFF1F2]/40 px-4 py-2 text-[11px]">
                  <div className="flex flex-wrap items-center gap-2 text-[#334155]">
                    <Calendar className="h-3.5 w-3.5 text-[#F43F5E]" />
                    <span className="font-bold text-[#0F172A]">
                      {formatDateLabel(activeAppt.startsAt)} · {formatTime(activeAppt.startsAt)}
                    </span>
                    <span>· {humanMode(activeAppt.mode)}</span>
                    <span className="rounded-full border border-[#FECDD3] bg-white px-2 py-0.5 font-bold text-[#E11D48]">
                      {humanStatus(activeAppt.status)}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    {activeConv.appointments.length > 1 ? (
                      <select
                        aria-label="Select appointment context"
                        value={activeAppt.id}
                        onChange={(e) => setSelectedApptId(e.target.value)}
                        className="rounded-lg border border-[#E2E8F0] bg-white px-2 py-1 text-[11px] font-semibold"
                      >
                        {activeConv.appointments.map((a) => (
                          <option key={a.id} value={a.id}>
                            {formatDateLabel(a.startsAt)} · {humanStatus(a.status)}
                          </option>
                        ))}
                      </select>
                    ) : null}
                    <Link
                      href={
                        currentUser.role === "DOCTOR"
                          ? "/doctors/dashboard/appointments"
                          : "/doctors/myAppointments"
                      }
                      className="font-bold text-[#E11D48] hover:underline"
                    >
                      View Appointment
                    </Link>
                  </div>
                </div>
              ) : null}

              {/* Message Timeline */}
              <div ref={listRef} className="relative flex-1 overflow-y-auto bg-[#F8FAFC] p-4 space-y-3">
                {hasMore ? (
                  <div className="text-center">
                    <button
                      type="button"
                      disabled={loadingOlder}
                      onClick={() => void loadOlderMessages()}
                      className="rounded-full border border-[#E2E8F0] bg-white px-3.5 py-1 text-[11px] font-semibold text-[#334155] hover:bg-slate-50"
                    >
                      {loadingOlder ? "Loading older messages…" : "Load older messages"}
                    </button>
                  </div>
                ) : null}

                {loadingThread ? (
                  <div className="flex items-center justify-center py-12 gap-2 text-xs font-semibold text-[#64748B]">
                    <Loader2 className="h-4 w-4 animate-spin text-[#F43F5E]" />
                    <span>Loading messages…</span>
                  </div>
                ) : messages.length === 0 ? (
                  <div className="py-12 text-center text-xs text-[#64748B]">
                    No messages yet. Start the conversation below.
                  </div>
                ) : (
                  messages.map((m, idx) => {
                    const prev = idx > 0 ? messages[idx - 1] : null;
                    const dateLbl = formatDateLabel(m.createdAt);
                    const prevDateLbl = prev ? formatDateLabel(prev.createdAt) : null;
                    const showDateSep = dateLbl !== prevDateLbl;
                    const mine = m.senderId === currentUser.id;
                    const parsed = parseChatMessage(m.body);

                    return (
                      <div key={m.id} className="space-y-2">
                        {showDateSep ? (
                          <div className="flex justify-center py-1">
                            <span className="rounded-full border border-[#E2E8F0] bg-white px-3 py-0.5 text-[10px] font-bold text-[#64748B]">
                              {dateLbl}
                            </span>
                          </div>
                        ) : null}

                        {parsed.kind === "CALL" ? (
                          <div className="flex justify-center">
                            <div className="inline-flex items-center gap-2 rounded-full border border-[#FECDD3] bg-white px-3.5 py-1.5 text-[11px] font-semibold text-[#0F172A] shadow-2xs">
                              <PhoneCall className="h-3.5 w-3.5 text-[#F43F5E]" />
                              <span>{parsed.text}</span>
                              <span className="text-[#64748B]">· {formatTime(m.createdAt)}</span>
                            </div>
                          </div>
                        ) : (
                          <div className={`flex ${mine ? "justify-end" : "justify-start"}`}>
                            <div
                              className={`max-w-[82%] rounded-2xl px-3.5 py-2.5 text-xs shadow-2xs sm:max-w-[70%] ${
                                mine
                                  ? "bg-[#F43F5E] text-white"
                                  : "border border-[#E2E8F0] bg-white text-[#0F172A]"
                              }`}
                            >
                              {parsed.kind === "ATTACHMENT" ? (
                                <div className="space-y-2">
                                  {parsed.attachment.mimeType.startsWith("image/") ? (
                                    <img
                                      src={`/api/files/${parsed.attachment.fileId}`}
                                      alt={parsed.attachment.fileName}
                                      className="max-h-52 rounded-xl object-cover"
                                    />
                                  ) : null}
                                  <a
                                    href={`/api/files/${parsed.attachment.fileId}`}
                                    target="_blank"
                                    rel="noreferrer"
                                    className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-[11px] font-bold ${
                                      mine
                                        ? "border-white/30 bg-white/15 text-white"
                                        : "border-[#E2E8F0] bg-[#F8FAFC] text-[#0F172A]"
                                    }`}
                                  >
                                    <FileDown className="h-4 w-4 shrink-0" />
                                    <span className="truncate">{parsed.attachment.fileName}</span>
                                  </a>
                                  {parsed.text ? (
                                    <p className="whitespace-pre-wrap leading-relaxed [overflow-wrap:anywhere]">
                                      {parsed.text}
                                    </p>
                                  ) : null}
                                </div>
                              ) : parsed.kind === "VOICE" ? (
                                <div className="space-y-1.5">
                                  <audio
                                    controls
                                    preload="metadata"
                                    src={`/api/files/${parsed.attachment.fileId}`}
                                    className="h-8 w-56 max-w-full"
                                  />
                                  <p className={`text-[10px] ${mine ? "text-white/80" : "text-[#64748B]"}`}>
                                    Voice message · {parsed.durationSeconds}s
                                  </p>
                                </div>
                              ) : (
                                <p className="whitespace-pre-wrap leading-relaxed [overflow-wrap:anywhere]">
                                  {parsed.text}
                                </p>
                              )}

                              <div
                                className={`mt-1 flex items-center justify-end gap-1.5 text-[10px] ${
                                  mine ? "text-white/80" : "text-[#64748B]"
                                }`}
                              >
                                <span>{formatTime(m.createdAt)}</span>
                                {mine ? (
                                  m.clientStatus === "FAILED" ? (
                                    <button
                                      type="button"
                                      onClick={() => void sendPayload(m.body, m.id)}
                                      className="inline-flex items-center gap-0.5 font-bold text-amber-200 underline"
                                    >
                                      <RotateCcw className="h-3 w-3" />
                                      <span>Retry</span>
                                    </button>
                                  ) : m.clientStatus === "SENDING" ? (
                                    <Clock className="h-3 w-3" />
                                  ) : m.readAt || m.clientStatus === "READ" ? (
                                    <CheckCheck className="h-3.5 w-3.5" aria-label="Read" />
                                  ) : (
                                    <Check className="h-3.5 w-3.5" aria-label="Sent" />
                                  )
                                ) : null}
                              </div>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })
                )}

                {showNewMsgPill ? (
                  <button
                    type="button"
                    onClick={() => scrollToBottom(true)}
                    className="sticky bottom-2 left-1/2 -translate-x-1/2 rounded-full bg-[#0F172A] px-3.5 py-1.5 text-[11px] font-bold text-white shadow-lg"
                  >
                    New messages ↓
                  </button>
                ) : null}
              </div>

              {/* Sticky Composer */}
              <div className="relative border-t border-[#E2E8F0] bg-white p-3">
                {!activeConv.communicationAccess.canMessage ? (
                  <p className="rounded-xl bg-[#FFF1F2] px-3 py-2 text-center text-xs font-semibold text-[#E11D48]">
                    {activeConv.communicationAccess.reason || "Messaging is currently restricted."}
                  </p>
                ) : (
                  <div className="space-y-2">
                    {/* Attachment / Voice Preview */}
                    {pendingAttachment ? (
                      <div className="flex items-center justify-between rounded-xl border border-[#FECDD3] bg-[#FFF1F2] px-3 py-2 text-xs">
                        <span className="truncate font-semibold text-[#0F172A]">
                          Attached: {pendingAttachment.fileName} (
                          {Math.max(1, Math.round(pendingAttachment.sizeBytes / 1024))} KB)
                        </span>
                        <button
                          type="button"
                          onClick={() => setPendingAttachment(null)}
                          aria-label="Remove attachment"
                          className="text-[#E11D48]"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </div>
                    ) : null}

                    {pendingVoice ? (
                      <div className="flex items-center justify-between gap-2 rounded-xl border border-[#FECDD3] bg-[#FFF1F2] px-3 py-2 text-xs">
                        <audio controls src={pendingVoice.url} className="h-8 flex-1" />
                        <button
                          type="button"
                          onClick={() => {
                            URL.revokeObjectURL(pendingVoice.url);
                            setPendingVoice(null);
                          }}
                          aria-label="Discard voice message"
                          className="text-[#DC2626]"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    ) : null}

                    {recording ? (
                      <div className="flex items-center justify-between rounded-xl border border-[#FECDD3] bg-[#FFF1F2] px-3.5 py-2 text-xs">
                        <span className="flex items-center gap-2 font-bold text-[#E11D48]">
                          <span className="h-2.5 w-2.5 rounded-full bg-[#F43F5E] animate-pulse" />
                          <span>Recording voice message… {recordSeconds}s</span>
                        </span>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => stopVoiceRecording(true)}
                            className="rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1 font-semibold text-[#334155]"
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            onClick={() => stopVoiceRecording(false)}
                            className="inline-flex items-center gap-1 rounded-lg bg-[#F43F5E] px-2.5 py-1 font-bold text-white"
                          >
                            <Square className="h-3 w-3" />
                            <span>Stop</span>
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex items-end gap-2">
                        <div className="relative flex items-center gap-1">
                          {emojiOpen ? (
                            <EmojiPicker
                              onSelect={insertEmojiAtCursor}
                              onClose={() => setEmojiOpen(false)}
                            />
                          ) : null}
                          <button
                            type="button"
                            aria-label="Insert emoji"
                            onClick={() => setEmojiOpen((v) => !v)}
                            className="grid h-10 w-10 place-items-center rounded-xl border border-[#E2E8F0] bg-white text-[#334155] hover:bg-[#FFF1F2]"
                          >
                            <Smile className="h-4.5 w-4.5" />
                          </button>
                          <input
                            ref={fileInputRef}
                            type="file"
                            accept=".pdf,.png,.jpg,.jpeg,.webp"
                            className="hidden"
                            onChange={(e) => {
                              const file = e.target.files?.[0];
                              e.target.value = "";
                              if (file) void handleFileSelect(file);
                            }}
                          />
                          <button
                            type="button"
                            aria-label="Attach file"
                            disabled={uploadingFile}
                            onClick={() => fileInputRef.current?.click()}
                            className="grid h-10 w-10 place-items-center rounded-xl border border-[#E2E8F0] bg-white text-[#334155] hover:bg-[#FFF1F2] disabled:opacity-50"
                          >
                            {uploadingFile ? (
                              <Loader2 className="h-4 w-4 animate-spin text-[#F43F5E]" />
                            ) : (
                              <Paperclip className="h-4.5 w-4.5" />
                            )}
                          </button>
                          <button
                            type="button"
                            aria-label="Record voice message"
                            onClick={() => void startVoiceRecording()}
                            className="grid h-10 w-10 place-items-center rounded-xl border border-[#E2E8F0] bg-white text-[#334155] hover:bg-[#FFF1F2]"
                          >
                            <Mic className="h-4.5 w-4.5" />
                          </button>
                        </div>

                        <textarea
                          ref={textareaRef}
                          rows={1}
                          value={draft}
                          maxLength={4000}
                          placeholder="Write a message… (Enter to send, Shift+Enter for newline)"
                          onChange={(e) => {
                            setDraft(e.target.value);
                            e.target.style.height = "auto";
                            e.target.style.height = `${Math.min(e.target.scrollHeight, 120)}px`;
                            emitTyping(true);
                            if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
                            typingTimeoutRef.current = setTimeout(() => emitTyping(false), 1800);
                          }}
                          onKeyDown={(e) => {
                            if (e.key === "Enter" && !e.shiftKey) {
                              e.preventDefault();
                              void handleSend();
                            }
                          }}
                          className="max-h-32 flex-1 resize-none rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2.5 text-xs text-[#0F172A] focus:border-[#F43F5E] focus:bg-white focus:outline-none"
                        />

                        <button
                          type="button"
                          disabled={
                            uploadingFile || (!draft.trim() && !pendingAttachment && !pendingVoice)
                          }
                          onClick={() => void handleSend()}
                          aria-label="Send message"
                          className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl bg-[#F43F5E] px-4 text-xs font-bold text-white transition hover:bg-[#E11D48] disabled:opacity-40"
                        >
                          <Send className="h-3.5 w-3.5" />
                          <span className="hidden sm:inline">Send</span>
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Optional Collapsible Info Panel */}
          {infoOpen && activeConv ? (
            <aside className="w-full border-t border-[#E2E8F0] bg-[#F8FAFC] p-4 text-xs lg:w-72 lg:border-t-0 lg:border-l space-y-4 overflow-y-auto max-h-[34rem]">
              <div className="flex items-center justify-between">
                <h2 className="font-extrabold text-[#0F172A]">Consultation Context</h2>
                <button
                  type="button"
                  onClick={() => setInfoOpen(false)}
                  aria-label="Close info panel"
                  className="rounded-lg p-1 text-[#64748B] hover:bg-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="rounded-2xl border border-[#E2E8F0] bg-white p-3 space-y-1">
                <p className="font-bold text-[#0F172A]">{activeConv.peer?.name}</p>
                <p className="text-[11px] font-semibold text-[#F43F5E]">{activeConv.peer?.subtitle}</p>
                {activeConv.communicationAccess.reason ? (
                  <p className="pt-1 text-[11px] text-[#64748B]">
                    {activeConv.communicationAccess.reason}
                  </p>
                ) : null}
              </div>

              <div className="space-y-2">
                <p className="font-bold text-[#0F172A]">
                  Appointments ({activeConv.appointments.length})
                </p>
                {activeConv.appointments.map((a) => (
                  <div key={a.id} className="rounded-xl border border-[#E2E8F0] bg-white p-2.5 space-y-0.5">
                    <p className="font-bold text-[#0F172A]">{formatDateLabel(a.startsAt)}</p>
                    <p className="text-[11px] text-[#334155]">
                      {formatTime(a.startsAt)} – {formatTime(a.endsAt)} · {humanMode(a.mode)}
                    </p>
                    <p className="text-[10px] font-bold text-[#E11D48]">{humanStatus(a.status)}</p>
                  </div>
                ))}
              </div>
            </aside>
          ) : null}
        </div>
      </div>
    </div>
  );
}

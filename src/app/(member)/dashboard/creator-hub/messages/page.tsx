"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { io } from "socket.io-client";
import {
  Archive,
  ArrowLeft,
  Check,
  CheckCheck,
  Info,
  Mic,
  MoreHorizontal,
  Paperclip,
  Phone,
  Pin,
  Plus,
  Search,
  Send,
  Users,
  Video,
  X,
} from "lucide-react";
import { api } from "@/lib/api-client";
import { useToasts } from "@/components/ui/toast";
import { CreatorAvatar } from "@/components/creator-hub/avatar";
import { EmojiPicker, insertAtCursor } from "@/components/creator-hub/emoji-picker";
import { ReportModal } from "@/components/creator-hub/report-modal";
import { CommentsDrawer } from "@/components/creator-hub/comments-drawer";
import { ReelViewerModal } from "@/components/creator-hub/reel-viewer-modal";
import type { CreatorPost } from "@/components/creator-hub/types";
import type { ParsedChatMessage } from "@/lib/chat-message";

type Filter = "ALL" | "DIRECT" | "GROUP" | "UNREAD" | "REQUESTS" | "ARCHIVED";

type SocialConversation = {
  id: string;
  kind: "DIRECT" | "GROUP";
  status: string;
  isPendingIncomingRequest: boolean;
  muted: boolean;
  archived: boolean;
  pinned: boolean;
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
  deliveredAt?: string | null;
  editedAt?: string | null;
  unsent?: boolean;
  forwarded?: boolean;
  pinned?: boolean;
  replyTo?: { id: string; senderName: string; preview: string; unavailable: boolean } | null;
  failed?: boolean;
  pendingText?: string;
};

type Recipient = { userId: string; displayName: string; username: string; avatarUrl: string | null };

const QUICK = ["❤️", "😂", "😍", "🔥", "👍", "😮", "😢", "🫶"];

function dayLabel(value: string) {
  const date = new Date(value);
  const today = new Date();
  const start = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const diff = Math.round((start(today) - start(date)) / 86400000);
  if (diff === 0) return "Today";
  if (diff === 1) return "Yesterday";
  return date.toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" });
}

function timeLabel(value: string) {
  return new Date(value).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" });
}

function inboxTime(value: string) {
  const date = new Date(value);
  const today = new Date();
  const sameDay = date.toDateString() === today.toDateString();
  if (sameDay) return timeLabel(value);
  return date.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
}

function VoicePlayer({ src, duration }: { src: string; duration: number }) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [rate, setRate] = useState(1);
  return (
    <div className="flex min-w-[180px] items-center gap-2">
      <audio
        ref={audioRef}
        src={src}
        preload="metadata"
        onTimeUpdate={(event) => {
          const el = event.currentTarget;
          setProgress(el.duration ? el.currentTime / el.duration : 0);
        }}
        onEnded={() => setPlaying(false)}
      />
      <button
        type="button"
        aria-label={playing ? "Pause voice message" : "Play voice message"}
        onClick={() => {
          const el = audioRef.current;
          if (!el) return;
          if (playing) {
            el.pause();
            setPlaying(false);
            return;
          }
          document.querySelectorAll("audio").forEach((other) => {
            if (other !== el) other.pause();
          });
          el.playbackRate = rate;
          void el.play();
          setPlaying(true);
        }}
        className="grid h-9 w-9 place-items-center rounded-full bg-white/20 text-current"
      >
        {playing ? "❚❚" : "▶"}
      </button>
      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-black/10">
        <div className="h-full bg-current" style={{ width: `${Math.round(progress * 100)}%` }} />
      </div>
      <span className="text-[11px]">{duration}s</span>
      <button
        type="button"
        aria-label="Playback speed"
        onClick={() => {
          const next = rate === 1 ? 1.5 : rate === 1.5 ? 2 : 1;
          setRate(next);
          if (audioRef.current) audioRef.current.playbackRate = next;
        }}
        className="text-[11px] font-semibold"
      >
        {rate}x
      </button>
    </div>
  );
}

export default function CreatorHubMessagesPage() {
  const push = useToasts((s) => s.push);
  const searchParams = useSearchParams();
  const initialConv = searchParams.get("c");

  const [conversations, setConversations] = useState<SocialConversation[]>([]);
  const [filter, setFilter] = useState<Filter>("ALL");
  const [myUserId, setMyUserId] = useState<string | null>(null);
  const [myAvatar, setMyAvatar] = useState<string | null>(null);
  const [myName, setMyName] = useState("You");
  const [mobileShowChat, setMobileShowChat] = useState(Boolean(initialConv));
  const [selectedId, setSelectedId] = useState<string | null>(initialConv);
  const [messages, setMessages] = useState<SocialMessage[]>([]);
  const [firstUnreadId, setFirstUnreadId] = useState<string | null>(null);
  const [loadingList, setLoadingList] = useState(true);
  const [loadingMsgs, setLoadingMsgs] = useState(false);
  const [search, setSearch] = useState("");
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadPct, setUploadPct] = useState<number | null>(null);
  const [reportMsgId, setReportMsgId] = useState<string | null>(null);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [details, setDetails] = useState<Awaited<ReturnType<typeof loadDetails>> | null>(null);
  const [menuId, setMenuId] = useState<string | null>(null);
  const [reactFor, setReactFor] = useState<string | null>(null);
  const [replyTo, setReplyTo] = useState<SocialMessage | null>(null);
  const [editing, setEditing] = useState<SocialMessage | null>(null);
  const [forwardId, setForwardId] = useState<string | null>(null);
  const [attachOpen, setAttachOpen] = useState(false);
  const [shareMode, setShareMode] = useState<"POST" | "REEL" | "STORY" | "PROFILE" | null>(null);
  const [shareItems, setShareItems] = useState<Array<{ id: string; title: string; detail: string }>>([]);
  const [moreEmojis, setMoreEmojis] = useState(false);
  const [listQuerying, setListQuerying] = useState(false);
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [viewer, setViewer] = useState<string | null>(null);
  const [newOpen, setNewOpen] = useState(false);
  const [groupOpen, setGroupOpen] = useState(false);
  const [recipients, setRecipients] = useState<Recipient[]>([]);
  const [recipientQuery, setRecipientQuery] = useState("");
  const [groupName, setGroupName] = useState("");
  const [groupDescription, setGroupDescription] = useState("");
  const [groupMembers, setGroupMembers] = useState<string[]>([]);
  const [convMenu, setConvMenu] = useState(false);
  const [headerMenu, setHeaderMenu] = useState(false);
  const [chatSearch, setChatSearch] = useState("");
  const [chatHits, setChatHits] = useState<Array<{ id: string; senderName: string; createdAt: string; preview: string }>>([]);
  const [typingLabel, setTypingLabel] = useState<string | null>(null);
  const [recording, setRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [voiceBlob, setVoiceBlob] = useState<Blob | null>(null);
  const [voiceUrl, setVoiceUrl] = useState<string | null>(null);
  const [selectedPost, setSelectedPost] = useState<CreatorPost | null>(null);
  const [viewerReels, setViewerReels] = useState<CreatorPost[]>([]);
  const [reelIdx, setReelIdx] = useState<number | null>(null);
  const [online, setOnline] = useState(false);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const recordTimer = useRef<number | null>(null);
  const typingTimer = useRef<number | null>(null);
  const socketRef = useRef<ReturnType<typeof io> | null>(null);
  const selectedRef = useRef<string | null>(selectedId);
  selectedRef.current = selectedId;

  const loadConversations = useCallback(async (archived = filter === "ARCHIVED") => {
    try {
      const list = await api<SocialConversation[]>(`/api/creator-hub/conversations${archived ? "?archived=true" : ""}`);
      setConversations(list);
    } catch (err) {
      push(err instanceof Error ? err.message : "Could not load conversations.", "err");
    } finally {
      setLoadingList(false);
    }
  }, [filter, push]);

  const loadMessages = useCallback(async (convId: string, markRead = true) => {
    setLoadingMsgs(true);
    try {
      const res = await api<{ messages: SocialMessage[]; firstUnreadId: string | null }>(
        `/api/creator-hub/conversations/${convId}${markRead ? "" : "?markRead=false"}`,
      );
      setMessages(res.messages);
      setFirstUnreadId(res.firstUnreadId);
      window.setTimeout(() => endRef.current?.scrollIntoView({ behavior: "smooth" }), 40);
    } catch (err) {
      push(err instanceof Error ? err.message : "Could not load conversation.", "err");
    } finally {
      setLoadingMsgs(false);
    }
  }, [push]);

  useEffect(() => {
    void loadConversations();
    api<{ profile: { userId: string; displayName: string; avatarUrl?: string | null } }>("/api/creator-hub/profiles/me")
      .then((res) => {
        setMyUserId(res.profile.userId);
        setMyName(res.profile.displayName);
        setMyAvatar(res.profile.avatarUrl ?? null);
      })
      .catch(() => {});
  }, [loadConversations]);

  useEffect(() => {
    if (selectedId) void loadMessages(selectedId, document.visibilityState === "visible");
  }, [selectedId, loadMessages]);

  useEffect(() => {
    let mounted = true;
    api<{ token: string; realtimeUrl: string }>("/api/realtime/token")
      .then((auth) => {
        if (!mounted || !auth?.token) return;
        const socket = io(auth.realtimeUrl, { auth: { token: auth.token }, transports: ["websocket", "polling"] });
        socketRef.current = socket;
        const refresh = (conversationId?: string) => {
          void loadConversations();
          if (conversationId && conversationId === selectedRef.current) {
            void loadMessages(conversationId, document.visibilityState === "visible");
          }
        };
        socket.on("chat:message", (event: { conversationId?: string }) => refresh(event?.conversationId));
        socket.on("update", (event: { kind?: string; conversationId?: string }) => {
          if (event?.kind === "chat_message" || event?.kind === "chat_read") refresh(event.conversationId);
        });
        socket.on("typing:update", (event: { conversationId?: string; userId?: string; typing?: boolean }) => {
          if (event.conversationId !== selectedRef.current || event.userId === myUserId) return;
          setTypingLabel(event.typing ? "Typing..." : null);
          if (event.typing) {
            window.setTimeout(() => setTypingLabel(null), 2500);
          }
        });
        socket.on("connect", () => {
          if (selectedRef.current) {
            socket.emit("conv:join", selectedRef.current);
            void loadMessages(selectedRef.current, document.visibilityState === "visible");
          }
          void loadConversations();
        });
      })
      .catch(() => {});

    const interval = window.setInterval(() => {
      if (selectedRef.current && document.visibilityState === "visible") {
        void loadMessages(selectedRef.current, true);
      }
      void loadConversations();
    }, 15000);

    const onCallEnded = () => {
      if (selectedRef.current) void loadMessages(selectedRef.current);
      void loadConversations();
    };
    window.addEventListener("fdf:call-ended", onCallEnded);
    return () => {
      mounted = false;
      window.clearInterval(interval);
      window.removeEventListener("fdf:call-ended", onCallEnded);
      socketRef.current?.disconnect();
    };
  }, [loadConversations, loadMessages, myUserId]);

  useEffect(() => {
    if (selectedId) socketRef.current?.emit("conv:join", selectedId);
    setTypingLabel(null);
    setDetailsOpen(false);
    setChatHits([]);
    setChatSearch("");
  }, [selectedId]);

  const activeConv = conversations.find((c) => c.id === selectedId) ?? null;

  useEffect(() => {
    if (!activeConv?.peerUserId || !socketRef.current) {
      setOnline(false);
      return;
    }
    socketRef.current.emit(
      "presence:query",
      [activeConv.peerUserId],
      (result: Record<string, { online: boolean }>) => {
        setOnline(Boolean(activeConv.peerUserId && result[activeConv.peerUserId]?.online));
      },
    );
  }, [activeConv?.peerUserId, selectedId]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return conversations.filter((c) => {
      if (filter === "DIRECT" && c.kind !== "DIRECT") return false;
      if (filter === "GROUP" && c.kind !== "GROUP") return false;
      if (filter === "UNREAD" && c.unreadCount < 1) return false;
      if (filter === "REQUESTS" && !c.isPendingIncomingRequest && c.status !== "REQUEST_PENDING") return false;
      if (!q) return true;
      return c.title.toLowerCase().includes(q) || c.subtitle.toLowerCase().includes(q) || c.lastMessagePreview.toLowerCase().includes(q);
    });
  }, [conversations, filter, search]);

  const emitTyping = (typing: boolean) => {
    if (!selectedId) return;
    socketRef.current?.emit(typing ? "typing:start" : "typing:stop", { conversationId: selectedId });
  };

  const sendPayload = async (payload: Record<string, unknown>, optimistic?: string) => {
    if (!selectedId || sending) return;
    const clientId = crypto.randomUUID();
    setSending(true);
    try {
      await api(`/api/creator-hub/conversations/${selectedId}/messages`, {
        method: "POST",
        body: JSON.stringify({ ...payload, clientId, replyToId: replyTo?.id ?? null }),
      });
      setText("");
      setReplyTo(null);
      setPendingFile(null);
      setPreviewUrl(null);
      setVoiceBlob(null);
      setVoiceUrl(null);
      await loadMessages(selectedId);
      await loadConversations();
    } catch (err) {
      if (optimistic) {
        setMessages((current) => [
          ...current,
          {
            id: clientId,
            conversationId: selectedId,
            senderId: myUserId || "",
            senderName: myName,
            senderUsername: "",
            senderAvatarUrl: myAvatar,
            parsed: { kind: "TEXT", text: optimistic },
            createdAt: new Date().toISOString(),
            readAt: null,
            failed: true,
            pendingText: optimistic,
          },
        ]);
      }
      push(err instanceof Error ? err.message : "Failed to send message.", "err");
    } finally {
      setSending(false);
    }
  };

  const sendText = async () => {
    if (editing) {
      if (!text.trim() || sending) return;
      setSending(true);
      try {
        await api(`/api/creator-hub/messages/${editing.id}/edit`, {
          method: "PATCH",
          body: JSON.stringify({ text: text.trim() }),
        });
        setEditing(null);
        setText("");
        if (selectedId) await loadMessages(selectedId);
      } catch (err) {
        push(err instanceof Error ? err.message : "Could not edit message.", "err");
      } finally {
        setSending(false);
      }
      return;
    }
    if (pendingFile) {
      await sendSelectedFile();
      return;
    }
    if (voiceBlob) {
      await sendVoice();
      return;
    }
    if (!text.trim()) return;
    await sendPayload({ text: text.trim() }, text.trim());
  };

  const uploadFile = (file: File) =>
    new Promise<{ id: string; fileName: string; mimeType: string; sizeBytes: number }>((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open("POST", "/api/creator-hub/upload");
      xhr.setRequestHeader("x-fdf-requested-with", "fdf");
      xhr.upload.onprogress = (event) => {
        if (event.lengthComputable) setUploadPct(Math.round((event.loaded / event.total) * 100));
      };
      xhr.onload = () => {
        try {
          const json = JSON.parse(xhr.responseText);
          if (xhr.status >= 200 && xhr.status < 300) resolve(json.data ?? json);
          else reject(new Error(json.error?.message || json.error || "Upload failed."));
        } catch {
          reject(new Error("Upload failed."));
        }
      };
      xhr.onerror = () => reject(new Error("Upload failed."));
      const form = new FormData();
      form.append("file", file);
      form.append("purpose", "creator_hub_chat_media");
      xhr.send(form);
    });

  const sendSelectedFile = async () => {
    if (!pendingFile) return;
    setUploading(true);
    try {
      const uploaded = await uploadFile(pendingFile);
      await sendPayload({
        text: text.trim() || pendingFile.name,
        attachment: {
          fileId: uploaded.id,
          fileName: uploaded.fileName,
          mimeType: uploaded.mimeType || pendingFile.type,
          sizeBytes: uploaded.sizeBytes || pendingFile.size,
        },
      });
    } catch (err) {
      push(err instanceof Error ? err.message : "Failed to send attachment.", "err");
    } finally {
      setUploading(false);
      setUploadPct(null);
    }
  };

  const sendVoice = async () => {
    if (!voiceBlob) return;
    setUploading(true);
    try {
      const file = new File([voiceBlob], `voice-${Date.now()}.webm`, { type: voiceBlob.type || "audio/webm" });
      const uploaded = await uploadFile(file);
      await sendPayload({
        text: "Voice message",
        voiceDurationSeconds: Math.max(1, recordSeconds),
        attachment: {
          fileId: uploaded.id,
          fileName: uploaded.fileName,
          mimeType: uploaded.mimeType || file.type,
          sizeBytes: uploaded.sizeBytes || file.size,
        },
      });
    } catch (err) {
      push(err instanceof Error ? err.message : "Voice message failed.", "err");
    } finally {
      setUploading(false);
      setUploadPct(null);
    }
  };

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      chunksRef.current = [];
      recorder.ondataavailable = (event) => {
        if (event.data.size) chunksRef.current.push(event.data);
      };
      recorder.onstop = () => {
        stream.getTracks().forEach((track) => track.stop());
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || "audio/webm" });
        setVoiceBlob(blob);
        setVoiceUrl(URL.createObjectURL(blob));
      };
      recorderRef.current = recorder;
      recorder.start();
      setRecording(true);
      setRecordSeconds(0);
      recordTimer.current = window.setInterval(() => setRecordSeconds((value) => value + 1), 1000);
    } catch {
      push("Microphone permission is required to record a voice message.", "err");
    }
  };

  const stopRecording = () => {
    recorderRef.current?.stop();
    setRecording(false);
    if (recordTimer.current) window.clearInterval(recordTimer.current);
  };

  const react = async (messageId: string, emoji: string) => {
    try {
      await api(`/api/creator-hub/messages/${messageId}/react`, { method: "POST", body: JSON.stringify({ emoji }) });
      setReactFor(null);
      if (selectedId) await loadMessages(selectedId, false);
    } catch (err) {
      push(err instanceof Error ? err.message : "Failed to react.", "err");
    }
  };

  const openDetails = async () => {
    if (!selectedId) return;
    try {
      const data = await loadDetails(selectedId);
      setDetails(data);
      setDetailsOpen(true);
    } catch (err) {
      push(err instanceof Error ? err.message : "Could not load conversation details.", "err");
    }
  };

  const patchState = async (body: Record<string, unknown>, message: string) => {
    if (!selectedId) return;
    try {
      await api(`/api/creator-hub/conversations/${selectedId}/state`, { method: "PATCH", body: JSON.stringify(body) });
      push(message);
      setHeaderMenu(false);
      setConvMenu(false);
      if (body.archived || body.deleteForMe) {
        setSelectedId(null);
        setMobileShowChat(false);
      }
      await loadConversations();
      if (selectedId && (body.clear || body.deleteForMe)) await loadMessages(selectedId);
    } catch (err) {
      push(err instanceof Error ? err.message : "Could not update conversation.", "err");
    }
  };

  const searchRecipients = async (q: string) => {
    setRecipientQuery(q);
    try {
      setRecipients(await api<Recipient[]>(`/api/creator-hub/conversations/recipients?q=${encodeURIComponent(q)}`));
    } catch {
      setRecipients([]);
    }
  };

  const startDirect = async (userId: string) => {
    try {
      const conv = await api<{ id: string }>("/api/creator-hub/conversations/direct", {
        method: "POST",
        body: JSON.stringify({ targetUserId: userId }),
      });
      setNewOpen(false);
      await loadConversations();
      setSelectedId(conv.id);
      setMobileShowChat(true);
    } catch (err) {
      push(err instanceof Error ? err.message : "Could not start conversation.", "err");
    }
  };

  const createGroup = async () => {
    try {
      const group = await api<{ id: string }>("/api/creator-hub/groups", {
        method: "POST",
        body: JSON.stringify({
          name: groupName.trim(),
          description: groupDescription.trim() || "Creator Hub group",
          category: "Community",
          privacy: "COMMUNITY",
          inviteUserIds: groupMembers,
        }),
      });
      setGroupOpen(false);
      setGroupName("");
      setGroupDescription("");
      setGroupMembers([]);
      push("Group created.");
      await loadConversations();
      const list = await api<SocialConversation[]>("/api/creator-hub/conversations");
      const match = list.find((item) => item.groupId === group.id);
      if (match) {
        setSelectedId(match.id);
        setMobileShowChat(true);
      }
    } catch (err) {
      push(err instanceof Error ? err.message : "Could not create group.", "err");
    }
  };

  const openShared = async (postId: string, kind: string) => {
    try {
      const post = await api<CreatorPost>(`/api/creator-hub/posts/${postId}`);
      if (kind === "REEL" || post.kind === "REEL") {
        setViewerReels([post]);
        setReelIdx(0);
      } else {
        setSelectedPost(post);
      }
    } catch {
      push("This content is unavailable.", "err");
    }
  };

  const hasContent = Boolean(text.trim() || pendingFile || voiceBlob);

  return (
    <div className="flex h-[calc(100dvh-7.5rem)] min-h-[520px] flex-col gap-3 lg:h-[calc(100dvh-6.5rem)]">
      <header className={`items-center justify-between gap-3 ${mobileShowChat ? "hidden lg:flex" : "flex"}`}>
        <div className="flex items-center gap-3">
          <CreatorAvatar src={myAvatar} name={myName} size="sm" />
          <div>
            <h1 className="text-xl font-bold text-[#0F172A]">Messages</h1>
            <p className="text-xs text-[#64748B]">Connect and communicate with your community.</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setNewOpen(true);
              void searchRecipients("");
            }}
            className="inline-flex h-11 items-center gap-1.5 rounded-xl bg-[#F43F5E] px-3 text-sm font-semibold text-white hover:bg-[#E11D48]"
          >
            <Plus className="h-4 w-4" /> New Message
          </button>
          <button
            type="button"
            onClick={() => {
              setGroupOpen(true);
              void searchRecipients("");
            }}
            className="hidden h-11 items-center gap-1.5 rounded-xl border border-[#FECDD3] bg-white px-3 text-sm font-semibold text-[#E11D48] sm:inline-flex"
          >
            <Users className="h-4 w-4" /> New Group
          </button>
          <div className="relative">
            <button type="button" aria-label="More options" onClick={() => setHeaderMenu((v) => !v)} className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-[#E2E8F0] bg-white text-[#334155]">
              <MoreHorizontal className="h-4 w-4" />
            </button>
            {headerMenu && (
              <div className="absolute right-0 z-20 mt-1 w-48 rounded-xl border border-[#E2E8F0] bg-white p-1.5 shadow-lg">
                <button type="button" onClick={() => { setFilter("ARCHIVED"); setHeaderMenu(false); void loadConversations(true); }} className="flex h-11 w-full items-center rounded-lg px-3 text-left text-sm hover:bg-[#F8FAFC]">
                  Archived chats
                </button>
                <button type="button" onClick={() => { setFilter("ALL"); setHeaderMenu(false); void loadConversations(false); }} className="flex h-11 w-full items-center rounded-lg px-3 text-left text-sm hover:bg-[#F8FAFC]">
                  Inbox
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      <div className="flex min-h-0 flex-1 overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white">
        <aside className={`w-full shrink-0 flex-col border-[#E2E8F0] lg:w-[300px] lg:border-r ${mobileShowChat ? "hidden lg:flex" : "flex"}`}>
          <div className="space-y-2 border-b border-[#F1F5F9] p-3">
            <label className="relative block">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#94A3B8]" />
              <input
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setListQuerying(true);
                  window.setTimeout(() => setListQuerying(false), 180);
                }}
                placeholder="Search messages"
                className="h-10 w-full !pl-9 text-sm"
              />
              {search && (
                <button type="button" aria-label="Clear search" onClick={() => setSearch("")} className="absolute right-2 top-1/2 -translate-y-1/2 text-[#64748B]">
                  <X className="h-4 w-4" />
                </button>
              )}
            </label>
            <div className="flex flex-wrap gap-1">
              {(["ALL", "DIRECT", "GROUP", "UNREAD", "REQUESTS"] as const).map((item) => (
                <button
                  key={item}
                  type="button"
                  onClick={() => setFilter(item)}
                  className={`h-8 shrink-0 rounded-lg px-2.5 text-[11px] font-semibold ${filter === item ? "bg-[#FFF1F2] text-[#E11D48]" : "text-[#64748B] hover:bg-[#F8FAFC]"}`}
                >
                  {item === "ALL" ? "All" : item === "DIRECT" ? "Direct" : item === "GROUP" ? "Groups" : item === "UNREAD" ? "Unread" : "Requests"}
                </button>
              ))}
            </div>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto">
            {loadingList || listQuerying ? (
              <div className="space-y-2 p-3">
                {[1, 2, 3, 4].map((n) => <div key={n} className="h-14 animate-pulse rounded-xl bg-[#F8FAFC]" />)}
              </div>
            ) : filtered.length === 0 ? (
              <p className="p-6 text-center text-xs text-[#64748B]">{search ? "No conversations match this search." : "No conversations yet."}</p>
            ) : (
              filtered.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => {
                    setSelectedId(c.id);
                    setMobileShowChat(true);
                  }}
                  className={`flex w-full min-w-0 items-center gap-3 overflow-hidden px-3 py-2.5 text-left transition duration-200 ${selectedId === c.id ? "bg-[#FFF1F2]" : "hover:bg-[#F8FAFC]"}`}
                >
                  <span className={`relative ${selectedId === c.id ? "before:absolute before:-left-3 before:top-1 before:h-8 before:w-0.5 before:rounded-full before:bg-[#F43F5E]" : ""}`}>
                    <CreatorAvatar src={c.avatarUrl} name={c.title} size="md" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center justify-between gap-2">
                      <span className="truncate text-sm font-semibold text-[#0F172A]">{c.title}</span>
                      <span className="shrink-0 whitespace-nowrap pl-2 text-[10px] text-[#94A3B8]">{inboxTime(c.lastMessageAt)}</span>
                    </span>
                    <span className="mt-0.5 flex items-center gap-1 text-xs text-[#64748B]">
                      {c.pinned && <Pin className="h-3 w-3 text-[#F43F5E]" />}
                      {c.muted && <span className="text-[10px]">Muted</span>}
                      <span className="truncate">{c.lastMessagePreview}</span>
                      {c.unreadCount > 0 && (
                        <span className="ml-auto grid h-5 min-w-5 place-items-center rounded-full bg-[#F43F5E] px-1 text-[10px] font-bold text-white">{c.unreadCount}</span>
                      )}
                    </span>
                  </span>
                </button>
              ))
            )}
          </div>
        </aside>

        <section className={`min-w-0 flex-1 flex-col ${mobileShowChat ? "flex" : "hidden lg:flex"}`}>
          {!activeConv ? (
            <div className="flex flex-1 items-center justify-center text-sm text-[#64748B]">Select a conversation to start messaging.</div>
          ) : (
            <>
              <div className="flex items-center justify-between gap-2 border-b border-[#E2E8F0] px-3 py-2.5">
                <div className="flex min-w-0 items-center gap-2">
                  <button type="button" aria-label="Back to conversations" onClick={() => setMobileShowChat(false)} className="inline-flex h-11 w-11 items-center justify-center rounded-lg lg:hidden">
                    <ArrowLeft className="h-4 w-4" />
                  </button>
                  <CreatorAvatar src={activeConv.avatarUrl} name={activeConv.title} size="sm" />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-[#0F172A]">{activeConv.title}</p>
                    <p className="truncate text-[11px] text-[#64748B]">
                      {typingLabel || (activeConv.kind === "GROUP" ? activeConv.subtitle : online ? "Online" : activeConv.subtitle)}
                    </p>
                  </div>
                </div>
                <div className="flex items-center">
                  {activeConv.kind === "DIRECT" && activeConv.peerUserId && (
                    <>
                      <button
                        type="button"
                        aria-label="Voice call"
                        title="Voice call"
                        onClick={() => window.dispatchEvent(new CustomEvent("fdf:start-call", { detail: { conversationId: activeConv.id, peerUserId: activeConv.peerUserId, peerName: activeConv.title, peerAvatarUrl: activeConv.avatarUrl, callType: "VOICE" } }))}
                        className="inline-flex h-11 w-11 items-center justify-center rounded-lg text-[#E11D48] hover:bg-[#FFF1F2]"
                      >
                        <Phone className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        aria-label="Video call"
                        title="Video call"
                        onClick={() => window.dispatchEvent(new CustomEvent("fdf:start-call", { detail: { conversationId: activeConv.id, peerUserId: activeConv.peerUserId, peerName: activeConv.title, peerAvatarUrl: activeConv.avatarUrl, callType: "VIDEO" } }))}
                        className="inline-flex h-11 w-11 items-center justify-center rounded-lg text-[#E11D48] hover:bg-[#FFF1F2]"
                      >
                        <Video className="h-4 w-4" />
                      </button>
                    </>
                  )}
                  <button type="button" aria-label="Conversation details" title="Conversation details" onClick={() => void openDetails()} className="inline-flex h-11 w-11 items-center justify-center rounded-lg text-[#334155] hover:bg-[#F8FAFC]">
                    <Info className="h-4 w-4" />
                  </button>
                  <div className="relative">
                    <button type="button" aria-label="Conversation options" onClick={() => setConvMenu((v) => !v)} className="inline-flex h-11 w-11 items-center justify-center rounded-lg text-[#334155] hover:bg-[#F8FAFC]">
                      <MoreHorizontal className="h-4 w-4" />
                    </button>
                    {convMenu && (
                      <div className="absolute right-0 z-30 mt-1 w-52 rounded-xl border border-[#E2E8F0] bg-white p-1.5 shadow-lg">
                        {[
                          ["Mute for 1 hour", () => void patchState({ muteHours: 1 }, "Conversation muted.")],
                          ["Mute for 8 hours", () => void patchState({ muteHours: 8 }, "Conversation muted.")],
                          [activeConv.muted ? "Unmute" : "Mute until I turn it back on", () => void patchState({ muted: !activeConv.muted }, activeConv.muted ? "Conversation unmuted." : "Conversation muted.")],
                          [activeConv.pinned ? "Unpin conversation" : "Pin conversation", () => void patchState({ pinned: !activeConv.pinned }, "Conversation updated.")],
                          ["Mark as unread", () => void patchState({ markedUnread: true }, "Marked as unread.")],
                          [activeConv.archived ? "Unarchive" : "Archive conversation", () => void patchState({ archived: !activeConv.archived }, "Conversation updated.")],
                          ["Clear chat for me", () => void patchState({ clear: true }, "Chat cleared for you.")],
                          ["Delete conversation for me", () => void patchState({ deleteForMe: true }, "Conversation removed for you.")],
                        ].map(([label, action]) => (
                          <button key={String(label)} type="button" onClick={() => (action as () => void)()} className="flex h-10 w-full items-center rounded-lg px-3 text-left text-sm hover:bg-[#F8FAFC]">
                            {label as string}
                          </button>
                        ))}
                        {activeConv.peerUserId && (
                          <button
                            type="button"
                            onClick={() => {
                              void api(`/api/creator-hub/safety/block/${activeConv.peerUserId}`, { method: "POST" })
                                .then(() => {
                                  push("Member blocked.");
                                  setSelectedId(null);
                                  void loadConversations();
                                })
                                .catch((err) => push(err instanceof Error ? err.message : "Could not block member.", "err"));
                            }}
                            className="flex h-10 w-full items-center rounded-lg px-3 text-left text-sm text-[#DC2626] hover:bg-[#F8FAFC]"
                          >
                            Block member
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {activeConv.isPendingIncomingRequest && (
                <div className="flex items-center justify-between gap-2 border-b border-[#FECDD3] bg-[#FFF1F2] px-4 py-2 text-xs">
                  <span>Message request from {activeConv.title}</span>
                  <span className="flex gap-2">
                    <button type="button" className="h-9 rounded-lg bg-[#16A34A] px-3 font-semibold text-white" onClick={() => void api(`/api/creator-hub/conversations/${activeConv.id}/respond`, { method: "POST", body: JSON.stringify({ accept: true }) }).then(() => loadConversations())}>Accept</button>
                    <button type="button" className="h-9 rounded-lg border border-[#E2E8F0] px-3 font-semibold" onClick={() => void api(`/api/creator-hub/conversations/${activeConv.id}/respond`, { method: "POST", body: JSON.stringify({ accept: false }) }).then(() => loadConversations())}>Decline</button>
                  </span>
                </div>
              )}

              <div className="min-h-0 flex-1 space-y-2 overflow-y-auto bg-[#F8FAFC] px-3 py-3">
                {loadingMsgs && messages.length === 0 ? (
                  <p className="py-8 text-center text-xs text-[#64748B]">Loading messages...</p>
                ) : messages.length === 0 ? (
                  <p className="py-8 text-center text-xs text-[#64748B]">No messages yet. Say hello.</p>
                ) : (
                  messages.map((message, index) => {
                    const mine = message.senderId === myUserId;
                    const prev = messages[index - 1];
                    const showDay = !prev || dayLabel(prev.createdAt) !== dayLabel(message.createdAt);
                    const grouped = prev && prev.senderId === message.senderId && !showDay;
                    return (
                      <div key={message.id} id={`msg-${message.id}`}>
                        {showDay && (
                          <div className="my-3 flex items-center justify-center">
                            <span className="rounded-full bg-white px-3 py-1 text-[11px] font-medium text-[#64748B] shadow-sm">{dayLabel(message.createdAt)}</span>
                          </div>
                        )}
                        {firstUnreadId === message.id && (
                          <div className="my-2 flex items-center gap-2 text-[11px] font-semibold text-[#E11D48]">
                            <span className="h-px flex-1 bg-[#FECDD3]" />
                            New Messages
                            <span className="h-px flex-1 bg-[#FECDD3]" />
                          </div>
                        )}
                        {message.parsed.kind === "CALL" ? (
                          <div className="mx-auto flex max-w-xs items-center justify-center gap-2 rounded-full bg-white px-3 py-1.5 text-xs text-[#334155] shadow-sm">
                            {message.parsed.call.callType === "VIDEO" ? <Video className="h-3.5 w-3.5 text-[#F43F5E]" /> : <Phone className="h-3.5 w-3.5 text-[#F43F5E]" />}
                            <span>{message.parsed.text}</span>
                            {message.parsed.call.durationSeconds ? <span>{Math.floor(message.parsed.call.durationSeconds / 60)} min {message.parsed.call.durationSeconds % 60} sec</span> : null}
                            <span className="text-[#94A3B8]">{timeLabel(message.createdAt)}</span>
                          </div>
                        ) : (
                          <div className={`group flex ${mine ? "justify-end" : "justify-start"} ${grouped ? "mt-0.5" : "mt-2"}`}>
                            {!mine && (
                              <div className="mr-2 w-8 shrink-0">
                                {!grouped && <CreatorAvatar src={message.senderAvatarUrl} name={message.senderName} size="xs" />}
                              </div>
                            )}
                            <div className={`relative max-w-[82%] sm:max-w-[68%] ${mine ? "items-end" : "items-start"} flex flex-col`}>
                              <div
                                tabIndex={0}
                                onDoubleClick={() => setReactFor(message.id)}
                                onContextMenu={(event) => {
                                  event.preventDefault();
                                  setMenuId(message.id);
                                }}
                                className={`rounded-2xl px-3 py-2 text-[14px] leading-5 shadow-sm ${mine ? "rounded-br-md bg-[#E11D48] text-white" : "rounded-bl-md border border-[#E2E8F0] bg-white text-[#0F172A]"}`}
                              >
                                {!mine && activeConv.kind === "GROUP" && !grouped && <p className="mb-1 text-[11px] font-semibold text-[#E11D48]">{message.senderName}</p>}
                                {message.forwarded && <p className="mb-1 text-[11px] opacity-80">Forwarded</p>}
                                {message.replyTo && (
                                  <button
                                    type="button"
                                    onClick={() => document.getElementById(`msg-${message.replyTo?.id}`)?.scrollIntoView({ behavior: "smooth", block: "center" })}
                                    className={`mb-1 block w-full rounded-lg px-2 py-1 text-left text-[11px] ${mine ? "bg-white/15" : "bg-[#F8FAFC]"}`}
                                  >
                                    <span className="font-semibold">{message.replyTo.senderName}</span>
                                    <span className="block truncate">{message.replyTo.unavailable ? "Original message is unavailable." : message.replyTo.preview}</span>
                                  </button>
                                )}
                                {message.unsent ? (
                                  <p className="italic opacity-80">This message was unsent.</p>
                                ) : message.parsed.kind === "SHARED_CONTENT" ? (
                                  message.parsed.shared.creatorName === "Unavailable" ? (
                                    <p>{message.parsed.shared.contentType === "REEL" ? "This reel is unavailable." : message.parsed.shared.contentType === "STORY" ? "This story is unavailable." : "This content is unavailable."}</p>
                                  ) : (
                                    <button type="button" onClick={() => void openShared(message.parsed.kind === "SHARED_CONTENT" ? message.parsed.shared.postId : "", message.parsed.kind === "SHARED_CONTENT" ? message.parsed.shared.contentType : "POST")} className="block w-56 overflow-hidden rounded-xl bg-white text-left text-[#0F172A]">
                                      {message.parsed.shared.thumbnailFileId ? (
                                        // eslint-disable-next-line @next/next/no-img-element
                                        <img src={`/api/creator-hub/media/${message.parsed.shared.thumbnailFileId}`} alt="" className="h-32 w-full object-cover" />
                                      ) : (
                                        <div className="flex h-20 items-center justify-center bg-[#FFF1F2] text-xs">{message.parsed.shared.captionPreview}</div>
                                      )}
                                      <div className="space-y-0.5 p-2">
                                        <p className="text-[10px] font-semibold uppercase tracking-wide text-[#E11D48]">{message.parsed.shared.contentType === "REEL" ? "Reel" : message.parsed.shared.contentType === "STORY" ? "Story" : "Post"}</p>
                                        <p className="text-xs font-semibold">{message.parsed.shared.creatorName}</p>
                                        <p className="line-clamp-2 text-xs text-[#64748B]">{message.parsed.shared.captionPreview}</p>
                                        <p className="text-xs font-semibold text-[#E11D48]">{message.parsed.shared.contentType === "REEL" ? "Watch Reel" : message.parsed.shared.contentType === "STORY" ? "View Story" : "View Post"}</p>
                                      </div>
                                    </button>
                                  )
                                ) : message.parsed.kind === "VOICE" ? (
                                  <VoicePlayer src={`/api/creator-hub/media/${message.parsed.attachment.fileId}`} duration={message.parsed.durationSeconds} />
                                ) : message.parsed.kind === "ATTACHMENT" ? (
                                  message.parsed.attachment.mimeType.startsWith("image/") ? (
                                    <button type="button" onClick={() => setViewer(`/api/creator-hub/media/${message.parsed.kind === "ATTACHMENT" ? message.parsed.attachment.fileId : ""}`)}>
                                      {/* eslint-disable-next-line @next/next/no-img-element */}
                                      <img src={`/api/creator-hub/media/${message.parsed.attachment.fileId}`} alt={message.parsed.attachment.fileName} className="max-h-64 rounded-xl object-contain" />
                                    </button>
                                  ) : message.parsed.attachment.mimeType.startsWith("video/") ? (
                                    <video src={`/api/creator-hub/media/${message.parsed.attachment.fileId}`} controls preload="metadata" className="max-h-64 rounded-xl bg-black" />
                                  ) : (
                                    <a href={`/api/creator-hub/media/${message.parsed.attachment.fileId}`} className="text-xs font-semibold underline" target="_blank" rel="noreferrer">
                                      {message.parsed.attachment.fileName}
                                    </a>
                                  )
                                ) : (
                                  <p className="whitespace-pre-wrap break-words [overflow-wrap:anywhere]">
                                    {message.parsed.text.split(/(https?:\/\/[^\s]+)/g).map((part, partIndex) =>
                                      /^https?:\/\//.test(part) ? (
                                        <a key={partIndex} href={part} target="_blank" rel="noreferrer" className="underline">{part}</a>
                                      ) : (
                                        <span key={partIndex}>{part}</span>
                                      ),
                                    )}
                                  </p>
                                )}
                                <div className={`mt-1 flex items-center justify-end gap-1 text-[10px] ${mine ? "text-white/80" : "text-[#94A3B8]"}`}>
                                  {message.editedAt && <span>Edited</span>}
                                  {message.pinned && <Pin className="h-3 w-3" />}
                                  <span>{timeLabel(message.createdAt)}</span>
                                  {mine && (message.failed ? <span>Failed</span> : message.readAt ? <CheckCheck className="h-3 w-3" aria-label="Seen" /> : message.deliveredAt ? <CheckCheck className="h-3 w-3 opacity-70" aria-label="Delivered" /> : <Check className="h-3 w-3" aria-label="Sent" />)}
                                </div>
                              </div>
                              {message.failed && (
                                <button type="button" onClick={() => void sendPayload({ text: message.pendingText || "" }, message.pendingText)} className="mt-1 text-[11px] font-semibold text-[#DC2626]">Retry</button>
                              )}
                              {!!message.reactions?.length && (
                                <div className="mt-1 flex flex-wrap gap-1">
                                  {message.reactions.map((reaction) => (
                                    <button key={reaction.emoji} type="button" onClick={() => void react(message.id, reaction.emoji)} className={`rounded-full border px-1.5 py-0.5 text-[11px] ${reaction.byMe ? "border-[#FECDD3] bg-[#FFF1F2] text-[#E11D48]" : "border-[#E2E8F0] bg-white"}`}>
                                      {reaction.emoji} {reaction.count}
                                    </button>
                                  ))}
                                </div>
                              )}
                              <div className="mt-1 hidden gap-1 max-lg:!hidden lg:group-hover:flex lg:group-focus-visible:flex">
                                <button type="button" onClick={() => setReplyTo(message)} className="rounded-md px-1.5 text-[11px] text-[#64748B] hover:bg-white">Reply</button>
                                <button type="button" onClick={() => setReactFor(message.id)} className="rounded-md px-1.5 text-[11px] text-[#64748B] hover:bg-white">React</button>
                                <button type="button" onClick={() => setMenuId(menuId === message.id ? null : message.id)} className="rounded-md px-1.5 text-[11px] text-[#64748B] hover:bg-white">More</button>
                              </div>
                              <button type="button" className="mt-1 text-[11px] text-[#64748B] lg:hidden" onClick={() => setMenuId(message.id)}>Actions</button>
                              {reactFor === message.id && (
                                <div className="mt-1 flex flex-wrap gap-1 rounded-xl border border-[#E2E8F0] bg-white p-1.5 shadow-sm">
                                  {QUICK.map((emoji) => (
                                    <button key={emoji} type="button" onClick={() => void react(message.id, emoji)} className="grid h-9 w-9 place-items-center rounded-lg hover:bg-[#FFF1F2]">{emoji}</button>
                                  ))}
                                  <button type="button" aria-label="More reactions" onClick={() => setMoreEmojis((value) => !value)} className="grid h-9 w-9 place-items-center rounded-lg text-sm font-semibold text-[#E11D48] hover:bg-[#FFF1F2]">+</button>
                                  {moreEmojis && ["😊", "🙏", "👏", "💪", "✨", "🤝", "🎉", "🩷"].map((emoji) => (
                                    <button key={emoji} type="button" onClick={() => void react(message.id, emoji)} className="grid h-9 w-9 place-items-center rounded-lg hover:bg-[#FFF1F2]">{emoji}</button>
                                  ))}
                                </div>
                              )}
                              {menuId === message.id && (
                                <div className="mt-1 w-44 rounded-xl border border-[#E2E8F0] bg-white p-1 shadow-lg">
                                  <button type="button" className="flex h-9 w-full items-center px-2 text-left text-sm" onClick={() => { setReplyTo(message); setMenuId(null); }}>Reply</button>
                                  <button type="button" className="flex h-9 w-full items-center px-2 text-left text-sm" onClick={() => { void navigator.clipboard.writeText(message.parsed.text); setMenuId(null); }}>Copy text</button>
                                  <button type="button" className="flex h-9 w-full items-center px-2 text-left text-sm" onClick={() => { setForwardId(message.id); setMenuId(null); }}>Forward</button>
                                  {mine && message.parsed.kind === "TEXT" && !message.unsent && (
                                    <button type="button" className="flex h-9 w-full items-center px-2 text-left text-sm" onClick={() => { setEditing(message); setText(message.parsed.text); setMenuId(null); }}>Edit message</button>
                                  )}
                                  <button type="button" className="flex h-9 w-full items-center px-2 text-left text-sm" onClick={() => { void api(`/api/creator-hub/messages/${message.id}/pin`, { method: "POST", body: JSON.stringify({ pinned: !message.pinned }) }).then(() => { if (selectedId) void loadMessages(selectedId, false); }); setMenuId(null); }}>
                                    {message.pinned ? "Unpin" : "Pin message"}
                                  </button>
                                  <button type="button" className="flex h-9 w-full items-center px-2 text-left text-sm" onClick={() => { void api(`/api/creator-hub/messages/${message.id}/hide`, { method: "POST" }).then(() => { if (selectedId) void loadMessages(selectedId, false); }); setMenuId(null); }}>Delete for me</button>
                                  {mine && !message.unsent && (
                                    <button type="button" className="flex h-9 w-full items-center px-2 text-left text-sm text-[#DC2626]" onClick={() => { void api(`/api/creator-hub/messages/${message.id}/unsend`, { method: "POST" }).then(() => { if (selectedId) void loadMessages(selectedId, false); }); setMenuId(null); }}>Unsend</button>
                                  )}
                                  {!mine && (
                                    <button type="button" className="flex h-9 w-full items-center px-2 text-left text-sm" onClick={() => { setReportMsgId(message.id); setMenuId(null); }}>Report message</button>
                                  )}
                                </div>
                              )}
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
                <div ref={endRef} />
              </div>

              <div className="border-t border-[#E2E8F0] bg-white p-2.5 pb-[max(0.6rem,env(safe-area-inset-bottom))]">
                {replyTo && (
                  <div className="mb-2 flex items-center justify-between rounded-xl bg-[#FFF1F2] px-3 py-2 text-xs">
                    <span>Replying to {replyTo.senderName}: {replyTo.parsed.text.slice(0, 60)}</span>
                    <button type="button" aria-label="Cancel reply" onClick={() => setReplyTo(null)}><X className="h-4 w-4" /></button>
                  </div>
                )}
                {editing && (
                  <div className="mb-2 flex items-center justify-between rounded-xl bg-[#F8FAFC] px-3 py-2 text-xs">
                    <span>Editing message</span>
                    <button type="button" onClick={() => { setEditing(null); setText(""); }}>Cancel</button>
                  </div>
                )}
                {previewUrl && pendingFile && (
                  <div className="mb-2 flex items-center gap-2 rounded-xl border border-[#E2E8F0] p-2">
                    {pendingFile.type.startsWith("image/") ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={previewUrl} alt="" className="h-14 w-14 rounded-lg object-cover" />
                    ) : (
                      <span className="text-xs">{pendingFile.name}</span>
                    )}
                    <button type="button" onClick={() => { setPendingFile(null); setPreviewUrl(null); }} className="text-xs font-semibold text-[#E11D48]">Remove</button>
                  </div>
                )}
                {voiceUrl && (
                  <div className="mb-2 flex items-center gap-2 rounded-xl border border-[#E2E8F0] p-2">
                    <audio src={voiceUrl} controls className="h-9" />
                    <button type="button" onClick={() => { setVoiceBlob(null); setVoiceUrl(null); }} className="text-xs font-semibold text-[#E11D48]">Delete</button>
                  </div>
                )}
                {recording && <p className="mb-2 text-xs font-semibold text-[#E11D48]">Recording {recordSeconds}s</p>}
                {uploadPct !== null && <p className="mb-2 text-xs text-[#64748B]">Uploading {uploadPct}%</p>}
                <div className="flex items-end gap-1.5">
                  <div className="relative">
                    <button type="button" aria-label="Attachments" onClick={() => setAttachOpen((v) => !v)} className="inline-flex h-11 w-11 items-center justify-center rounded-xl text-[#64748B] hover:bg-[#FFF1F2] hover:text-[#E11D48]">
                      <Paperclip className="h-4 w-4" />
                    </button>
                    {attachOpen && (
                      <div className="absolute bottom-12 left-0 z-20 w-44 rounded-xl border border-[#E2E8F0] bg-white p-1.5 shadow-lg">
                        {[
                          ["Photo", "image/jpeg,image/png,image/webp"],
                          ["Video", "video/mp4,video/webm"],
                          ["Document", ".pdf,.doc,.docx,.txt"],
                        ].map(([label, accept]) => (
                          <button key={label} type="button" onClick={() => { if (fileRef.current) { fileRef.current.accept = accept; fileRef.current.click(); } setAttachOpen(false); }} className="flex h-10 w-full items-center rounded-lg px-3 text-left text-sm hover:bg-[#F8FAFC]">
                            {label}
                          </button>
                        ))}
                        <button
                          type="button"
                          onClick={() => {
                            setAttachOpen(false);
                            setShareMode("POST");
                            void api<CreatorPost[]>("/api/creator-hub/my-content?status=PUBLISHED")
                              .then((items) => setShareItems(items.filter((item) => item.kind !== "REEL" && item.status === "PUBLISHED").map((item) => ({ id: item.id, title: item.caption || "Post", detail: "Post" }))))
                              .catch(() => setShareItems([]));
                          }}
                          className="flex h-10 w-full items-center rounded-lg px-3 text-left text-sm hover:bg-[#F8FAFC]"
                        >
                          Share Post
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setAttachOpen(false);
                            setShareMode("REEL");
                            void api<CreatorPost[]>("/api/creator-hub/my-content?status=PUBLISHED")
                              .then((items) => setShareItems(items.filter((item) => item.kind === "REEL" && item.status === "PUBLISHED").map((item) => ({ id: item.id, title: item.caption || "Reel", detail: "Reel" }))))
                              .catch(() => setShareItems([]));
                          }}
                          className="flex h-10 w-full items-center rounded-lg px-3 text-left text-sm hover:bg-[#F8FAFC]"
                        >
                          Share Reel
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setAttachOpen(false);
                            setShareMode("STORY");
                            void api<Array<{ author: { id: string }; stories: Array<{ id: string; caption: string | null; isOwner: boolean }> }>>("/api/creator-hub/stories")
                              .then((groups) => setShareItems(groups.flatMap((group) => group.stories.filter((story) => story.isOwner).map((story) => ({ id: story.id, title: story.caption || "Story", detail: "Story" })))))
                              .catch(() => setShareItems([]));
                          }}
                          className="flex h-10 w-full items-center rounded-lg px-3 text-left text-sm hover:bg-[#F8FAFC]"
                        >
                          Share Story
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setAttachOpen(false);
                            setShareMode("PROFILE");
                            void searchRecipients("");
                          }}
                          className="flex h-10 w-full items-center rounded-lg px-3 text-left text-sm hover:bg-[#F8FAFC]"
                        >
                          Share Member Profile
                        </button>
                      </div>
                    )}
                    <input
                      ref={fileRef}
                      type="file"
                      className="hidden"
                      onChange={(event) => {
                        const file = event.target.files?.[0];
                        if (!file) return;
                        setPendingFile(file);
                        setPreviewUrl(URL.createObjectURL(file));
                        event.target.value = "";
                      }}
                    />
                  </div>
                  <EmojiPicker onSelect={(emoji) => insertAtCursor(inputRef.current, text, emoji, setText)} />
                  <textarea
                    ref={inputRef}
                    value={text}
                    rows={1}
                    placeholder="Write a message..."
                    onChange={(event) => {
                      setText(event.target.value);
                      emitTyping(true);
                      if (typingTimer.current) window.clearTimeout(typingTimer.current);
                      typingTimer.current = window.setTimeout(() => emitTyping(false), 1200);
                    }}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" && !event.shiftKey && window.innerWidth >= 768) {
                        event.preventDefault();
                        void sendText();
                      }
                    }}
                    className="max-h-28 min-h-11 flex-1 resize-none rounded-xl border border-[#E2E8F0] px-3 py-2.5 text-sm"
                  />
                  {hasContent || editing ? (
                    <button type="button" aria-label="Send message" disabled={sending || uploading} onClick={() => void sendText()} className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-[#F43F5E] text-white hover:bg-[#E11D48] disabled:opacity-50">
                      <Send className="h-4 w-4" />
                    </button>
                  ) : recording ? (
                    <button type="button" onClick={stopRecording} className="h-11 rounded-xl bg-[#F43F5E] px-3 text-xs font-semibold text-white">Stop</button>
                  ) : (
                    <button type="button" aria-label="Record voice message" onClick={() => void startRecording()} className="inline-flex h-11 w-11 items-center justify-center rounded-xl text-[#E11D48] hover:bg-[#FFF1F2]">
                      <Mic className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </div>
            </>
          )}
        </section>

        {detailsOpen && details && (
          <aside className="fixed inset-y-0 right-0 z-40 w-[min(100%,320px)] overflow-y-auto border-l border-[#E2E8F0] bg-white p-4 shadow-xl lg:static lg:z-auto lg:w-[300px] lg:shadow-none">
            <div className="flex items-center justify-between">
              <p className="text-sm font-semibold">Details</p>
              <button type="button" aria-label="Close details" onClick={() => setDetailsOpen(false)}><X className="h-4 w-4" /></button>
            </div>
            <div className="mt-4 text-center">
              <div className="flex justify-center">
                <CreatorAvatar src={details.peer?.avatarUrl || details.group?.avatarUrl} name={details.peer?.displayName || details.group?.name || "Chat"} size="lg" />
              </div>
              <p className="mt-2 text-sm font-semibold">{details.peer?.displayName || details.group?.name}</p>
              <p className="text-xs text-[#64748B]">{details.peer?.username ? `@${details.peer.username}` : `${details.group?.memberCount ?? 0} members`}</p>
              {details.peer?.username && (
                <Link href={`/dashboard/creator-hub/profile/${details.peer.username}`} className="mt-2 inline-flex h-9 items-center text-xs font-semibold text-[#E11D48]">View Profile</Link>
              )}
              {details.group?.description && <p className="mt-2 text-xs text-[#64748B]">{details.group.description}</p>}
            </div>
            <label className="mt-4 block text-xs font-semibold text-[#64748B]">Search conversation</label>
            <div className="mt-1 flex gap-1">
              <input value={chatSearch} onChange={(e) => setChatSearch(e.target.value)} className="h-10 flex-1 text-sm" placeholder="Search in conversation" />
              <button
                type="button"
                className="h-10 rounded-xl border border-[#E2E8F0] px-2 text-xs font-semibold"
                onClick={() => {
                  if (!selectedId) return;
                  void api<Array<{ id: string; senderName: string; createdAt: string; preview: string }>>(`/api/creator-hub/conversations/${selectedId}/search?q=${encodeURIComponent(chatSearch)}`).then(setChatHits);
                }}
              >
                Search
              </button>
            </div>
            <div className="mt-2 space-y-1">
              {chatHits.map((hit) => (
                <button key={hit.id} type="button" onClick={() => document.getElementById(`msg-${hit.id}`)?.scrollIntoView({ behavior: "smooth", block: "center" })} className="block w-full rounded-lg px-2 py-1.5 text-left text-xs hover:bg-[#F8FAFC]">
                  <span className="font-semibold">{hit.senderName}</span>
                  <span className="block truncate text-[#64748B]">{hit.preview}</span>
                </button>
              ))}
            </div>
            {details.group && (
              <div className="mt-4">
                <p className="text-xs font-semibold text-[#64748B]">Members</p>
                <div className="mt-2 space-y-2">
                  {details.members.map((member) => (
                    <div key={member.userId} className="flex items-center gap-2">
                      <CreatorAvatar src={member.avatarUrl} name={member.displayName} size="xs" />
                      <span className="text-xs">{member.displayName}</span>
                    </div>
                  ))}
                </div>
                {details.group.role !== "MEMBER" && details.group.id && (
                  <button
                    type="button"
                    className="mt-3 h-10 w-full rounded-xl border border-[#FECDD3] text-xs font-semibold text-[#E11D48]"
                    onClick={() => {
                      const name = window.prompt("Group name", details.group?.name);
                      if (!name || !details.group) return;
                      void api(`/api/creator-hub/groups/${details.group.id}`, { method: "PATCH", body: JSON.stringify({ name }) })
                        .then(() => { push("Group updated."); void loadConversations(); void openDetails(); })
                        .catch((err) => push(err instanceof Error ? err.message : "Could not update group.", "err"));
                    }}
                  >
                    Edit group name
                  </button>
                )}
                <Link href="/dashboard/creator-hub/groups" className="mt-2 flex h-10 items-center justify-center rounded-xl border border-[#E2E8F0] text-xs font-semibold">Manage in My Groups</Link>
                {details.group.id && (
                  <button
                    type="button"
                    className="mt-2 h-10 w-full rounded-xl border border-[#E2E8F0] text-xs font-semibold"
                    onClick={() => {
                      void api(`/api/creator-hub/groups/${details.group?.id}/leave`, { method: "POST" })
                        .then(() => { push("Left group."); setDetailsOpen(false); setSelectedId(null); void loadConversations(); })
                        .catch((err) => push(err instanceof Error ? err.message : "Could not leave group.", "err"));
                    }}
                  >
                    Leave group
                  </button>
                )}
              </div>
            )}
            <div className="mt-4">
              <p className="text-xs font-semibold text-[#64748B]">Shared media</p>
              {(["PHOTO", "VIDEO", "REEL", "POST", "STORY", "FILE", "VOICE"] as const).map((kind) => {
                const items = details.media.filter((item) => item.kind === kind);
                if (!items.length) return null;
                return (
                  <div key={kind} className="mt-2">
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-[#94A3B8]">{kind === "PHOTO" ? "Photos" : kind === "VIDEO" ? "Videos" : kind === "REEL" ? "Reels" : kind === "POST" ? "Posts" : kind === "STORY" ? "Stories" : kind === "VOICE" ? "Voice" : "Files"}</p>
                    <div className="mt-1 grid grid-cols-3 gap-1.5">
                      {items.map((item) => (
                        <button
                          key={`${item.id}-${item.fileId}`}
                          type="button"
                          onClick={() => {
                            if ((item.kind === "REEL" || item.kind === "POST" || item.kind === "STORY") && item.postId) void openShared(item.postId, item.kind);
                            else if (item.url) setViewer(item.url);
                          }}
                          className="aspect-square overflow-hidden rounded-lg bg-[#F8FAFC] text-[10px] text-[#64748B]"
                        >
                          {item.url && item.kind !== "FILE" && item.kind !== "VOICE" ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={item.url} alt={item.fileName} className="h-full w-full object-cover" />
                          ) : (
                            <span className="block p-1">{item.fileName}</span>
                          )}
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })}
              {details.media.length === 0 && <p className="mt-2 text-xs text-[#94A3B8]">No shared media yet.</p>}
            </div>
            <div className="mt-4">
              <p className="text-xs font-semibold text-[#64748B]">Shared links</p>
              {details.links.length === 0 ? <p className="mt-1 text-xs text-[#94A3B8]">No links yet.</p> : details.links.map((link) => (
                <a key={`${link.id}-${link.url}`} href={link.url} target="_blank" rel="noreferrer" className="mt-1 block truncate text-xs text-[#E11D48]">{link.url}</a>
              ))}
            </div>
            <button type="button" onClick={() => void patchState({ muted: !details.muted }, details.muted ? "Conversation unmuted." : "Conversation muted.")} className="mt-4 flex h-10 w-full items-center gap-2 text-sm">
              <Archive className="h-4 w-4" /> {details.muted ? "Unmute notifications" : "Mute notifications"}
            </button>
          </aside>
        )}
      </div>

      {(newOpen || groupOpen) && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-[#0F172A]/40 p-0 sm:items-center sm:p-4">
          <div className="max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-t-2xl bg-white p-4 sm:rounded-2xl">
            <div className="flex items-center justify-between">
              <p className="text-sm font-semibold">{groupOpen ? "New Group" : "New Message"}</p>
              <button type="button" aria-label="Close" onClick={() => { setNewOpen(false); setGroupOpen(false); }}><X className="h-4 w-4" /></button>
            </div>
            {groupOpen && (
              <div className="mt-3 space-y-2">
                <input value={groupName} onChange={(e) => setGroupName(e.target.value)} placeholder="Group name" className="h-11 w-full text-sm" />
                <textarea value={groupDescription} onChange={(e) => setGroupDescription(e.target.value)} placeholder="Description" className="min-h-20 w-full rounded-xl border border-[#E2E8F0] p-2 text-sm" />
              </div>
            )}
            <input value={recipientQuery} onChange={(e) => void searchRecipients(e.target.value)} placeholder="Search members" className="mt-3 h-11 w-full text-sm" />
            <div className="mt-2 max-h-72 space-y-1 overflow-y-auto">
              {recipients.map((recipient) => (
                <button
                  key={recipient.userId}
                  type="button"
                  onClick={() => {
                    if (groupOpen) {
                      setGroupMembers((current) => current.includes(recipient.userId) ? current.filter((id) => id !== recipient.userId) : [...current, recipient.userId]);
                    } else {
                      void startDirect(recipient.userId);
                    }
                  }}
                  className={`flex w-full items-center gap-2 rounded-xl px-2 py-2 text-left hover:bg-[#F8FAFC] ${groupMembers.includes(recipient.userId) ? "bg-[#FFF1F2]" : ""}`}
                >
                  <CreatorAvatar src={recipient.avatarUrl} name={recipient.displayName} size="sm" />
                  <span>
                    <span className="block text-sm font-medium">{recipient.displayName}</span>
                    <span className="text-xs text-[#64748B]">@{recipient.username}</span>
                  </span>
                </button>
              ))}
            </div>
            {groupOpen && (
              <button type="button" disabled={!groupName.trim()} onClick={() => void createGroup()} className="mt-3 h-11 w-full rounded-xl bg-[#F43F5E] text-sm font-semibold text-white disabled:opacity-50">
                Create Group
              </button>
            )}
          </div>
        </div>
      )}

      {shareMode && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-[#0F172A]/40 p-0 sm:items-center sm:p-4">
          <div className="max-h-[80dvh] w-full max-w-md overflow-y-auto rounded-t-2xl bg-white p-4 sm:rounded-2xl">
            <div className="flex items-center justify-between">
              <p className="text-sm font-semibold">{shareMode === "PROFILE" ? "Share member profile" : `Share ${shareMode.toLowerCase()}`}</p>
              <button type="button" aria-label="Close share" onClick={() => setShareMode(null)}><X className="h-4 w-4" /></button>
            </div>
            <div className="mt-3 space-y-1">
              {shareMode === "PROFILE"
                ? recipients.map((recipient) => (
                    <button
                      key={recipient.userId}
                      type="button"
                      className="flex w-full items-center gap-2 rounded-xl px-2 py-2 text-left hover:bg-[#F8FAFC]"
                      onClick={() => {
                        void sendPayload({ text: `${recipient.displayName} (@${recipient.username}) /dashboard/creator-hub/profile/${recipient.username}` });
                        setShareMode(null);
                      }}
                    >
                      <CreatorAvatar src={recipient.avatarUrl} name={recipient.displayName} size="sm" />
                      <span className="text-sm">{recipient.displayName}</span>
                    </button>
                  ))
                : shareItems.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      className="flex w-full flex-col rounded-xl px-2 py-2 text-left hover:bg-[#F8FAFC]"
                      onClick={() => {
                        if (!selectedId) return;
                        const request = shareMode === "STORY"
                          ? api(`/api/creator-hub/conversations/${selectedId}/story`, { method: "POST", body: JSON.stringify({ storyId: item.id }) })
                          : api("/api/creator-hub/share", { method: "POST", body: JSON.stringify({ postId: item.id, conversationIds: [selectedId] }) });
                        void request
                          .then(() => {
                            setShareMode(null);
                            if (selectedId) {
                              void loadMessages(selectedId, false);
                              void loadConversations();
                            }
                          })
                          .catch((err) => push(err instanceof Error ? err.message : "Could not share this item.", "err"));
                      }}
                    >
                      <span className="text-sm font-medium">{item.title}</span>
                      <span className="text-xs text-[#64748B]">{item.detail}</span>
                    </button>
                  ))}
              {shareMode !== "PROFILE" && shareItems.length === 0 && <p className="py-6 text-center text-xs text-[#64748B]">Nothing available to share.</p>}
            </div>
          </div>
        </div>
      )}

      {forwardId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/40 p-4">
          <div className="w-full max-w-sm rounded-2xl bg-white p-4">
            <p className="text-sm font-semibold">Forward message</p>
            <div className="mt-2 max-h-72 overflow-y-auto">
              {conversations.map((conversation) => (
                <button
                  key={conversation.id}
                  type="button"
                  onClick={() => {
                    void api(`/api/creator-hub/messages/${forwardId}/forward`, { method: "POST", body: JSON.stringify({ conversationIds: [conversation.id] }) })
                      .then(() => { push("Message forwarded."); setForwardId(null); void loadConversations(); })
                      .catch((err) => push(err instanceof Error ? err.message : "Could not forward message.", "err"));
                  }}
                  className="flex w-full items-center gap-2 rounded-lg px-2 py-2 text-left text-sm hover:bg-[#F8FAFC]"
                >
                  {conversation.title}
                </button>
              ))}
            </div>
            <button type="button" onClick={() => setForwardId(null)} className="mt-2 h-10 w-full rounded-xl border border-[#E2E8F0] text-sm">Cancel</button>
          </div>
        </div>
      )}

      {viewer && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4" onClick={() => setViewer(null)}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={viewer} alt="" className="max-h-full max-w-full object-contain" />
        </div>
      )}

      <ReportModal open={Boolean(reportMsgId)} onClose={() => setReportMsgId(null)} targetType="MESSAGE" targetId={reportMsgId || ""} title="Report Message" />
      <CommentsDrawer open={Boolean(selectedPost)} onClose={() => setSelectedPost(null)} postId={selectedPost?.id ?? null} post={selectedPost} />
      <ReelViewerModal reels={viewerReels} activeIdx={reelIdx} onChangeIdx={setReelIdx} onClose={() => setReelIdx(null)} onUpdateReel={(id, updater) => setViewerReels((current) => current.map((reel) => (reel.id === id ? updater(reel) : reel)))} />
    </div>
  );
}

async function loadDetails(conversationId: string) {
  return api<{
    peer: { userId: string; displayName: string; username: string | null; avatarUrl: string | null } | null;
    group: { id: string; name: string; description: string; memberCount: number; avatarUrl: string | null; role: string } | null;
    members: Array<{ userId: string; displayName: string; username: string | null; avatarUrl: string | null }>;
    media: Array<{ id: string; kind: string; fileId: string; fileName: string; url: string | null; postId?: string }>;
    links: Array<{ id: string; url: string }>;
    muted: boolean;
  }>(`/api/creator-hub/conversations/${conversationId}/details`);
}

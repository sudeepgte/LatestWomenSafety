"use client";

import { useEffect, useRef, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Clock,
  Eye,
  ImagePlus,
  Loader2,
  Pause,
  Play,
  Plus,
  Send,
  Trash2,
  Type,
  X,
} from "lucide-react";
import { api } from "@/lib/api-client";
import { useToasts } from "@/components/ui/toast";
import { CreatorAvatar, formatRelativeTime } from "./avatar";
import { EmojiPicker, insertAtCursor } from "./emoji-picker";
import type { StoryGroup } from "./types";

const BG_THEMES: Record<string, string> = {
  rose: "bg-gradient-to-br from-[#F43F5E] to-[#BE123C]",
  navy: "bg-gradient-to-br from-[#0F172A] to-[#334155]",
  emerald: "bg-gradient-to-br from-[#16A34A] to-[#065F46]",
  amber: "bg-gradient-to-br from-[#D97706] to-[#92400E]",
};

export function StoryStrip({
  groups,
  myAvatarUrl,
  myDisplayName,
  onRefresh,
  externalCreatorOpen,
  onExternalCreatorClose,
}: {
  groups: StoryGroup[];
  myAvatarUrl?: string | null;
  myDisplayName?: string | null;
  onRefresh: () => void;
  externalCreatorOpen?: boolean;
  onExternalCreatorClose?: () => void;
}) {
  const push = useToasts((s) => s.push);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const [internalCreatorOpen, setInternalCreatorOpen] = useState(false);
  const creatorOpen = Boolean(externalCreatorOpen || internalCreatorOpen);
  const setCreatorOpen = (val: boolean) => {
    setInternalCreatorOpen(val);
    if (!val) onExternalCreatorClose?.();
  };

  const textStoryRef = useRef<HTMLTextAreaElement | null>(null);
  const storyCaptionRef = useRef<HTMLInputElement | null>(null);
  const [viewerGroupIdx, setViewerGroupIdx] = useState<number | null>(null);
  const [storyIdx, setStoryIdx] = useState(0);
  const [paused, setPaused] = useState(false);
  const [replyText, setReplyText] = useState("");
  const [sendingReply, setSendingReply] = useState(false);
  const [viewersList, setViewersList] = useState<
    Array<{ userId: string; displayName: string; username: string; avatarUrl?: string | null; emoji: string | null }> | null
  >(null);

  // Creator state
  const [mediaType, setMediaType] = useState<"TEXT" | "IMAGE" | "VIDEO">("TEXT");
  const [textContent, setTextContent] = useState("");
  const [caption, setCaption] = useState("");
  const [bgTheme, setBgTheme] = useState<"rose" | "navy" | "emerald" | "amber">("rose");
  const [audience, setAudience] = useState<"FOLLOWERS" | "COMMUNITY" | "ONLY_ME">("FOLLOWERS");
  const [mediaFileId, setMediaFileId] = useState<string | null>(null);
  const [mediaPreview, setMediaPreview] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [creating, setCreating] = useState(false);

  const activeGroup = viewerGroupIdx !== null ? groups[viewerGroupIdx] : null;
  const activeStory = activeGroup ? activeGroup.stories[storyIdx] : null;

  useEffect(() => {
    if (!activeStory) return;
    setViewersList(null);
    void api(`/api/creator-hub/stories/${activeStory.id}/view`, { method: "POST" }).catch(() => {});
  }, [activeStory]);

  useEffect(() => {
    if (!activeStory || paused) return;
    const timer = window.setTimeout(() => {
      if (activeGroup && storyIdx < activeGroup.stories.length - 1) {
        setStoryIdx((i) => i + 1);
      } else if (viewerGroupIdx !== null && viewerGroupIdx < groups.length - 1) {
        setViewerGroupIdx((g) => (g !== null ? g + 1 : null));
        setStoryIdx(0);
      } else {
        setViewerGroupIdx(null);
        setStoryIdx(0);
      }
    }, 6000);
    return () => window.clearTimeout(timer);
  }, [activeStory, activeGroup, storyIdx, viewerGroupIdx, groups.length, paused]);

  const handleFileChange = async (file: File | null) => {
    if (!file) return;
    const isVideo = file.type.startsWith("video/");
    const isImage = file.type.startsWith("image/");
    if (!isVideo && !isImage) {
      push("Please select an image (JPG, PNG, WEBP) or video (MP4, WEBM).", "err");
      return;
    }
    setUploading(true);
    try {
      const form = new FormData();
      form.append("file", file);
      form.append("purpose", isVideo ? "creator_hub_video" : "creator_hub_image");
      const res = await fetch("/api/creator-hub/upload", { method: "POST", body: form });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error?.message || "Upload failed");
      const data = json.data ?? json;
      setMediaFileId(data.id);
      setMediaPreview(data.url);
      setMediaType(isVideo ? "VIDEO" : "IMAGE");
    } catch (err) {
      push(err instanceof Error ? err.message : "Failed to upload story media.", "err");
    } finally {
      setUploading(false);
    }
  };

  const publishStory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (mediaType === "TEXT" && !textContent.trim()) {
      push("Write something for your text story or upload a photo/video.", "err");
      return;
    }
    if (mediaType !== "TEXT" && !mediaFileId) {
      push("Please upload a photo or video first.", "err");
      return;
    }
    setCreating(true);
    try {
      await api("/api/creator-hub/stories", {
        method: "POST",
        body: JSON.stringify({
          mediaType,
          mediaFileId,
          textContent: mediaType === "TEXT" ? textContent : null,
          caption: caption.trim() || null,
          bgTheme,
          audience,
        }),
      });
      push("Story published (expires in 24 hours).");
      setCreatorOpen(false);
      setTextContent("");
      setCaption("");
      setMediaFileId(null);
      setMediaPreview(null);
      setMediaType("TEXT");
      onRefresh();
    } catch (err) {
      push(err instanceof Error ? err.message : "Failed to publish story.", "err");
    } finally {
      setCreating(false);
    }
  };

  const reactEmoji = async (emoji: string) => {
    if (!activeStory) return;
    try {
      await api(`/api/creator-hub/stories/${activeStory.id}/react`, {
        method: "POST",
        body: JSON.stringify({ emoji }),
      });
      push(`Reacted ${emoji}`);
      onRefresh();
    } catch (err) {
      push(err instanceof Error ? err.message : "Reaction failed.", "err");
    }
  };

  const sendStoryReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeGroup || !replyText.trim() || sendingReply) return;
    setSendingReply(true);
    try {
      const conv = await api<{ id: string }>("/api/creator-hub/conversations/direct", {
        method: "POST",
        body: JSON.stringify({ targetUserId: activeGroup.author.id }),
      });
      await api(`/api/creator-hub/conversations/${conv.id}/messages`, {
        method: "POST",
        body: JSON.stringify({ text: `Replied to your story: ${replyText.trim()}` }),
      });
      setReplyText("");
      push("Reply sent via Creator Hub messages.");
    } catch (err) {
      push(err instanceof Error ? err.message : "Could not send story reply.", "err");
    } finally {
      setSendingReply(false);
    }
  };

  const loadViewers = async () => {
    if (!activeStory) return;
    try {
      const res = await api<{
        viewers: Array<{ userId: string; displayName: string; username: string; avatarUrl?: string | null; emoji: string | null }>;
      }>(`/api/creator-hub/stories/${activeStory.id}/viewers`);
      setViewersList(res.viewers);
      setPaused(true);
    } catch (err) {
      push(err instanceof Error ? err.message : "Could not load viewers.", "err");
    }
  };

  const deleteOwnStory = async () => {
    if (!activeStory) return;
    if (!window.confirm("Delete this story?")) return;
    try {
      await api(`/api/creator-hub/stories/${activeStory.id}`, { method: "DELETE" });
      push("Story deleted.");
      setViewerGroupIdx(null);
      onRefresh();
    } catch (err) {
      push(err instanceof Error ? err.message : "Failed to delete story.", "err");
    }
  };

  const scrollCarousel = (dir: -1 | 1) => {
    scrollRef.current?.scrollBy({ left: dir * 240, behavior: "smooth" });
  };

  const goPrevStory = () => {
    if (storyIdx > 0) {
      setStoryIdx((i) => i - 1);
    } else if (viewerGroupIdx !== null && viewerGroupIdx > 0) {
      const prevGrp = groups[viewerGroupIdx - 1];
      setViewerGroupIdx(viewerGroupIdx - 1);
      setStoryIdx(Math.max(0, (prevGrp?.stories.length ?? 1) - 1));
    }
  };

  const goNextStory = () => {
    if (activeGroup && storyIdx < activeGroup.stories.length - 1) {
      setStoryIdx((i) => i + 1);
    } else if (viewerGroupIdx !== null && viewerGroupIdx < groups.length - 1) {
      setViewerGroupIdx(viewerGroupIdx + 1);
      setStoryIdx(0);
    } else {
      setViewerGroupIdx(null);
      setStoryIdx(0);
    }
  };

  return (
    <>
      <div className="relative rounded-2xl border border-[#E2E8F0] bg-white px-3.5 py-3">
        {groups.length > 5 && (
          <>
            <button
              type="button"
              onClick={() => scrollCarousel(-1)}
              aria-label="Scroll stories left"
              className="hidden sm:grid absolute left-1.5 top-1/2 -translate-y-1/2 z-10 h-7 w-7 place-items-center rounded-full border border-[#E2E8F0] bg-white/95 text-[#0F172A] shadow-sm hover:bg-[#F8FAFC]"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => scrollCarousel(1)}
              aria-label="Scroll stories right"
              className="hidden sm:grid absolute right-1.5 top-1/2 -translate-y-1/2 z-10 h-7 w-7 place-items-center rounded-full border border-[#E2E8F0] bg-white/95 text-[#0F172A] shadow-sm hover:bg-[#F8FAFC]"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </>
        )}

        <div
          ref={scrollRef}
          className="flex items-center gap-4 overflow-x-auto pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {/* Current Member's Story Trigger */}
          <button
            type="button"
            onClick={() => setCreatorOpen(true)}
            className="flex w-16 shrink-0 flex-col items-center gap-1.5 text-center group"
          >
            <div className="relative p-[2px] rounded-full border border-[#E2E8F0] transition group-hover:scale-105">
              <CreatorAvatar src={myAvatarUrl} name={myDisplayName || "You"} size="xl" className="border-0" />
              <span className="absolute -bottom-0.5 -right-0.5 flex h-5 w-5 items-center justify-center rounded-full border-2 border-white bg-[#F43F5E] text-white shadow-xs">
                <Plus className="h-3 w-3 stroke-[2.5]" />
              </span>
            </div>
            <span className="w-full truncate text-[11px] font-medium text-[#0F172A]">
              Your Story
            </span>
          </button>

          {groups.map((grp, idx) => (
            <button
              key={grp.author.id}
              type="button"
              onClick={() => {
                setViewerGroupIdx(idx);
                setStoryIdx(0);
                setPaused(false);
              }}
              className="flex w-[68px] shrink-0 flex-col items-center gap-1.5 text-center group"
            >
              <div
                className={`rounded-full p-[2px] transition group-hover:scale-105 ${
                  grp.hasUnseen ? "bg-[#F43F5E]" : "bg-[#CBD5E1]"
                }`}
              >
                <div className="rounded-full bg-white p-[2px]">
                  <CreatorAvatar
                    src={grp.author.avatarUrl}
                    name={grp.author.displayName}
                    size="xl"
                    className="h-13 w-13 border-0"
                  />
                </div>
              </div>
              <span
                className={`w-full truncate text-[11px] ${
                  grp.hasUnseen ? "font-semibold text-[#0F172A]" : "font-normal text-[#64748B]"
                }`}
              >
                {grp.author.username}
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* Redesigned Story Creator Modal */}
      {creatorOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#0F172A]/60 p-0 sm:p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label="Create Story"
        >
          <div className="w-full h-[94dvh] sm:h-auto sm:max-h-[90vh] sm:max-w-lg rounded-t-2xl sm:rounded-2xl border border-[#E2E8F0] bg-white shadow-xl flex flex-col overflow-hidden">
            {/* Header */}
            <div className="flex items-center justify-between border-b border-[#E2E8F0] px-5 py-3.5 shrink-0">
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-bold text-[#0F172A]">Add to Your Story</h3>
                <span className="inline-flex items-center gap-1 rounded-full bg-[#F8FAFC] border border-[#E2E8F0] px-2 py-0.5 text-[10px] font-medium text-[#64748B]">
                  <Clock className="h-3 w-3" /> 24h
                </span>
              </div>
              <button
                type="button"
                onClick={() => setCreatorOpen(false)}
                aria-label="Close story creator"
                className="rounded-lg p-1.5 text-[#64748B] hover:bg-[#F8FAFC]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={publishStory} className="flex-1 overflow-y-auto p-5 space-y-4">
              {/* Mode Switch */}
              <div className="grid grid-cols-2 gap-2 rounded-xl bg-[#F8FAFC] p-1 border border-[#E2E8F0]">
                <button
                  type="button"
                  onClick={() => {
                    setMediaType("TEXT");
                    setMediaFileId(null);
                    setMediaPreview(null);
                  }}
                  className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold transition ${
                    mediaType === "TEXT"
                      ? "bg-white text-[#E11D48] shadow-xs"
                      : "text-[#64748B] hover:text-[#0F172A]"
                  }`}
                >
                  <Type className="h-3.5 w-3.5" /> Text Story
                </button>
                <label
                  className={`inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold transition ${
                    mediaType !== "TEXT"
                      ? "bg-white text-[#E11D48] shadow-xs"
                      : "text-[#64748B] hover:text-[#0F172A]"
                  }`}
                >
                  <ImagePlus className="h-3.5 w-3.5" />
                  <span>{uploading ? "Uploading..." : "Photo / Video"}</span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp,video/mp4,video/webm"
                    className="hidden"
                    onChange={(e) => void handleFileChange(e.target.files?.[0] || null)}
                  />
                </label>
              </div>

              {/* Preview / Composer Canvas */}
              {mediaType === "TEXT" ? (
                <div className="space-y-2.5">
                  <div
                    className={`relative flex min-h-[210px] flex-col items-center justify-center rounded-2xl p-6 text-white ${BG_THEMES[bgTheme]}`}
                  >
                    <textarea
                      ref={textStoryRef}
                      value={textContent}
                      onChange={(e) => setTextContent(e.target.value)}
                      placeholder="Type a thought, safety tip, or encouragement..."
                      rows={4}
                      maxLength={500}
                      className="w-full resize-none border-0 bg-transparent text-center text-base font-bold text-white placeholder:text-white/70 focus:ring-0 focus:shadow-none"
                    />
                  </div>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-medium text-[#64748B]">Backdrop:</span>
                      {(["rose", "navy", "emerald", "amber"] as const).map((t) => (
                        <button
                          key={t}
                          type="button"
                          aria-label={`${t} theme`}
                          onClick={() => setBgTheme(t)}
                          className={`h-6 w-6 rounded-full ${BG_THEMES[t]} ${
                            bgTheme === t ? "ring-2 ring-[#F43F5E] ring-offset-2" : ""
                          }`}
                        />
                      ))}
                    </div>
                    <EmojiPicker
                      align="right"
                      onSelect={(em) =>
                        insertAtCursor(textStoryRef.current, textContent, em, setTextContent)
                      }
                    />
                  </div>
                </div>
              ) : mediaPreview ? (
                <div className="relative overflow-hidden rounded-2xl border border-[#E2E8F0] bg-[#0F172A]">
                  {mediaType === "VIDEO" ? (
                    <video src={mediaPreview} controls className="max-h-72 w-full object-contain" />
                  ) : (
                    <img src={mediaPreview} alt="Story preview" className="max-h-72 w-full object-contain" />
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setMediaFileId(null);
                      setMediaPreview(null);
                      setMediaType("TEXT");
                    }}
                    aria-label="Remove story media"
                    className="absolute right-2.5 top-2.5 rounded-full bg-black/65 p-1.5 text-white hover:bg-black"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              ) : null}

              {/* Caption + Emoji */}
              <div className="space-y-1">
                <label className="text-xs font-semibold text-[#0F172A]">Caption (optional)</label>
                <div className="flex items-center gap-2">
                  <EmojiPicker
                    onSelect={(em) => insertAtCursor(storyCaptionRef.current, caption, em, setCaption)}
                  />
                  <input
                    ref={storyCaptionRef}
                    type="text"
                    value={caption}
                    onChange={(e) => setCaption(e.target.value)}
                    placeholder="Add a short caption..."
                    maxLength={300}
                    className="text-xs flex-1 min-h-[40px]"
                  />
                </div>
              </div>

              {/* Audience */}
              <div className="space-y-1">
                <label className="text-xs font-semibold text-[#0F172A]">Audience</label>
                <select
                  value={audience}
                  onChange={(e) => setAudience(e.target.value as "FOLLOWERS" | "COMMUNITY" | "ONLY_ME")}
                  className="text-xs min-h-[40px]"
                >
                  <option value="FOLLOWERS">Approved Followers Only</option>
                  <option value="COMMUNITY">Community Members</option>
                  <option value="ONLY_ME">Only Me</option>
                </select>
              </div>

              <button
                type="submit"
                disabled={creating || uploading}
                className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-[#F43F5E] text-xs font-semibold text-white hover:bg-[#E11D48] disabled:opacity-50 transition"
              >
                {creating ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                Publish Story
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Immersive Story Viewer */}
      {activeGroup && activeStory && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B1120]/95 sm:p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label="Story Viewer"
        >
          <div className="relative flex h-dvh w-screen sm:h-[88vh] sm:max-w-[420px] flex-col overflow-hidden sm:rounded-2xl bg-[#0F172A] text-white shadow-2xl">
            {/* Progress Bars */}
            <div className="flex gap-1.5 px-3 pt-3 pb-1.5 z-20">
              {activeGroup.stories.map((s, i) => (
                <div key={s.id} className="h-0.5 flex-1 overflow-hidden rounded-full bg-white/30">
                  <div
                    className={`h-full bg-white transition-all duration-300 ${
                      i < storyIdx ? "w-full" : i === storyIdx ? (paused ? "w-1/2" : "w-full") : "w-0"
                    }`}
                  />
                </div>
              ))}
            </div>

            {/* Header */}
            <div className="flex items-center justify-between px-3.5 py-2 z-20">
              <div className="flex items-center gap-2.5 min-w-0">
                <CreatorAvatar
                  src={activeGroup.author.avatarUrl}
                  name={activeGroup.author.displayName}
                  size="sm"
                  className="border-white/30"
                />
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <p className="text-xs font-bold truncate">@{activeGroup.author.username}</p>
                    <span className="text-[11px] text-white/65">
                      {formatRelativeTime(activeStory.createdAt)}
                    </span>
                  </div>
                  <p className="text-[10px] text-white/70 truncate">{activeGroup.author.displayName}</p>
                </div>
              </div>

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setPaused((p) => !p)}
                  aria-label={paused ? "Resume story" : "Pause story"}
                  className="rounded-full p-1.5 hover:bg-white/15 transition"
                >
                  {paused ? <Play className="h-4 w-4" /> : <Pause className="h-4 w-4" />}
                </button>
                {activeStory.isOwner && (
                  <>
                    <button
                      type="button"
                      onClick={() => void loadViewers()}
                      aria-label="View story viewers"
                      className="rounded-full p-1.5 hover:bg-white/15 transition"
                    >
                      <Eye className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void deleteOwnStory()}
                      aria-label="Delete story"
                      className="rounded-full p-1.5 text-rose-300 hover:bg-white/15 transition"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={() => setViewerGroupIdx(null)}
                  aria-label="Close story viewer"
                  className="rounded-full p-1.5 hover:bg-white/15 transition"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Story Body */}
            <div className="relative flex-1 flex items-center justify-center overflow-hidden select-none">
              {activeStory.mediaType === "TEXT" ? (
                <div
                  className={`flex h-full w-full items-center justify-center p-8 text-center ${
                    BG_THEMES[activeStory.bgTheme] || BG_THEMES.rose
                  }`}
                >
                  <p className="text-xl font-bold leading-relaxed">{activeStory.textContent}</p>
                </div>
              ) : activeStory.mediaType === "VIDEO" && activeStory.mediaUrl ? (
                <video
                  src={activeStory.mediaUrl}
                  autoPlay
                  playsInline
                  controls
                  className="max-h-full w-full object-contain"
                />
              ) : activeStory.mediaUrl ? (
                <img
                  src={activeStory.mediaUrl}
                  alt={activeStory.caption || "Story"}
                  className="max-h-full w-full object-contain"
                />
              ) : null}

              {/* Tap / Click Prev & Next */}
              <button
                type="button"
                aria-label="Previous story"
                onClick={goPrevStory}
                className="absolute left-2 top-1/2 -translate-y-1/2 rounded-full bg-black/40 p-2 text-white hover:bg-black/65 transition"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                aria-label="Next story"
                onClick={goNextStory}
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full bg-black/40 p-2 text-white hover:bg-black/65 transition"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>

            {activeStory.caption && (
              <div className="bg-black/55 px-4 py-2.5 text-center text-xs text-white/95">
                {activeStory.caption}
              </div>
            )}

            {/* Owner Viewers Sheet */}
            {viewersList && (
              <div className="max-h-48 overflow-y-auto bg-white p-4 text-[#0F172A] text-xs space-y-2.5 border-t border-[#E2E8F0]">
                <div className="flex items-center justify-between">
                  <p className="font-bold">Viewers ({viewersList.length})</p>
                  <button
                    type="button"
                    onClick={() => setViewersList(null)}
                    className="text-[11px] font-semibold text-[#64748B] hover:text-[#0F172A]"
                  >
                    Close
                  </button>
                </div>
                {viewersList.length === 0 ? (
                  <p className="text-[#64748B]">No views yet.</p>
                ) : (
                  viewersList.map((v) => (
                    <div key={v.userId} className="flex items-center justify-between py-1">
                      <div className="flex items-center gap-2 min-w-0">
                        <CreatorAvatar src={v.avatarUrl} name={v.displayName} size="xs" />
                        <span className="truncate font-medium">
                          {v.displayName} <span className="text-[#64748B]">@{v.username}</span>
                        </span>
                      </div>
                      <span className="text-sm">{v.emoji || ""}</span>
                    </div>
                  ))
                )}
              </div>
            )}

            {/* Reactions & Reply for Non-Owners */}
            {!activeStory.isOwner && (
              <div className="border-t border-white/10 bg-black/40 px-3.5 py-3 space-y-2.5 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
                <div className="flex items-center justify-center gap-2.5">
                  {["❤️", "👏", "💪", "🌸", "🙌"].map((em) => (
                    <button
                      key={em}
                      type="button"
                      onClick={() => void reactEmoji(em)}
                      className={`rounded-full px-2.5 py-1 text-base transition hover:scale-110 ${
                        activeStory.myReaction === em ? "bg-white/25 ring-1 ring-white/50" : "bg-white/10"
                      }`}
                    >
                      {em}
                    </button>
                  ))}
                </div>
                <form onSubmit={sendStoryReply} className="flex gap-2">
                  <input
                    type="text"
                    value={replyText}
                    onChange={(e) => setReplyText(e.target.value)}
                    placeholder="Send message..."
                    className="h-9 min-h-[36px] flex-1 rounded-full border border-white/25 bg-white/10 px-4 text-xs text-white placeholder:text-white/60 focus:border-white/60 focus:shadow-none"
                  />
                  <button
                    type="submit"
                    disabled={sendingReply || !replyText.trim()}
                    aria-label="Send story reply"
                    className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#F43F5E] text-white hover:bg-[#E11D48] disabled:opacity-50"
                  >
                    <Send className="h-3.5 w-3.5" />
                  </button>
                </form>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}

"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  ChevronLeft,
  ChevronRight,
  Eye,
  Heart,
  Pause,
  Play,
  Send,
  Trash2,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { api } from "@/lib/api-client";
import { useToasts } from "@/components/ui/toast";
import { CreatorAvatar, formatRelativeTime } from "@/components/creator-hub/avatar";
import {
  STORY_REACTION_EMOJIS,
  StoryRichText,
  StoryStickersLayer,
  StoryTextDisplay,
} from "@/components/creator-hub/story-themes";
import type { StoryGroup } from "@/components/creator-hub/types";

interface ViewerRow {
  userId: string;
  displayName: string;
  username: string;
  avatarUrl: string | null;
  viewedAt: string;
  emoji: string | null;
}

const IMAGE_TEXT_DURATION_MS = 6000;

export function StoryViewerModal({
  groups,
  viewerGroupIdx,
  storyIdx,
  onChangeGroup,
  onChangeStory,
  onClose,
  onRefresh,
  initialOpenViewers = false,
}: {
  groups: StoryGroup[];
  viewerGroupIdx: number | null;
  storyIdx: number;
  onChangeGroup: (idx: number | null) => void;
  onChangeStory: (idx: number) => void;
  onClose: () => void;
  onRefresh: () => void;
  initialOpenViewers?: boolean;
}) {
  const push = useToasts((s) => s.push);

  const [paused, setPaused] = useState(false);
  const [holdPaused, setHoldPaused] = useState(false);
  const [muted, setMuted] = useState(false);
  const [progress, setProgress] = useState(0); // 0..100
  const [replyText, setReplyText] = useState("");
  const [replyFocused, setReplyFocused] = useState(false);
  const [sendingReply, setSendingReply] = useState(false);
  const [viewersList, setViewersList] = useState<ViewerRow[] | null>(null);
  const [loadingViewers, setLoadingViewers] = useState(false);
  const [localReaction, setLocalReaction] = useState<string | null>(null);
  const [burstEmoji, setBurstEmoji] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [captionExpanded, setCaptionExpanded] = useState(false);

  const videoRef = useRef<HTMLVideoElement | null>(null);

  const activeGroup = viewerGroupIdx !== null ? groups[viewerGroupIdx] : null;
  const activeStory = activeGroup ? activeGroup.stories[storyIdx] : null;

  const effectivelyPaused =
    paused ||
    holdPaused ||
    replyFocused ||
    viewersList !== null ||
    confirmDelete ||
    captionExpanded;

  const goNextStory = useCallback(() => {
    if (!activeGroup || viewerGroupIdx === null) return;
    setViewersList(null);
    setConfirmDelete(false);
    setProgress(0);
    if (storyIdx + 1 < activeGroup.stories.length) {
      onChangeStory(storyIdx + 1);
    } else if (viewerGroupIdx + 1 < groups.length) {
      onChangeGroup(viewerGroupIdx + 1);
      onChangeStory(0);
    } else {
      onClose();
    }
  }, [activeGroup, viewerGroupIdx, storyIdx, groups.length, onChangeStory, onChangeGroup, onClose]);

  const goPrevStory = useCallback(() => {
    if (viewerGroupIdx === null) return;
    setViewersList(null);
    setConfirmDelete(false);
    setProgress(0);
    if (storyIdx > 0) {
      onChangeStory(storyIdx - 1);
    } else if (viewerGroupIdx > 0) {
      const prevGrp = groups[viewerGroupIdx - 1];
      onChangeGroup(viewerGroupIdx - 1);
      onChangeStory(Math.max(0, prevGrp.stories.length - 1));
    }
  }, [viewerGroupIdx, storyIdx, groups, onChangeGroup, onChangeStory]);

  // Reset per-story local state & mark view
  useEffect(() => {
    if (!activeStory) return;
    setLocalReaction(activeStory.myReaction ?? null);
    setProgress(0);
    setConfirmDelete(false);
    setCaptionExpanded(false);
    api(`/api/creator-hub/stories/${activeStory.id}/view`, { method: "POST" }).catch(() => {});
  }, [activeStory]);

  const loadViewers = useCallback(async () => {
    if (!activeStory) return;
    setLoadingViewers(true);
    try {
      const res = await api<{ totalViews: number; viewers: ViewerRow[] }>(
        `/api/creator-hub/stories/${activeStory.id}/viewers`,
      );
      setViewersList(res.viewers);
    } catch (err) {
      push(err instanceof Error ? err.message : "Failed to load viewers.", "err");
    } finally {
      setLoadingViewers(false);
    }
  }, [activeStory, push]);

  useEffect(() => {
    if (initialOpenViewers && activeStory?.isOwner) {
      void loadViewers();
    }
  }, [initialOpenViewers, activeStory?.id, activeStory?.isOwner, loadViewers]);

  // Pause when browser tab becomes hidden
  useEffect(() => {
    if (!activeStory) return;
    const onVis = () => {
      if (document.hidden) setPaused(true);
    };
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, [activeStory]);

  // Keyboard navigation
  useEffect(() => {
    if (!activeStory) return;
    const onKey = (e: KeyboardEvent) => {
      if (replyFocused) return;
      if (e.key === "Escape") onClose();
      else if (e.key === "ArrowRight") goNextStory();
      else if (e.key === "ArrowLeft") goPrevStory();
      else if (e.key === " ") {
        e.preventDefault();
        setPaused((p) => !p);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [activeStory, replyFocused, onClose, goNextStory, goPrevStory]);

  // Progress timer for TEXT and IMAGE stories
  useEffect(() => {
    if (!activeStory || activeStory.mediaType === "VIDEO" || effectivelyPaused) return;
    const stepMs = 60;
    const increment = (stepMs / IMAGE_TEXT_DURATION_MS) * 100;
    const id = setInterval(() => {
      setProgress((prev) => {
        if (prev + increment >= 100) {
          clearInterval(id);
          goNextStory();
          return 100;
        }
        return prev + increment;
      });
    }, stepMs);
    return () => clearInterval(id);
  }, [activeStory, effectivelyPaused, goNextStory]);

  // Sync video play/pause with effectivelyPaused
  useEffect(() => {
    const vid = videoRef.current;
    if (!vid) return;
    if (effectivelyPaused) {
      vid.pause();
    } else {
      vid.play().catch(() => {});
    }
  }, [effectivelyPaused, activeStory?.id]);

  if (!activeGroup || !activeStory) return null;

  async function reactStory(emoji: string) {
    if (!activeStory) return;
    const nextEmoji = localReaction === emoji ? "" : emoji;
    setLocalReaction(nextEmoji || null);
    if (nextEmoji) {
      setBurstEmoji(nextEmoji);
      setTimeout(() => setBurstEmoji(null), 650);
    }
    try {
      await api(`/api/creator-hub/stories/${activeStory.id}/react`, {
        method: "POST",
        body: JSON.stringify({ emoji: nextEmoji }),
      });
      onRefresh();
    } catch (err) {
      push(err instanceof Error ? err.message : "Could not react.", "err");
    }
  }

  async function sendStoryReply(e: React.FormEvent) {
    e.preventDefault();
    if (!replyText.trim() || !activeGroup || !activeStory) return;
    setSendingReply(true);
    try {
      const conv = await api<{ id: string }>("/api/creator-hub/conversations/direct", {
        method: "POST",
        body: JSON.stringify({ targetUserId: activeGroup.author.id }),
      });
      await api(`/api/creator-hub/conversations/${conv.id}/messages`, {
        method: "POST",
        body: JSON.stringify({
          text: `Replied to your story: "${replyText.trim()}"`,
        }),
      });
      setReplyText("");
      setReplyFocused(false);
      push("Reply sent in Messages.", "ok");
    } catch (err) {
      push(err instanceof Error ? err.message : "Failed to send reply.", "err");
    } finally {
      setSendingReply(false);
    }
  }

  async function deleteOwnStory() {
    if (!activeStory) return;
    try {
      await api(`/api/creator-hub/stories/${activeStory.id}`, { method: "DELETE" });
      push("Story deleted.", "ok");
      onClose();
      onRefresh();
    } catch (err) {
      push(err instanceof Error ? err.message : "Failed to delete story.", "err");
    }
  }

  const styleMeta = activeStory.styleMetadata;
  const mediaFit = styleMeta?.mediaFit === "cover" ? "object-cover" : "object-contain";
  const mediaScale = styleMeta?.mediaScale ?? 1;

  return (
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center bg-[#0B1120]/95 sm:p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Story Viewer"
    >
      {/* Desktop external Prev Group arrow */}
      {viewerGroupIdx !== null && viewerGroupIdx > 0 && (
        <button
          type="button"
          onClick={goPrevStory}
          aria-label="Previous story"
          className="hidden md:flex mr-4 h-10 w-10 items-center justify-center rounded-full bg-white/10 text-white hover:bg-[#F43F5E] transition"
        >
          <ChevronLeft className="h-5 w-5" />
        </button>
      )}

      <div className="relative flex h-dvh w-screen sm:h-[88vh] sm:max-w-[420px] flex-col overflow-hidden sm:rounded-2xl bg-[#0F172A] text-white shadow-2xl border border-white/10">
        {/* Progress Bars */}
        <div className="flex gap-1.5 px-3 pt-3 pb-1.5 z-30">
          {activeGroup.stories.map((s, i) => {
            const widthPct = i < storyIdx ? 100 : i === storyIdx ? progress : 0;
            return (
              <div key={s.id} className="h-1 flex-1 overflow-hidden rounded-full bg-white/25">
                <div
                  style={{ width: `${widthPct}%` }}
                  className="h-full bg-white transition-[width] duration-75 ease-linear"
                />
              </div>
            );
          })}
        </div>

        {/* Header */}
        <div className="flex items-center justify-between px-3.5 py-2 z-30 bg-gradient-to-b from-black/45 to-transparent">
          <Link
            href={`/dashboard/creator-hub/profile/${encodeURIComponent(activeGroup.author.username)}`}
            onClick={onClose}
            className="flex items-center gap-2.5 min-w-0 group"
          >
            <CreatorAvatar
              src={activeGroup.author.avatarUrl}
              name={activeGroup.author.displayName}
              size="sm"
              className="border-white/40"
            />
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <p className="text-xs font-bold truncate group-hover:underline">
                  @{activeGroup.author.username}
                </p>
                <span className="text-[11px] text-white/70">
                  {formatRelativeTime(activeStory.createdAt)}
                </span>
              </div>
              <p className="text-[10px] text-white/75 truncate">{activeGroup.author.displayName}</p>
            </div>
          </Link>

          <div className="flex items-center gap-1">
            {activeStory.mediaType === "VIDEO" && (
              <button
                type="button"
                onClick={() => setMuted((m) => !m)}
                aria-label={muted ? "Unmute video" : "Mute video"}
                className="rounded-full p-1.5 hover:bg-white/15 transition"
              >
                {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
              </button>
            )}
            <button
              type="button"
              onClick={() => setPaused((p) => !p)}
              aria-label={paused ? "Resume story" : "Pause story"}
              className="rounded-full p-1.5 hover:bg-white/15 transition"
            >
              {effectivelyPaused ? <Play className="h-4 w-4" /> : <Pause className="h-4 w-4" />}
            </button>
            {activeStory.isOwner && (
              <>
                <button
                  type="button"
                  onClick={() => (viewersList ? setViewersList(null) : void loadViewers())}
                  aria-label="View story viewers"
                  className="inline-flex items-center gap-1 rounded-full px-2 py-1 text-[11px] font-semibold hover:bg-white/15 transition"
                >
                  <Eye className="h-4 w-4" />
                  <span>{activeStory.viewsCount ?? 0}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  aria-label="Delete story"
                  className="rounded-full p-1.5 text-rose-300 hover:bg-white/15 transition"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close story viewer"
              className="rounded-full p-1.5 hover:bg-white/15 transition"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Story Body (Press-and-hold to pause) */}
        <div
          onPointerDown={() => setHoldPaused(true)}
          onPointerUp={() => setHoldPaused(false)}
          onPointerCancel={() => setHoldPaused(false)}
          className="relative flex-1 flex items-center justify-center overflow-hidden select-none"
        >
          {activeStory.mediaType === "TEXT" ? (
            <StoryTextDisplay
              text={activeStory.textContent}
              bgTheme={activeStory.bgTheme}
              styleMetadata={styleMeta}
              onNavigate={onClose}
            />
          ) : activeStory.mediaType === "VIDEO" && activeStory.mediaUrl ? (
            <video
              ref={videoRef}
              key={activeStory.id}
              src={activeStory.mediaUrl}
              autoPlay
              muted={muted}
              playsInline
              onTimeUpdate={(e) => {
                const v = e.currentTarget;
                if (v.duration > 0) {
                  setProgress(Math.min(100, (v.currentTime / v.duration) * 100));
                }
              }}
              onEnded={goNextStory}
              style={{ transform: `scale(${mediaScale})` }}
              className={`h-full w-full ${mediaFit}`}
            />
          ) : activeStory.mediaUrl ? (
            <img
              src={activeStory.mediaUrl}
              alt={activeStory.caption || "Story"}
              style={{ transform: `scale(${mediaScale})` }}
              className={`h-full w-full ${mediaFit}`}
            />
          ) : null}

          {/* Interactive Canvas Stickers */}
          <StoryStickersLayer
            stickers={styleMeta?.stickers}
            interactive
            onNavigate={onClose}
          />

          {/* Floating Reaction Burst */}
          {burstEmoji && (
            <div className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center">
              <span className="animate-bounce text-5xl drop-shadow-lg">{burstEmoji}</span>
            </div>
          )}

          {/* Tap / Click Prev & Next */}
          <button
            type="button"
            aria-label="Previous story"
            onClick={(e) => {
              e.stopPropagation();
              goPrevStory();
            }}
            className="absolute left-2 top-1/2 z-20 -translate-y-1/2 rounded-full bg-black/40 p-2 text-white hover:bg-black/65 transition"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            aria-label="Next story"
            onClick={(e) => {
              e.stopPropagation();
              goNextStory();
            }}
            className="absolute right-2 top-1/2 z-20 -translate-y-1/2 rounded-full bg-black/40 p-2 text-white hover:bg-black/65 transition"
          >
            <ChevronRight className="h-4 w-4" />
          </button>

          {/* Interactive Caption Overlay */}
          {activeStory.caption && (
            <div
              onClick={(e) => e.stopPropagation()}
              onPointerDown={(e) => e.stopPropagation()}
              className="absolute inset-x-0 bottom-0 z-20 bg-gradient-to-t from-black/85 via-black/55 to-transparent px-4 pt-8 pb-3.5 text-center"
            >
              <p
                className={`text-[13px] leading-relaxed text-white/95 break-words whitespace-pre-wrap ${
                  captionExpanded ? "max-h-40 overflow-y-auto" : "line-clamp-2"
                }`}
              >
                <StoryRichText text={activeStory.caption} onNavigate={onClose} />
              </p>
              {activeStory.caption.length > 100 && (
                <button
                  type="button"
                  onClick={() => setCaptionExpanded((v) => !v)}
                  className="mt-1 text-[11px] font-semibold text-[#FECDD3] hover:text-white underline underline-offset-2"
                >
                  {captionExpanded ? "Show less" : "More"}
                </button>
              )}
            </div>
          )}
        </div>

        {/* Confirm Delete Overlay */}
        {confirmDelete && (
          <div className="z-30 border-t border-white/15 bg-white p-4 text-[#0F172A]">
            <p className="text-xs font-bold">Delete this story?</p>
            <p className="mt-0.5 text-[11px] text-[#64748B]">
              It will be removed immediately for all viewers.
            </p>
            <div className="mt-3 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmDelete(false)}
                className="rounded-lg border border-[#E2E8F0] px-3 py-1.5 text-xs font-semibold text-[#334155]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void deleteOwnStory()}
                className="rounded-lg bg-[#E11D48] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#BE123C]"
              >
                Delete Story
              </button>
            </div>
          </div>
        )}

        {/* Owner Viewers & Reactions Sheet */}
        {viewersList && (
          <div className="z-30 max-h-60 overflow-y-auto bg-white p-4 text-[#0F172A] text-xs space-y-2.5 border-t border-[#E2E8F0]">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <p className="font-bold">Viewers ({viewersList.length})</p>
                <span className="inline-flex items-center gap-1 rounded-full bg-[#FFF1F2] px-2 py-0.5 text-[10px] font-semibold text-[#E11D48]">
                  <Heart className="h-3 w-3" /> {viewersList.filter((v) => v.emoji).length} reactions
                </span>
              </div>
              <button
                type="button"
                onClick={() => setViewersList(null)}
                className="text-[11px] font-semibold text-[#64748B] hover:text-[#0F172A]"
              >
                Close
              </button>
            </div>
            {loadingViewers ? (
              <p className="text-[#64748B]">Loading viewers...</p>
            ) : viewersList.length === 0 ? (
              <p className="text-[#64748B]">No views yet.</p>
            ) : (
              viewersList.map((v) => (
                <Link
                  key={v.userId}
                  href={`/dashboard/creator-hub/profile/${encodeURIComponent(v.username)}`}
                  onClick={onClose}
                  className="flex items-center justify-between rounded-lg px-1.5 py-1 hover:bg-[#F8FAFC] transition"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <CreatorAvatar src={v.avatarUrl} name={v.displayName} size="xs" />
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-[#0F172A]">{v.displayName}</p>
                      <p className="truncate text-[10px] text-[#64748B]">
                        @{v.username} • {formatRelativeTime(v.viewedAt)}
                      </p>
                    </div>
                  </div>
                  {v.emoji && <span className="text-base">{v.emoji}</span>}
                </Link>
              ))
            )}
          </div>
        )}

        {/* Quick Reactions & Direct Reply for Non-Owners */}
        {!activeStory.isOwner && (
          <div className="z-30 border-t border-white/10 bg-black/55 px-3.5 py-3 space-y-2.5 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
            {activeStory.canReact === false ? (
              <p className="text-center text-[11px] text-white/65">
                Reactions are restricted by this member&apos;s privacy settings.
              </p>
            ) : (
              <div className="flex items-center justify-center gap-1.5">
                {STORY_REACTION_EMOJIS.map((em) => {
                  const isSelected = localReaction === em;
                  return (
                    <button
                      key={em}
                      type="button"
                      aria-label={`React with ${em}`}
                      onClick={() => void reactStory(em)}
                      className={`rounded-full p-1.5 text-lg transition-transform hover:scale-125 ${
                        isSelected
                          ? "bg-[#F43F5E]/35 ring-2 ring-[#F43F5E] scale-110"
                          : "bg-white/10 hover:bg-white/20"
                      }`}
                    >
                      {em}
                    </button>
                  );
                })}
              </div>
            )}
            {activeStory.canReply === false ? (
              <p className="text-center text-[11px] text-white/65">
                Replies are restricted by this member&apos;s privacy settings.
              </p>
            ) : (
              <form onSubmit={sendStoryReply} className="flex items-center gap-2">
                <input
                  type="text"
                  value={replyText}
                  onFocus={() => setReplyFocused(true)}
                  onBlur={() => setReplyFocused(false)}
                  onChange={(e) => setReplyText(e.target.value)}
                  placeholder={`Reply to ${activeGroup.author.displayName}...`}
                  className="story-reply-input flex-1 rounded-full border border-white/25 bg-white/10 px-3.5 py-2 text-xs text-white placeholder:text-white/60 focus:border-[#F43F5E] focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={sendingReply || !replyText.trim()}
                  aria-label="Send story reply"
                  className="rounded-full bg-[#F43F5E] p-2.5 text-white hover:bg-[#E11D48] disabled:opacity-40 transition"
                >
                  <Send className="h-3.5 w-3.5" />
                </button>
              </form>
            )}
          </div>
        )}
      </div>

      {/* Desktop external Next Group arrow */}
      {viewerGroupIdx !== null && viewerGroupIdx + 1 < groups.length && (
        <button
          type="button"
          onClick={goNextStory}
          aria-label="Next story"
          className="hidden md:flex ml-4 h-10 w-10 items-center justify-center rounded-full bg-white/10 text-white hover:bg-[#F43F5E] transition"
        >
          <ChevronRight className="h-5 w-5" />
        </button>
      )}
    </div>
  );
}

"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  Bookmark,
  ChevronDown,
  ChevronUp,
  Copy,
  Flag,
  Heart,
  Loader2,
  MessageCircle,
  MoreHorizontal,
  Music2,
  Pause,
  Play,
  RefreshCw,
  Share2,
  Trash2,
  User,
  UserPlus,
  Volume2,
  VolumeX,
} from "lucide-react";
import { api } from "@/lib/api-client";
import { useToasts } from "@/components/ui/toast";
import { CreatorAvatar, formatRelativeTime } from "./avatar";
import { CommentsDrawer } from "./comments-drawer";
import { ShareModal } from "./share-modal";
import { ReportModal } from "./report-modal";
import type { CreatorPost } from "./types";

function fmtTime(sec: number) {
  if (!Number.isFinite(sec) || sec < 0) return "0:00";
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, "0")}`;
}

export function ImmersiveReelsPlayer({
  reels,
  activeIdx,
  onChangeIdx,
  onUpdateReel,
  onRemovedReel,
}: {
  reels: CreatorPost[];
  activeIdx: number;
  onChangeIdx: (idx: number) => void;
  onUpdateReel: (reelId: string, updater: (prev: CreatorPost) => CreatorPost) => void;
  onRemovedReel: (reelId: string) => void;
}) {
  const push = useToasts((s) => s.push);
  const [muted, setMuted] = useState(true);
  const [playing, setPlaying] = useState(true);
  const [buffering, setBuffering] = useState(false);
  const [mediaError, setMediaError] = useState(false);
  const [progress, setProgress] = useState(0);
  const [duration, setDuration] = useState(0);
  const [currentTime, setCurrentTime] = useState(0);
  const [expandedCaption, setExpandedCaption] = useState(false);
  const [likeAnim, setLikeAnim] = useState(false);
  const [commentsOpen, setCommentsOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [requestedFollow, setRequestedFollow] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const touchStartY = useRef<number | null>(null);
  const playerContainerRef = useRef<HTMLDivElement | null>(null);

  const activeReel = reels[activeIdx] ?? null;
  const videoUrl = activeReel?.media.find((m) => m.mediaType === "VIDEO")?.url || null;

  useEffect(() => {
    setProgress(0);
    setCurrentTime(0);
    setDuration(0);
    setPlaying(true);
    setBuffering(false);
    setMediaError(false);
    setExpandedCaption(false);
    setMenuOpen(false);
    setRequestedFollow(false);
  }, [activeIdx, activeReel?.id]);

  useEffect(() => {
    const onVis = () => {
      if (document.hidden && videoRef.current && !videoRef.current.paused) {
        videoRef.current.pause();
        setPlaying(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (commentsOpen || shareOpen || reportOpen) return;
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.tagName === "SELECT")) return;
      if (e.key === "ArrowUp" && activeIdx > 0) {
        e.preventDefault();
        onChangeIdx(activeIdx - 1);
      } else if (e.key === "ArrowDown" && activeIdx < reels.length - 1) {
        e.preventDefault();
        onChangeIdx(activeIdx + 1);
      }
    };
    document.addEventListener("visibilitychange", onVis);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("visibilitychange", onVis);
      window.removeEventListener("keydown", onKey);
    };
  }, [activeIdx, reels.length, onChangeIdx, commentsOpen, shareOpen, reportOpen]);

  if (!activeReel) return null;

  const togglePlay = () => {
    const v = videoRef.current;
    if (!v || mediaError) return;
    if (v.paused) {
      void v.play().catch(() => {});
      setPlaying(true);
    } else {
      v.pause();
      setPlaying(false);
    }
  };

  const handleSeek = (e: React.MouseEvent<HTMLDivElement>) => {
    const v = videoRef.current;
    if (!v || !v.duration) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const ratio = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
    v.currentTime = ratio * v.duration;
    setProgress(ratio * 100);
  };

  const toggleLike = async () => {
    setLikeAnim(true);
    window.setTimeout(() => setLikeAnim(false), 260);
    try {
      const res = await api<{ liked: boolean; likeCount: number }>(
        `/api/creator-hub/posts/${activeReel.id}/like`,
        { method: "POST" },
      );
      onUpdateReel(activeReel.id, (r) => ({
        ...r,
        likeCount: res.likeCount,
        viewerState: { ...r.viewerState, isLiked: res.liked },
      }));
    } catch (err) {
      push(err instanceof Error ? err.message : "Failed to like reel.", "err");
    }
  };

  const toggleSave = async () => {
    try {
      const res = await api<{ saved: boolean; saveCount: number }>(
        `/api/creator-hub/posts/${activeReel.id}/save`,
        { method: "POST", body: JSON.stringify({}) },
      );
      onUpdateReel(activeReel.id, (r) => ({
        ...r,
        saveCount: res.saveCount,
        viewerState: { ...r.viewerState, isSaved: res.saved },
      }));
      push(res.saved ? "Saved reel to bookmarks." : "Removed from saved.");
    } catch (err) {
      push(err instanceof Error ? err.message : "Failed to save reel.", "err");
    }
  };

  const toggleFollowAuthor = async () => {
    if (activeReel.viewerState.isOwner) return;
    try {
      if (activeReel.viewerState.isFollowingAuthor) {
        await api(`/api/creator-hub/follow/${activeReel.author.id}`, { method: "DELETE" });
        setRequestedFollow(false);
        onUpdateReel(activeReel.id, (r) => ({
          ...r,
          viewerState: { ...r.viewerState, isFollowingAuthor: false },
        }));
        push(`Unfollowed @${activeReel.author.username}.`);
      } else if (requestedFollow) {
        await api(`/api/creator-hub/follow/${activeReel.author.id}/cancel`, { method: "POST" });
        setRequestedFollow(false);
        push("Follow request cancelled.");
      } else {
        const res = await api<{ status?: string }>(`/api/creator-hub/follow/${activeReel.author.id}`, { method: "POST" });
        const accepted = res?.status === "ACCEPTED" || res?.status === "FOLLOWING";
        setRequestedFollow(!accepted);
        onUpdateReel(activeReel.id, (r) => ({
          ...r,
          viewerState: {
            ...r.viewerState,
            isFollowingAuthor: accepted,
          },
        }));
        push(accepted ? `Following @${activeReel.author.username}.` : `Follow request sent to @${activeReel.author.username}.`);
      }
    } catch (err) {
      push(err instanceof Error ? err.message : "Could not update follow status.", "err");
    }
  };

  const handleDeleteReel = async () => {
    if (deleting) return;
    if (!window.confirm("Delete this reel permanently?")) return;
    setDeleting(true);
    try {
      await api(`/api/creator-hub/posts/${activeReel.id}`, { method: "DELETE" });
      push("Reel deleted.");
      setMenuOpen(false);
      onRemovedReel(activeReel.id);
    } catch (err) {
      push(err instanceof Error ? err.message : "Could not delete reel.", "err");
    } finally {
      setDeleting(false);
    }
  };

  const handleCopyLink = async () => {
    try {
      const url = `${window.location.origin}/dashboard/creator-hub/reels`;
      await navigator.clipboard.writeText(url);
      push("Link copied to clipboard.");
    } catch {
      push("Could not copy link.", "err");
    } finally {
      setMenuOpen(false);
    }
  };

  const caption = activeReel.caption || "";
  const isLongCaption = caption.length > 95;
  const followLabel = activeReel.viewerState.isFollowingAuthor
    ? "Following"
    : requestedFollow
      ? "Requested"
      : "Follow";

  return (
    <>
      <div
        ref={playerContainerRef}
        className="flex w-full items-center justify-center py-1 sm:py-2"
      >
        <div className="flex items-center justify-center gap-4 lg:gap-5 w-full max-w-[680px]">
          {/* Centered Vertical Reel Player */}
          <div
            onTouchStart={(e) => {
              touchStartY.current = e.touches[0]?.clientY ?? null;
            }}
            onTouchEnd={(e) => {
              if (touchStartY.current === null) return;
              const diff = touchStartY.current - (e.changedTouches[0]?.clientY ?? touchStartY.current);
              if (diff > 45 && activeIdx < reels.length - 1) onChangeIdx(activeIdx + 1);
              if (diff < -45 && activeIdx > 0) onChangeIdx(activeIdx - 1);
              touchStartY.current = null;
            }}
            className="relative flex w-full max-w-[400px] aspect-[9/16] max-h-[calc(100dvh-22.5rem)] sm:max-h-[min(calc(100vh-13rem),720px)] min-h-[320px] sm:min-h-[480px] flex-col justify-between overflow-hidden rounded-2xl border border-[#E2E8F0] bg-[#0B1120] text-white shadow-lg"
          >
            {videoUrl && !mediaError ? (
              <video
                key={activeReel.id}
                ref={videoRef}
                src={videoUrl}
                muted={muted}
                autoPlay
                loop
                playsInline
                preload="metadata"
                onClick={togglePlay}
                onWaiting={() => setBuffering(true)}
                onCanPlay={() => setBuffering(false)}
                onError={() => {
                  setBuffering(false);
                  setMediaError(true);
                }}
                onTimeUpdate={(e) => {
                  const v = e.currentTarget;
                  setCurrentTime(v.currentTime || 0);
                  setDuration(v.duration || 0);
                  if (v.duration) setProgress((v.currentTime / v.duration) * 100);
                }}
                className="absolute inset-0 h-full w-full object-contain cursor-pointer"
              />
            ) : (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-6 text-center">
                <AlertCircle className="h-8 w-8 text-[#F43F5E]" />
                <p className="text-xs text-white/80">
                  {mediaError ? "Could not load this video." : "Video unavailable."}
                </p>
                {mediaError && (
                  <button
                    type="button"
                    onClick={() => {
                      setMediaError(false);
                      setBuffering(true);
                    }}
                    className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#F43F5E] px-4 text-xs font-semibold text-white hover:bg-[#E11D48]"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    Retry
                  </button>
                )}
              </div>
            )}

            {/* Buffering or Paused Center Indicator */}
            {buffering ? (
              <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center bg-black/20">
                <Loader2 className="h-9 w-9 animate-spin text-white" />
              </div>
            ) : !playing && !mediaError ? (
              <button
                type="button"
                onClick={togglePlay}
                aria-label="Resume reel"
                className="absolute inset-0 z-10 flex items-center justify-center bg-black/20"
              >
                <span className="grid h-14 w-14 place-items-center rounded-full bg-black/55 text-white backdrop-blur-xs">
                  <Play className="h-7 w-7 fill-white ml-0.5" />
                </span>
              </button>
            ) : null}

            {/* Top Playback Bar */}
            <div className="relative z-20 flex items-center justify-between gap-2 bg-gradient-to-b from-black/65 to-transparent p-3.5">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={togglePlay}
                  aria-label={playing ? "Pause reel" : "Play reel"}
                  className="grid h-9 w-9 place-items-center rounded-full bg-black/45 text-white hover:bg-black/70 transition"
                >
                  {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4 ml-0.5" />}
                </button>
                <button
                  type="button"
                  onClick={() => setMuted((m) => !m)}
                  aria-label={muted ? "Unmute" : "Mute"}
                  className="grid h-9 w-9 place-items-center rounded-full bg-black/45 text-white hover:bg-black/70 transition"
                >
                  {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
                </button>
                {duration > 0 && (
                  <span className="rounded-full bg-black/45 px-2.5 py-1 text-[11px] font-medium text-white/90">
                    {fmtTime(currentTime)} / {fmtTime(duration)}
                  </span>
                )}
              </div>

              {reels.length > 1 && (
                <span className="rounded-full bg-black/45 px-2.5 py-1 text-[11px] font-semibold text-white/90">
                  {activeIdx + 1} / {reels.length}
                </span>
              )}
            </div>

            {/* Bottom Creator Overlay + Mobile Inline Action Rail */}
            <div className="relative z-20 bg-gradient-to-t from-black/85 via-black/45 to-transparent pt-10">
              <div className="flex items-end justify-between gap-3 px-4 pb-3.5">
                <div className="min-w-0 flex-1 space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      href={`/dashboard/creator-hub/profile/${activeReel.author.username}`}
                      className="flex items-center gap-2 min-w-0"
                    >
                      <CreatorAvatar
                        src={activeReel.author.avatarUrl}
                        name={activeReel.author.displayName}
                        size="sm"
                        className="border-white/60"
                      />
                      <div className="min-w-0">
                        <p className="truncate text-xs font-bold text-white leading-tight">
                          {activeReel.author.displayName}
                        </p>
                        <p className="truncate text-[11px] text-white/75">
                          @{activeReel.author.username} · {formatRelativeTime(activeReel.createdAt)}
                        </p>
                      </div>
                    </Link>

                    {!activeReel.viewerState.isOwner && (
                      <button
                        type="button"
                        onClick={() => void toggleFollowAuthor()}
                        className={`inline-flex h-7 items-center gap-1 rounded-full px-3 text-[11px] font-semibold transition ${
                          activeReel.viewerState.isFollowingAuthor || requestedFollow
                            ? "border border-white/40 bg-white/15 text-white hover:bg-white/25"
                            : "bg-[#F43F5E] text-white hover:bg-[#E11D48]"
                        }`}
                      >
                        <UserPlus className="h-3 w-3" />
                        {followLabel}
                      </button>
                    )}
                  </div>

                  {caption ? (
                    <div className="text-xs text-white/95 leading-relaxed">
                      <p className={expandedCaption ? "" : "line-clamp-2"}>{caption}</p>
                      {isLongCaption && (
                        <button
                          type="button"
                          onClick={() => setExpandedCaption((v) => !v)}
                          className="mt-0.5 text-[11px] font-semibold text-[#FECDD3] hover:underline"
                        >
                          {expandedCaption ? "Show less" : "Read more"}
                        </button>
                      )}
                    </div>
                  ) : null}

                  {activeReel.hashtags.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {activeReel.hashtags.slice(0, 4).map((tag) => (
                        <Link
                          key={tag}
                          href={`/dashboard/creator-hub/explore?q=${encodeURIComponent(`#${tag}`)}`}
                          className="text-[11px] font-semibold text-[#FECDD3] hover:underline"
                        >
                          #{tag}
                        </Link>
                      ))}
                    </div>
                  )}

                  <div className="flex items-center gap-1.5 text-[11px] text-white/75">
                    <Music2 className="h-3 w-3 shrink-0" />
                    <span className="truncate">Original Audio · {activeReel.category}</span>
                  </div>
                </div>

                {/* Mobile Overlay Interaction Rail (< sm only) */}
                <div className="flex sm:hidden flex-col items-center gap-2.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => void toggleLike()}
                    aria-label="Like reel"
                    className="flex min-w-[44px] min-h-[44px] flex-col items-center justify-center gap-0.5"
                  >
                    <span className="grid h-10 w-10 place-items-center rounded-full bg-black/45 backdrop-blur-xs">
                      <Heart
                        className={`h-5 w-5 transition-transform duration-200 ${likeAnim ? "scale-125" : ""} ${
                          activeReel.viewerState.isLiked ? "fill-[#F43F5E] text-[#F43F5E]" : "text-white"
                        }`}
                      />
                    </span>
                    <span className="text-[10px] font-semibold">{activeReel.likeCount}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setCommentsOpen(true)}
                    aria-label="Comments"
                    className="flex min-w-[44px] min-h-[44px] flex-col items-center justify-center gap-0.5"
                  >
                    <span className="grid h-10 w-10 place-items-center rounded-full bg-black/45 backdrop-blur-xs">
                      <MessageCircle className="h-5 w-5 text-white" />
                    </span>
                    <span className="text-[10px] font-semibold">{activeReel.commentCount}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setShareOpen(true)}
                    aria-label="Share reel"
                    className="flex min-w-[44px] min-h-[44px] flex-col items-center justify-center gap-0.5"
                  >
                    <span className="grid h-10 w-10 place-items-center rounded-full bg-black/45 backdrop-blur-xs">
                      <Share2 className="h-5 w-5 text-white" />
                    </span>
                    <span className="text-[10px] font-semibold">{activeReel.shareCount}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void toggleSave()}
                    aria-label="Save reel"
                    className="flex min-w-[44px] min-h-[44px] flex-col items-center justify-center gap-0.5"
                  >
                    <span className="grid h-10 w-10 place-items-center rounded-full bg-black/45 backdrop-blur-xs">
                      <Bookmark
                        className={`h-5 w-5 ${
                          activeReel.viewerState.isSaved ? "fill-[#F43F5E] text-[#F43F5E]" : "text-white"
                        }`}
                      />
                    </span>
                    <span className="text-[10px] font-semibold">{activeReel.saveCount}</span>
                  </button>
                </div>
              </div>

              {/* Rose Progress Bar with Click-to-Seek */}
              <div
                onClick={handleSeek}
                role="slider"
                aria-label="Reel progress"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={Math.round(progress)}
                className="h-1.5 w-full cursor-pointer bg-white/25"
              >
                <div
                  className="h-full bg-[#F43F5E] transition-[width] duration-150"
                  style={{ width: `${progress}%` }}
                />
              </div>
            </div>
          </div>

          {/* Desktop Vertical Interaction Controls + Next/Prev Navigation */}
          <div className="hidden sm:flex flex-col items-center gap-3 shrink-0">
            {reels.length > 1 && (
              <div className="mb-2 flex flex-col items-center gap-2">
                <button
                  type="button"
                  disabled={activeIdx <= 0}
                  onClick={() => onChangeIdx(activeIdx - 1)}
                  title="Previous Reel (Up)"
                  aria-label="Previous reel"
                  className="grid h-10 w-10 place-items-center rounded-full border border-[#E2E8F0] bg-white text-[#0F172A] shadow-2xs hover:border-[#FECDD3] hover:text-[#E11D48] disabled:opacity-35 transition"
                >
                  <ChevronUp className="h-5 w-5" />
                </button>
                <button
                  type="button"
                  disabled={activeIdx >= reels.length - 1}
                  onClick={() => onChangeIdx(activeIdx + 1)}
                  title="Next Reel (Down)"
                  aria-label="Next reel"
                  className="grid h-10 w-10 place-items-center rounded-full border border-[#E2E8F0] bg-white text-[#0F172A] shadow-2xs hover:border-[#FECDD3] hover:text-[#E11D48] disabled:opacity-35 transition"
                >
                  <ChevronDown className="h-5 w-5" />
                </button>
              </div>
            )}

            <ControlPill
              onClick={() => void toggleLike()}
              title="Like"
              active={activeReel.viewerState.isLiked}
              count={activeReel.likeCount}
              icon={
                <Heart
                  className={`h-5 w-5 transition-transform duration-200 ${likeAnim ? "scale-125" : ""} ${
                    activeReel.viewerState.isLiked ? "fill-[#F43F5E] text-[#F43F5E]" : ""
                  }`}
                />
              }
            />

            <ControlPill
              onClick={() => setCommentsOpen(true)}
              title="Comments"
              count={activeReel.commentCount}
              icon={<MessageCircle className="h-5 w-5" />}
            />

            <ControlPill
              onClick={() => setShareOpen(true)}
              title="Share"
              count={activeReel.shareCount}
              icon={<Share2 className="h-5 w-5" />}
            />

            <ControlPill
              onClick={() => void toggleSave()}
              title="Save"
              active={activeReel.viewerState.isSaved}
              count={activeReel.saveCount}
              icon={
                <Bookmark
                  className={`h-5 w-5 ${
                    activeReel.viewerState.isSaved ? "fill-[#F43F5E] text-[#F43F5E]" : ""
                  }`}
                />
              }
            />

            <ControlPill
              onClick={() => setMuted((m) => !m)}
              title={muted ? "Unmute" : "Mute"}
              icon={muted ? <VolumeX className="h-5 w-5" /> : <Volume2 className="h-5 w-5" />}
            />

            <div className="relative">
              <ControlPill
                onClick={() => setMenuOpen((v) => !v)}
                title="More options"
                icon={<MoreHorizontal className="h-5 w-5" />}
              />
              {menuOpen && (
                <>
                  <div className="fixed inset-0 z-30" onClick={() => setMenuOpen(false)} />
                  <div className="absolute bottom-0 left-14 z-40 w-44 rounded-2xl border border-[#E2E8F0] bg-white p-1.5 shadow-lg">
                    <Link
                      href={`/dashboard/creator-hub/profile/${activeReel.author.username}`}
                      onClick={() => setMenuOpen(false)}
                      className="flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold text-[#334155] hover:bg-[#F8FAFC]"
                    >
                      <User className="h-3.5 w-3.5" /> View Profile
                    </Link>
                    <button
                      type="button"
                      onClick={() => void handleCopyLink()}
                      className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold text-[#334155] hover:bg-[#F8FAFC]"
                    >
                      <Copy className="h-3.5 w-3.5" /> Copy Link
                    </button>
                    {activeReel.viewerState.isOwner ? (
                      <button
                        type="button"
                        disabled={deleting}
                        onClick={() => void handleDeleteReel()}
                        className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold text-[#DC2626] hover:bg-red-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" /> Delete Reel
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setMenuOpen(false);
                          setReportOpen(true);
                        }}
                        className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold text-[#DC2626] hover:bg-red-50"
                      >
                        <Flag className="h-3.5 w-3.5" /> Report Reel
                      </button>
                    )}
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      </div>

      <CommentsDrawer
        open={commentsOpen}
        postId={activeReel.id}
        post={activeReel}
        commentsDisabled={activeReel.commentsDisabled}
        onClose={() => setCommentsOpen(false)}
        onCountDelta={(delta: number) =>
          onUpdateReel(activeReel.id, (r) => ({
            ...r,
            commentCount: Math.max(0, r.commentCount + delta),
          }))
        }
      />

      <ShareModal
        open={shareOpen}
        post={activeReel}
        onClose={() => setShareOpen(false)}
        onShared={(addedCount: number) =>
          onUpdateReel(activeReel.id, (r) => ({ ...r, shareCount: r.shareCount + addedCount }))
        }
      />

      <ReportModal
        open={reportOpen}
        targetType="REEL"
        targetId={activeReel.id}
        title="Report Reel"
        onClose={() => setReportOpen(false)}
      />
    </>
  );
}

function ControlPill({
  icon,
  title,
  count,
  active,
  onClick,
}: {
  icon: React.ReactNode;
  title: string;
  count?: number;
  active?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={title}
      aria-label={title}
      className="flex flex-col items-center gap-1 group"
    >
      <span
        className={`grid h-11 w-11 place-items-center rounded-full border shadow-2xs transition ${
          active
            ? "border-[#FECDD3] bg-[#FFF1F2] text-[#F43F5E]"
            : "border-[#E2E8F0] bg-white text-[#334155] group-hover:border-[#FECDD3] group-hover:bg-[#FFF1F2] group-hover:text-[#E11D48]"
        }`}
      >
        {icon}
      </span>
      {count !== undefined && (
        <span className="text-[11px] font-semibold text-[#334155]">{count}</span>
      )}
    </button>
  );
}

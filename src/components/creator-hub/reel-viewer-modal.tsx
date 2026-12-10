"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  Bookmark,
  ChevronDown,
  ChevronUp,
  Flag,
  Heart,
  MessageCircle,
  Pause,
  Play,
  Share2,
  UserPlus,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { api } from "@/lib/api-client";
import { useToasts } from "@/components/ui/toast";
import { CreatorAvatar } from "./avatar";
import { CommentsDrawer } from "./comments-drawer";
import { ShareModal } from "./share-modal";
import { ReportModal } from "./report-modal";
import type { CreatorPost } from "./types";

export function ReelViewerModal({
  reels,
  activeIdx,
  onChangeIdx,
  onClose,
  onUpdateReel,
}: {
  reels: CreatorPost[];
  activeIdx: number | null;
  onChangeIdx: (idx: number) => void;
  onClose: () => void;
  onUpdateReel: (reelId: string, updater: (prev: CreatorPost) => CreatorPost) => void;
}) {
  const push = useToasts((s) => s.push);
  const [muted, setMuted] = useState(true);
  const [playing, setPlaying] = useState(true);
  const [progress, setProgress] = useState(0);
  const [commentsOpen, setCommentsOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const touchStartY = useRef<number | null>(null);

  const activeReel = activeIdx !== null ? reels[activeIdx] ?? null : null;
  const videoUrl = activeReel?.media.find((m) => m.mediaType === "VIDEO")?.url || null;

  useEffect(() => {
    setProgress(0);
    setPlaying(true);
  }, [activeIdx]);

  useEffect(() => {
    const onVis = () => {
      if (document.hidden && videoRef.current) {
        videoRef.current.pause();
        setPlaying(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (activeIdx === null) return;
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowUp" && activeIdx > 0) onChangeIdx(activeIdx - 1);
      if (e.key === "ArrowDown" && activeIdx < reels.length - 1) onChangeIdx(activeIdx + 1);
    };
    document.addEventListener("visibilitychange", onVis);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("visibilitychange", onVis);
      window.removeEventListener("keydown", onKey);
    };
  }, [activeIdx, reels.length, onChangeIdx, onClose]);

  if (activeIdx === null || !activeReel) return null;

  const togglePlay = () => {
    const v = videoRef.current;
    if (!v) return;
    if (v.paused) {
      void v.play();
      setPlaying(true);
    } else {
      v.pause();
      setPlaying(false);
    }
  };

  const toggleLike = async () => {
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
      push(res.saved ? "Reel saved." : "Removed from saved.");
    } catch (err) {
      push(err instanceof Error ? err.message : "Failed to save reel.", "err");
    }
  };

  const followAuthor = async () => {
    try {
      await api(`/api/creator-hub/follow/${activeReel.author.id}`, { method: "POST" });
      onUpdateReel(activeReel.id, (r) => ({
        ...r,
        viewerState: { ...r.viewerState, isFollowingAuthor: true },
      }));
      push(`Follow request sent to @${activeReel.author.username}.`);
    } catch (err) {
      push(err instanceof Error ? err.message : "Could not follow.", "err");
    }
  };

  return (
    <>
      <div
        className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B1120]/95 sm:p-4 backdrop-blur-sm"
        role="dialog"
        aria-modal="true"
        aria-label="Reel Viewer"
      >
        <div
          onTouchStart={(e) => {
            touchStartY.current = e.touches[0]?.clientY ?? null;
          }}
          onTouchEnd={(e) => {
            if (touchStartY.current === null) return;
            const diff = touchStartY.current - (e.changedTouches[0]?.clientY ?? touchStartY.current);
            if (diff > 50 && activeIdx < reels.length - 1) onChangeIdx(activeIdx + 1);
            if (diff < -50 && activeIdx > 0) onChangeIdx(activeIdx - 1);
            touchStartY.current = null;
          }}
          className="relative flex h-dvh w-screen sm:h-[88vh] sm:w-full sm:max-w-[420px] flex-col justify-between overflow-hidden sm:rounded-2xl bg-black text-white shadow-2xl"
        >
          {videoUrl ? (
            <video
              key={activeReel.id}
              ref={videoRef}
              src={videoUrl}
              muted={muted}
              autoPlay
              loop
              playsInline
              onClick={togglePlay}
              onTimeUpdate={(e) => {
                const v = e.currentTarget;
                if (v.duration) setProgress((v.currentTime / v.duration) * 100);
              }}
              className="absolute inset-0 h-full w-full object-contain cursor-pointer"
            />
          ) : (
            <div className="absolute inset-0 flex items-center justify-center text-xs text-white/70">
              Video unavailable
            </div>
          )}

          {/* Top Controls */}
          <div className="relative z-10 flex items-center justify-between p-3.5 bg-gradient-to-b from-black/70 to-transparent">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={togglePlay}
                aria-label={playing ? "Pause reel" : "Play reel"}
                className="rounded-full bg-black/50 p-2 hover:bg-black/75 transition"
              >
                {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
              </button>
              <button
                type="button"
                onClick={() => setMuted((m) => !m)}
                aria-label={muted ? "Unmute" : "Mute"}
                className="rounded-full bg-black/50 p-2 hover:bg-black/75 transition"
              >
                {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
              </button>
            </div>
            <button
              type="button"
              onClick={() => {
                videoRef.current?.pause();
                onClose();
              }}
              aria-label="Close reel viewer"
              className="rounded-full bg-black/50 p-2 hover:bg-black/75 transition"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Bottom Info + Right Action Rail */}
          <div className="relative z-10 flex items-end justify-between p-4 pb-[max(1rem,env(safe-area-inset-bottom))] bg-gradient-to-t from-black/85 via-black/35 to-transparent">
            <div className="min-w-0 flex-1 pr-4 space-y-2">
              <div className="flex items-center gap-2.5">
                <Link
                  href={`/dashboard/creator-hub/profile/${activeReel.author.username}`}
                  className="flex items-center gap-2 min-w-0"
                >
                  <CreatorAvatar
                    src={activeReel.author.avatarUrl}
                    name={activeReel.author.displayName}
                    size="sm"
                    className="border-white/40"
                  />
                  <span className="text-xs font-bold truncate hover:underline">
                    @{activeReel.author.username}
                  </span>
                </Link>
                {!activeReel.viewerState.isOwner && !activeReel.viewerState.isFollowingAuthor && (
                  <button
                    type="button"
                    onClick={() => void followAuthor()}
                    className="inline-flex items-center gap-1 rounded-lg border border-white/40 bg-white/10 px-2.5 py-0.5 text-[11px] font-semibold hover:bg-white/20"
                  >
                    <UserPlus className="h-3 w-3" /> Follow
                  </button>
                )}
              </div>
              {activeReel.caption && (
                <p className="text-xs text-white/90 line-clamp-3 leading-relaxed">
                  {activeReel.caption}
                </p>
              )}
              <span className="inline-block rounded-md bg-white/15 px-2 py-0.5 text-[10px] font-medium text-white/90">
                {activeReel.category}
              </span>
            </div>

            <div className="flex flex-col items-center gap-3.5 shrink-0">
              <button type="button" onClick={() => void toggleLike()} className="flex flex-col items-center gap-0.5 text-[11px]">
                <span className="rounded-full bg-black/50 p-2.5 hover:bg-black/75 transition">
                  <Heart className={`h-5 w-5 ${activeReel.viewerState.isLiked ? "fill-[#F43F5E] text-[#F43F5E]" : ""}`} />
                </span>
                <span>{activeReel.likeCount}</span>
              </button>

              <button type="button" onClick={() => setCommentsOpen(true)} className="flex flex-col items-center gap-0.5 text-[11px]">
                <span className="rounded-full bg-black/50 p-2.5 hover:bg-black/75 transition">
                  <MessageCircle className="h-5 w-5" />
                </span>
                <span>{activeReel.commentCount}</span>
              </button>

              <button type="button" onClick={() => setShareOpen(true)} className="flex flex-col items-center gap-0.5 text-[11px]">
                <span className="rounded-full bg-black/50 p-2.5 hover:bg-black/75 transition">
                  <Share2 className="h-5 w-5" />
                </span>
                <span>{activeReel.shareCount}</span>
              </button>

              <button type="button" onClick={() => void toggleSave()} className="flex flex-col items-center gap-0.5 text-[11px]">
                <span className="rounded-full bg-black/50 p-2.5 hover:bg-black/75 transition">
                  <Bookmark className={`h-5 w-5 ${activeReel.viewerState.isSaved ? "fill-[#F43F5E] text-[#F43F5E]" : ""}`} />
                </span>
              </button>

              <button type="button" onClick={() => setReportOpen(true)} aria-label="Report reel" className="flex flex-col items-center">
                <span className="rounded-full bg-black/50 p-2 hover:bg-black/75 transition">
                  <Flag className="h-4 w-4" />
                </span>
              </button>

              <div className="flex flex-col gap-1.5 pt-1">
                <button
                  type="button"
                  aria-label="Previous reel"
                  disabled={activeIdx === 0}
                  onClick={() => onChangeIdx(Math.max(0, activeIdx - 1))}
                  className="rounded-full bg-black/55 p-1.5 disabled:opacity-30 hover:bg-black/80"
                >
                  <ChevronUp className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  aria-label="Next reel"
                  disabled={activeIdx >= reels.length - 1}
                  onClick={() => onChangeIdx(Math.min(reels.length - 1, activeIdx + 1))}
                  className="rounded-full bg-black/55 p-1.5 disabled:opacity-30 hover:bg-black/80"
                >
                  <ChevronDown className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>

          {/* Playback Progress Bar */}
          <div className="relative z-10 h-1 w-full bg-white/20">
            <div className="h-full bg-[#F43F5E] transition-all" style={{ width: `${progress}%` }} />
          </div>
        </div>
      </div>

      <CommentsDrawer
        open={commentsOpen}
        onClose={() => setCommentsOpen(false)}
        postId={activeReel.id}
        post={activeReel}
        onCountDelta={(delta) =>
          onUpdateReel(activeReel.id, (r) => ({
            ...r,
            commentCount: Math.max(0, r.commentCount + delta),
          }))
        }
      />
      <ShareModal
        open={shareOpen}
        onClose={() => setShareOpen(false)}
        post={activeReel}
        onShared={(added) =>
          onUpdateReel(activeReel.id, (r) => ({ ...r, shareCount: r.shareCount + added }))
        }
      />
      <ReportModal
        open={reportOpen}
        onClose={() => setReportOpen(false)}
        targetType="REEL"
        targetId={activeReel.id}
        title="Report Reel"
      />
    </>
  );
}

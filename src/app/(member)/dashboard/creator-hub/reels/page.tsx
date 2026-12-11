"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  Clapperboard,
  Compass,
  Eye,
  Grid3X3,
  Heart,
  Play,
  Plus,
  RefreshCw,
  Sparkle,
  UserCheck,
  Video,
} from "lucide-react";
import { api } from "@/lib/api-client";
import { useToasts } from "@/components/ui/toast";
import { PostComposer } from "@/components/creator-hub/post-composer";
import { ImmersiveReelsPlayer } from "@/components/creator-hub/immersive-reels-player";
import { ReelViewerModal } from "@/components/creator-hub/reel-viewer-modal";
import type { CreatorPost } from "@/components/creator-hub/types";

type ReelTab = "for_you" | "following" | "my_reels";
type ViewMode = "immersive" | "grid";

export default function CreatorHubReelsPage() {
  const push = useToasts((s) => s.push);
  const [tab, setTab] = useState<ReelTab>("for_you");
  const [viewMode, setViewMode] = useState<ViewMode>("immersive");
  const [reels, setReels] = useState<CreatorPost[]>([]);
  const [activeIdx, setActiveIdx] = useState(0);
  const [gridModalIdx, setGridModalIdx] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [composerOpenMode, setComposerOpenMode] = useState<"REEL" | null>(null);

  const loadReels = useCallback(
    async (selectedTab = tab) => {
      setLoading(true);
      setErrorMsg(null);
      try {
        if (selectedTab === "my_reels") {
          const res = await api<CreatorPost[] | { items?: CreatorPost[] }>("/api/creator-hub/my-content?status=PUBLISHED");
          const list = Array.isArray(res) ? res : res?.items || [];
          const onlyReels = list.filter((p) => p.kind === "REEL");
          setReels(onlyReels);
          setActiveIdx(0);
        } else {
          const res = await api<{ items: CreatorPost[] }>(
            `/api/creator-hub/reels?filter=${selectedTab}&limit=24`,
          );
          setReels(res.items || []);
          setActiveIdx(0);
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Failed to load reels.";
        setErrorMsg(msg);
        push(msg, "err");
      } finally {
        setLoading(false);
      }
    },
    [tab, push],
  );

  useEffect(() => {
    void loadReels(tab);
  }, [tab, loadReels]);

  const handleUpdateReel = (id: string, updater: (prev: CreatorPost) => CreatorPost) => {
    setReels((prev) => prev.map((r) => (r.id === id ? updater(r) : r)));
  };

  const handleRemovedReel = (id: string) => {
    setReels((prev) => {
      const next = prev.filter((r) => r.id !== id);
      setActiveIdx((idx) => Math.max(0, Math.min(idx, next.length - 1)));
      return next;
    });
  };

  return (
    <div className="w-full space-y-3 sm:space-y-4">
      {/* Compact Premium Reels Header */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 sm:gap-3 rounded-2xl border border-[#E2E8F0] bg-white px-4 py-2.5 sm:px-5 sm:py-3.5 shadow-2xs">
        <div className="flex items-center gap-3 min-w-0">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-[#FECDD3] bg-[#FFF1F2] text-[#F43F5E]">
            <Clapperboard className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <h1 className="text-2xl sm:text-[28px] font-bold tracking-tight text-[#0F172A] leading-tight">
              Reels
            </h1>
            <p className="hidden sm:block text-xs sm:text-sm text-[#64748B]">Discover. Create. Inspire.</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Immersive / Grid View Toggle */}
          <div className="inline-flex rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-1">
            <button
              type="button"
              onClick={() => setViewMode("immersive")}
              className={`inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition ${
                viewMode === "immersive"
                  ? "bg-white text-[#E11D48] shadow-2xs"
                  : "text-[#64748B] hover:text-[#0F172A]"
              }`}
            >
              <Play className="h-3.5 w-3.5" />
              <span>Player</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode("grid")}
              className={`inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition ${
                viewMode === "grid"
                  ? "bg-white text-[#E11D48] shadow-2xs"
                  : "text-[#64748B] hover:text-[#0F172A]"
              }`}
            >
              <Grid3X3 className="h-3.5 w-3.5" />
              <span>Grid</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => setComposerOpenMode("REEL")}
            className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#F43F5E] px-4 text-xs sm:text-sm font-semibold text-white shadow-2xs hover:bg-[#E11D48] active:scale-[0.98] transition"
          >
            <Plus className="h-4 w-4" />
            <span>Create Reel</span>
          </button>
        </div>
      </div>

      {/* Reels Navigation Tabs: For You | Following | My Reels */}
      <div className="flex overflow-x-auto rounded-2xl border border-[#E2E8F0] bg-white p-1.5 shadow-2xs [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {(
          [
            { id: "for_you", label: "For You", Icon: Sparkle },
            { id: "following", label: "Following", Icon: UserCheck },
            { id: "my_reels", label: "My Reels", Icon: Video },
          ] as const
        ).map(({ id, label, Icon }) => {
          const active = tab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`relative flex flex-1 min-w-0 h-10 items-center justify-center gap-1.5 sm:gap-2 rounded-xl px-2 sm:px-4 text-xs sm:text-sm transition-all duration-200 ${
                active
                  ? "bg-[#FFF1F2] font-semibold text-[#E11D48]"
                  : "font-medium text-[#64748B] hover:bg-[#F8FAFC] hover:text-[#0F172A]"
              }`}
            >
              <Icon className={`h-4 w-4 shrink-0 ${active ? "text-[#F43F5E]" : "text-[#94A3B8]"}`} />
              <span className="whitespace-nowrap">{label}</span>
              {active && (
                <span className="absolute bottom-0.5 left-4 right-4 h-0.5 rounded-full bg-[#F43F5E]" />
              )}
            </button>
          );
        })}
      </div>

      {/* Hidden Inline Composer (Modal-only Create Reel workflow) */}
      <PostComposer
        hideInlineBar
        defaultMode="REEL"
        externalOpenMode={composerOpenMode}
        onExternalOpenHandled={() => setComposerOpenMode(null)}
        onCreated={(created) => {
          if (created.kind === "REEL") {
            setReels((prev) => [created, ...prev]);
            setActiveIdx(0);
          }
        }}
      />

      {/* Main Content Area */}
      {errorMsg && !loading ? (
        <div className="flex min-h-[240px] flex-col items-center justify-center rounded-2xl border border-red-200 bg-white p-6 text-center space-y-3">
          <AlertCircle className="h-8 w-8 text-[#DC2626]" />
          <div className="space-y-1">
            <p className="text-sm font-bold text-[#0F172A]">Could not load Reels</p>
            <p className="text-xs text-[#64748B]">{errorMsg}</p>
          </div>
          <button
            type="button"
            onClick={() => void loadReels(tab)}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#F43F5E] px-4 text-xs font-semibold text-white hover:bg-[#E11D48]"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Retry
          </button>
        </div>
      ) : loading ? (
        viewMode === "immersive" ? (
          <div className="flex justify-center py-2">
            <div className="aspect-[9/16] w-full max-w-[400px] max-h-[660px] animate-pulse rounded-2xl border border-[#E2E8F0] bg-white" />
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6 gap-3.5">
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <div key={n} className="aspect-[9/16] animate-pulse rounded-2xl bg-white border border-[#E2E8F0]" />
            ))}
          </div>
        )
      ) : reels.length === 0 ? (
        <div className="flex min-h-[260px] flex-col items-center justify-center rounded-2xl border border-[#E2E8F0] bg-white px-6 py-10 text-center shadow-2xs space-y-4">
          <div className="grid h-12 w-12 place-items-center rounded-2xl border border-[#FECDD3] bg-[#FFF1F2] text-[#F43F5E]">
            <Clapperboard className="h-6 w-6" />
          </div>
          <div className="space-y-1">
            <h2 className="text-base font-bold text-[#0F172A]">Your next inspiration starts here.</h2>
            <p className="text-xs sm:text-sm text-[#64748B] max-w-md mx-auto">
              Discover new creators or share your first reel with the community.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={() => setComposerOpenMode("REEL")}
              className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#F43F5E] px-4 text-xs font-semibold text-white hover:bg-[#E11D48] transition"
            >
              <Plus className="h-4 w-4" />
              Create Your First Reel
            </button>
            <Link
              href="/dashboard/creator-hub/explore"
              className="inline-flex h-10 items-center gap-2 rounded-xl border border-[#FECDD3] bg-white px-4 text-xs font-semibold text-[#E11D48] hover:bg-[#FFF1F2] transition"
            >
              <Compass className="h-4 w-4" />
              Explore Creators
            </Link>
          </div>
        </div>
      ) : viewMode === "immersive" ? (
        <ImmersiveReelsPlayer
          reels={reels}
          activeIdx={activeIdx}
          onChangeIdx={setActiveIdx}
          onUpdateReel={handleUpdateReel}
          onRemovedReel={handleRemovedReel}
        />
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6 gap-3.5">
          {reels.map((reel, idx) => {
            const thumb = reel.media[0]?.thumbnailUrl;
            const vid = reel.media.find((m) => m.mediaType === "VIDEO")?.url;
            return (
              <button
                key={reel.id}
                type="button"
                onClick={() => {
                  setActiveIdx(idx);
                  setViewMode("immersive");
                }}
                className="group relative aspect-[9/16] overflow-hidden rounded-2xl border border-[#E2E8F0] bg-[#0F172A] text-left shadow-2xs"
              >
                {thumb ? (
                  <img
                    src={thumb}
                    alt={reel.caption || "Reel"}
                    className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                  />
                ) : vid ? (
                  <video
                    src={vid}
                    muted
                    preload="metadata"
                    className="h-full w-full object-cover"
                  />
                ) : null}
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-black/25 p-3 flex flex-col justify-between">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1 rounded-full bg-black/50 px-2 py-0.5 text-[10px] font-semibold text-white">
                      <Eye className="h-3 w-3" /> {reel.viewCount ?? 0}
                    </span>
                    <span className="grid h-7 w-7 place-items-center rounded-full bg-white/90 text-[#F43F5E] shadow-xs transition group-hover:scale-110">
                      <Play className="h-3.5 w-3.5 fill-current ml-0.5" />
                    </span>
                  </div>
                  <div className="text-white space-y-1">
                    <p className="text-xs font-bold truncate">@{reel.author.username}</p>
                    {reel.caption ? <p className="text-[11px] text-white/85 line-clamp-2">{reel.caption}</p> : null}
                    <div className="flex items-center gap-3 text-[10px] text-white/80">
                      <span className="inline-flex items-center gap-1">
                        <Heart className="h-3 w-3" /> {reel.likeCount}
                      </span>
                    </div>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      )}

      <ReelViewerModal
        reels={reels}
        activeIdx={gridModalIdx}
        onChangeIdx={setGridModalIdx}
        onClose={() => setGridModalIdx(null)}
        onUpdateReel={handleUpdateReel}
      />
    </div>
  );
}

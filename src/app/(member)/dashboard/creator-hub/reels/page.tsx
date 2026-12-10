"use client";

import { useCallback, useEffect, useState } from "react";
import { Clapperboard, Heart, Play } from "lucide-react";
import { api } from "@/lib/api-client";
import { useToasts } from "@/components/ui/toast";
import { PostComposer } from "@/components/creator-hub/post-composer";
import { ReelViewerModal } from "@/components/creator-hub/reel-viewer-modal";
import type { CreatorPost } from "@/components/creator-hub/types";

export default function CreatorHubReelsPage() {
  const push = useToasts((s) => s.push);
  const [reels, setReels] = useState<CreatorPost[]>([]);
  const [activeIdx, setActiveIdx] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);

  const loadReels = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api<{ items: CreatorPost[] }>("/api/creator-hub/reels?limit=24");
      setReels(res.items);
    } catch (err) {
      push(err instanceof Error ? err.message : "Failed to load reels.", "err");
    } finally {
      setLoading(false);
    }
  }, [push]);

  useEffect(() => {
    void loadReels();
  }, [loadReels]);

  return (
    <div className="mx-auto w-full max-w-5xl space-y-5">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold text-[#0F172A]">Reels</h1>
        <p className="text-xs text-[#64748B]">
          Short inspiring vertical videos from women creators across Fight D Fear.
        </p>
      </div>

      <PostComposer
        defaultMode="REEL"
        onCreated={(created) => {
          if (created.kind === "REEL") {
            setReels((prev) => [created, ...prev]);
          }
        }}
      />

      {loading ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="aspect-[9/15] animate-pulse rounded-xl bg-white border border-[#E2E8F0]" />
          ))}
        </div>
      ) : reels.length === 0 ? (
        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-12 text-center space-y-2">
          <Clapperboard className="mx-auto h-9 w-9 text-[#F43F5E]" />
          <h2 className="text-sm font-bold text-[#0F172A]">No Reels Yet</h2>
          <p className="text-xs text-[#64748B]">
            Click &ldquo;Create Reel&rdquo; above to share your first vertical video.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
          {reels.map((reel, idx) => {
            const thumb = reel.media[0]?.thumbnailUrl;
            const vid = reel.media.find((m) => m.mediaType === "VIDEO")?.url;
            return (
              <button
                key={reel.id}
                type="button"
                onClick={() => setActiveIdx(idx)}
                className="group relative aspect-[9/15] overflow-hidden rounded-xl border border-[#E2E8F0] bg-[#0F172A] text-left"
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
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-black/20 p-3 flex flex-col justify-between">
                  <span className="self-end rounded-full bg-black/50 p-1.5 text-white">
                    <Play className="h-3.5 w-3.5 fill-white" />
                  </span>
                  <div className="text-white space-y-1">
                    <p className="text-xs font-bold truncate">@{reel.author.username}</p>
                    <p className="text-[11px] text-white/85 line-clamp-2">{reel.caption}</p>
                    <div className="flex items-center gap-3 text-[10px] text-white/80">
                      <span className="inline-flex items-center gap-1">
                        <Heart className="h-3 w-3" /> {reel.likeCount}
                      </span>
                      {reel.viewCount !== undefined && <span>{reel.viewCount} views</span>}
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
        activeIdx={activeIdx}
        onChangeIdx={setActiveIdx}
        onClose={() => setActiveIdx(null)}
        onUpdateReel={(id, updater) =>
          setReels((prev) => prev.map((r) => (r.id === id ? updater(r) : r)))
        }
      />
    </div>
  );
}

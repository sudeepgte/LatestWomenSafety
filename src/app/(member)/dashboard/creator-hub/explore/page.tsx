"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Clapperboard, Flame, Grid3X3, Search, UserCheck, Users } from "lucide-react";
import { api } from "@/lib/api-client";
import { useToasts } from "@/components/ui/toast";
import { CREATOR_HUB_CATEGORIES } from "@/validations/creator-hub";
import { CreatorAvatar } from "@/components/creator-hub/avatar";
import { PostCard } from "@/components/creator-hub/post-card";
import { ReelViewerModal } from "@/components/creator-hub/reel-viewer-modal";
import type { CreatorPost } from "@/components/creator-hub/types";

type ExploreResponse = {
  posts: CreatorPost[];
  reels: CreatorPost[];
  members: Array<{
    userId: string;
    username: string;
    displayName: string;
    bio: string | null;
    followersCount: number;
    avatarUrl: string | null;
    isFollowing: boolean;
  }>;
  groups: Array<{
    id: string;
    name: string;
    description: string;
    category: string;
    privacy: string;
    memberCount: number;
    isMember: boolean;
  }>;
  trendingHashtags: Array<{ tag: string; count: number }>;
};

export default function CreatorHubExplorePage() {
  const push = useToasts((s) => s.push);
  const searchParams = useSearchParams();
  const [q, setQ] = useState(searchParams.get("q") || "");
  const [category, setCategory] = useState("ALL");
  const [tab, setTab] = useState<"posts" | "reels" | "members" | "groups">("posts");
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<ExploreResponse | null>(null);
  const [activeReelIdx, setActiveReelIdx] = useState<number | null>(null);

  const loadExplore = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (q.trim()) params.set("q", q.trim());
      if (category !== "ALL") params.set("category", category);
      const res = await api<ExploreResponse>(`/api/creator-hub/explore?${params.toString()}`);
      setData(res);
    } catch (err) {
      push(err instanceof Error ? err.message : "Failed to load Explore.", "err");
    } finally {
      setLoading(false);
    }
  }, [q, category, push]);

  useEffect(() => {
    void loadExplore();
  }, [loadExplore]);

  return (
    <div className="mx-auto w-full max-w-5xl space-y-5">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold text-[#0F172A]">Explore</h1>
        <p className="text-xs text-[#64748B]">
          Discover women creators, safety discussions, reels, and communities.
        </p>
      </div>

      {/* Search & Category Bar (explicit widths to override global select { width: 100% }) */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void loadExplore();
        }}
        className="flex flex-col gap-2.5 rounded-2xl border border-[#E2E8F0] bg-white p-3.5 sm:flex-row sm:items-center"
      >
        <div className="relative flex-1 min-w-0">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#94A3B8]" />
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search members, posts, #hashtags, or groups..."
            className="has-left-icon h-10 min-h-[40px] w-full text-sm"
          />
        </div>
        <select
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          className="h-10 min-h-[40px] !w-full sm:!w-48 shrink-0 text-xs sm:text-sm"
        >
          <option value="ALL">All Categories</option>
          {CREATOR_HUB_CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
        <button
          type="submit"
          className="inline-flex h-10 shrink-0 items-center justify-center rounded-xl bg-[#F43F5E] px-5 text-xs font-semibold text-white hover:bg-[#E11D48] transition"
        >
          Search
        </button>
      </form>

      {/* Trending Hashtags */}
      {data && data.trendingHashtags.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1 text-xs font-bold text-[#0F172A]">
            <Flame className="h-3.5 w-3.5 text-[#F43F5E]" /> Trending:
          </span>
          {data.trendingHashtags.map((t) => (
            <button
              key={t.tag}
              type="button"
              onClick={() => setQ(`#${t.tag}`)}
              className="rounded-lg border border-[#FECDD3] bg-[#FFF1F2] px-2.5 py-1 text-xs font-semibold text-[#E11D48] hover:bg-[#FFE4E6]"
            >
              #{t.tag}
            </button>
          ))}
        </div>
      )}

      {/* Instagram-Style Underline Tabs */}
      <div className="flex overflow-x-auto border-b border-[#E2E8F0]">
        {(
          [
            { id: "posts", label: `Posts (${data?.posts.length ?? 0})`, Icon: Grid3X3 },
            { id: "reels", label: `Reels (${data?.reels.length ?? 0})`, Icon: Clapperboard },
            { id: "members", label: `Members (${data?.members.length ?? 0})`, Icon: UserCheck },
            { id: "groups", label: `Communities (${data?.groups.length ?? 0})`, Icon: Users },
          ] as const
        ).map(({ id, label, Icon }) => {
          const active = tab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`relative inline-flex h-11 shrink-0 items-center gap-1.5 px-4 text-xs font-semibold transition ${
                active ? "text-[#0F172A]" : "text-[#64748B] hover:text-[#0F172A]"
              }`}
            >
              <Icon className={`h-3.5 w-3.5 ${active ? "text-[#F43F5E]" : ""}`} />
              <span>{label}</span>
              {active && (
                <span className="absolute bottom-0 left-3 right-3 h-0.5 rounded-full bg-[#F43F5E]" />
              )}
            </button>
          );
        })}
      </div>

      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2">
          {[1, 2].map((n) => (
            <div key={n} className="h-48 animate-pulse rounded-2xl border border-[#E2E8F0] bg-white" />
          ))}
        </div>
      ) : !data ? null : tab === "posts" ? (
        data.posts.length === 0 ? (
          <div className="rounded-2xl border border-[#E2E8F0] bg-white p-10 text-center space-y-1.5">
            <p className="text-sm font-bold text-[#0F172A]">No matching posts found</p>
            <p className="text-xs text-[#64748B]">
              Try searching a different keyword or browse the Members and Communities tabs.
            </p>
          </div>
        ) : (
          <div className="grid gap-4 lg:grid-cols-2">
            {data.posts.map((p) => (
              <PostCard key={p.id} post={p} />
            ))}
          </div>
        )
      ) : tab === "reels" ? (
        data.reels.length === 0 ? (
          <div className="rounded-2xl border border-[#E2E8F0] bg-white p-10 text-center text-sm text-[#64748B]">
            No matching reels found.
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
            {data.reels.map((r, idx) => {
              const thumb = r.media[0]?.thumbnailUrl;
              const vid = r.media.find((m) => m.mediaType === "VIDEO")?.url;
              return (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => setActiveReelIdx(idx)}
                  className="group relative aspect-[9/15] overflow-hidden rounded-xl border border-[#E2E8F0] bg-[#0F172A] text-left"
                >
                  {thumb ? (
                    <img src={thumb} alt={r.caption || "Reel"} className="h-full w-full object-cover" />
                  ) : vid ? (
                    <video src={vid} muted preload="metadata" className="h-full w-full object-cover" />
                  ) : null}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-black/20 p-2.5 flex flex-col justify-between">
                    <span className="self-end rounded-full bg-black/50 p-1.5 text-white">
                      <Clapperboard className="h-3.5 w-3.5" />
                    </span>
                    <div className="text-white text-[11px]">
                      <p className="font-semibold truncate">@{r.author.username}</p>
                      <p className="text-white/80 line-clamp-1">{r.caption}</p>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        )
      ) : tab === "members" ? (
        data.members.length === 0 ? (
          <div className="rounded-2xl border border-[#E2E8F0] bg-white p-10 text-center text-sm text-[#64748B]">
            No matching members found.
          </div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {data.members.map((m) => (
              <Link
                key={m.userId}
                href={`/dashboard/creator-hub/profile/${m.username}`}
                className="rounded-2xl border border-[#E2E8F0] bg-white p-4 hover:border-[#FECDD3] transition space-y-2"
              >
                <div className="flex items-center gap-3">
                  <CreatorAvatar src={m.avatarUrl} name={m.displayName} size="lg" />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-bold text-[#0F172A] truncate">{m.displayName}</p>
                    <p className="text-xs text-[#64748B] truncate">@{m.username}</p>
                  </div>
                </div>
                {m.bio ? <p className="text-xs text-[#334155] line-clamp-2">{m.bio}</p> : null}
                <p className="text-[11px] font-semibold text-[#64748B]">
                  {m.followersCount} followers {m.isFollowing ? "· Following" : ""}
                </p>
              </Link>
            ))}
          </div>
        )
      ) : data.groups.length === 0 ? (
        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-10 text-center text-sm text-[#64748B]">
          No matching communities found.
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {data.groups.map((g) => (
            <Link
              key={g.id}
              href={`/dashboard/creator-hub/groups/${g.id}`}
              className="rounded-2xl border border-[#E2E8F0] bg-white p-4 hover:border-[#FECDD3] transition space-y-2"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1 rounded-md bg-[#FFF1F2] px-2 py-0.5 text-[11px] font-semibold text-[#E11D48]">
                  <Users className="h-3 w-3" /> {g.category}
                </span>
                <span className="text-[11px] font-medium text-[#64748B]">{g.privacy}</span>
              </div>
              <h3 className="text-sm font-bold text-[#0F172A]">{g.name}</h3>
              <p className="text-xs text-[#334155] line-clamp-2">{g.description}</p>
              <p className="text-xs font-medium text-[#64748B]">{g.memberCount} members</p>
            </Link>
          ))}
        </div>
      )}

      {data && (
        <ReelViewerModal
          reels={data.reels}
          activeIdx={activeReelIdx}
          onChangeIdx={setActiveReelIdx}
          onClose={() => setActiveReelIdx(null)}
          onUpdateReel={(id, updater) =>
            setData((prev) =>
              prev ? { ...prev, reels: prev.reels.map((r) => (r.id === id ? updater(r) : r)) } : prev,
            )
          }
        />
      )}
    </div>
  );
}

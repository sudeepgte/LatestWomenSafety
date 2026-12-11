"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  AlertCircle,
  Clapperboard,
  Compass,
  Eye,
  Flame,
  Grid3X3,
  Heart,
  Play,
  RefreshCw,
  Search,
  Sparkle,
  UserCheck,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import { api } from "@/lib/api-client";
import { useToasts } from "@/components/ui/toast";
import { CREATOR_HUB_CATEGORIES } from "@/validations/creator-hub";
import { CreatorAvatar } from "@/components/creator-hub/avatar";
import { PostCard } from "@/components/creator-hub/post-card";
import { ReelViewerModal } from "@/components/creator-hub/reel-viewer-modal";
import type { CreatorPost } from "@/components/creator-hub/types";

type ExploreMember = {
  userId: string;
  username: string;
  displayName: string;
  bio: string | null;
  isPrivate?: boolean;
  followersCount: number;
  avatarUrl: string | null;
  isFollowing: boolean;
  requested?: boolean;
};

type ExploreGroup = {
  id: string;
  name: string;
  slug?: string;
  description: string;
  category: string;
  privacy: string;
  memberCount: number;
  isMember: boolean;
  requested?: boolean;
};

type ExploreResponse = {
  posts: CreatorPost[];
  reels: CreatorPost[];
  members: ExploreMember[];
  groups: ExploreGroup[];
  trendingHashtags: Array<{ tag: string; count: number }>;
};

export default function CreatorHubExplorePage() {
  const push = useToasts((s) => s.push);
  const searchParams = useSearchParams();
  const [q, setQ] = useState(searchParams.get("q") || "");
  const [category, setCategory] = useState("ALL");
  const [tab, setTab] = useState<"posts" | "reels" | "members" | "groups">("posts");
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [data, setData] = useState<ExploreResponse | null>(null);
  const [activeReelIdx, setActiveReelIdx] = useState<number | null>(null);
  const [busyFollowId, setBusyFollowId] = useState<string | null>(null);
  const [busyGroupId, setBusyGroupId] = useState<string | null>(null);
  const requestSeqRef = useRef(0);

  const loadExplore = useCallback(
    async (queryText = q, selectedCategory = category) => {
      const seq = ++requestSeqRef.current;
      setLoading(true);
      setErrorMsg(null);
      try {
        const params = new URLSearchParams();
        if (queryText.trim()) params.set("q", queryText.trim());
        if (selectedCategory !== "ALL") params.set("category", selectedCategory);
        const res = await api<ExploreResponse>(`/api/creator-hub/explore?${params.toString()}`);
        if (seq !== requestSeqRef.current) return;
        setData(res);
      } catch (err) {
        if (seq !== requestSeqRef.current) return;
        const msg = err instanceof Error ? err.message : "Failed to load Explore.";
        setErrorMsg(msg);
        push(msg, "err");
      } finally {
        if (seq === requestSeqRef.current) setLoading(false);
      }
    },
    [q, category, push],
  );

  useEffect(() => {
    void loadExplore(q, category);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [category]);

  const handleClearFilters = () => {
    setQ("");
    setCategory("ALL");
    void loadExplore("", "ALL");
  };

  const handleToggleFollow = async (m: ExploreMember) => {
    if (busyFollowId) return;
    setBusyFollowId(m.userId);
    try {
      if (m.isFollowing) {
        await api(`/api/creator-hub/follow/${m.userId}`, { method: "DELETE" });
        setData((prev) =>
          prev
            ? {
                ...prev,
                members: prev.members.map((item) =>
                  item.userId === m.userId
                    ? { ...item, isFollowing: false, requested: false, followersCount: Math.max(0, item.followersCount - 1) }
                    : item,
                ),
              }
            : prev,
        );
        push(`Unfollowed ${m.displayName}.`);
      } else if (m.requested) {
        await api(`/api/creator-hub/follow/${m.userId}/cancel`, { method: "POST" });
        setData((prev) =>
          prev
            ? {
                ...prev,
                members: prev.members.map((item) =>
                  item.userId === m.userId ? { ...item, requested: false } : item,
                ),
              }
            : prev,
        );
        push("Follow request cancelled.");
      } else {
        const res = await api<{ status?: string }>(`/api/creator-hub/follow/${m.userId}`, { method: "POST" });
        const accepted = res?.status === "ACCEPTED" || res?.status === "FOLLOWING";
        setData((prev) =>
          prev
            ? {
                ...prev,
                members: prev.members.map((item) =>
                  item.userId === m.userId
                    ? {
                        ...item,
                        isFollowing: accepted,
                        requested: !accepted,
                        followersCount: accepted ? item.followersCount + 1 : item.followersCount,
                      }
                    : item,
                ),
              }
            : prev,
        );
        push(accepted ? `Following ${m.displayName}.` : `Follow request sent to ${m.displayName}.`);
      }
    } catch (err) {
      push(err instanceof Error ? err.message : "Could not update follow status.", "err");
    } finally {
      setBusyFollowId(null);
    }
  };

  const handleJoinGroup = async (g: ExploreGroup) => {
    if (busyGroupId || g.isMember || g.requested) return;
    setBusyGroupId(g.id);
    try {
      const res = await api<{ status?: string }>(`/api/creator-hub/groups/${g.id}/join`, { method: "POST" });
      const joined = res?.status !== "PENDING";
      setData((prev) =>
        prev
          ? {
              ...prev,
              groups: prev.groups.map((item) =>
                item.id === g.id
                  ? {
                      ...item,
                      isMember: joined,
                      requested: !joined,
                      memberCount: joined ? item.memberCount + 1 : item.memberCount,
                    }
                  : item,
              ),
            }
          : prev,
      );
      push(joined ? `Joined ${g.name}.` : `Join request sent to ${g.name}.`);
    } catch (err) {
      push(err instanceof Error ? err.message : "Could not join community.", "err");
    } finally {
      setBusyGroupId(null);
    }
  };

  const hasFilters = q.trim().length > 0 || category !== "ALL";

  const tabs = [
    { id: "posts", label: "Posts", count: data?.posts.length ?? 0, Icon: Grid3X3 },
    { id: "reels", label: "Reels", count: data?.reels.length ?? 0, Icon: Clapperboard },
    { id: "members", label: "Members", count: data?.members.length ?? 0, Icon: UserCheck },
    { id: "groups", label: "Communities", count: data?.groups.length ?? 0, Icon: Users },
  ] as const;

  return (
    <div className="w-full space-y-5">
      {/* Compact Premium Explore Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E2E8F0] bg-white px-5 py-4 shadow-2xs">
        <div className="flex items-center gap-3 min-w-0">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-[#FECDD3] bg-[#FFF1F2] text-[#F43F5E]">
            <Compass className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <h1 className="text-2xl sm:text-[28px] font-bold tracking-tight text-[#0F172A] leading-tight">
              Explore
            </h1>
            <p className="text-sm text-[#64748B]">
              Discover creators, meaningful conversations, reels and communities.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/dashboard/creator-hub"
            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#FECDD3] bg-white px-3.5 text-xs font-semibold text-[#E11D48] hover:bg-[#FFF1F2] transition"
          >
            <Sparkle className="h-3.5 w-3.5" />
            Community Feed
          </Link>
          <Link
            href="/dashboard/creator-hub/groups"
            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-white px-3.5 text-xs font-semibold text-[#334155] hover:border-[#FECDD3] hover:text-[#E11D48] transition"
          >
            <Users className="h-3.5 w-3.5" />
            My Groups
          </Link>
        </div>
      </div>

      {/* Preserved Full-Width Search & Category Section (44-46px controls) */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void loadExplore(q, category);
        }}
        className="flex flex-col gap-2.5 rounded-2xl border border-[#E2E8F0] bg-white p-3.5 shadow-2xs md:flex-row md:items-center"
      >
        <div className="relative flex-1 min-w-0">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#94A3B8]" />
          <input
            type="text"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search members, posts, #hashtags, or groups..."
            aria-label="Search members, posts, hashtags, or groups"
            className="has-left-icon h-11 min-h-[44px] w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] pr-9 text-sm text-[#0F172A] outline-none transition focus:border-[#F43F5E] focus:bg-white"
          />
          {q ? (
            <button
              type="button"
              onClick={() => {
                setQ("");
                void loadExplore("", category);
              }}
              aria-label="Clear search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-full p-1 text-[#94A3B8] hover:bg-slate-100 hover:text-[#0F172A]"
            >
              <X className="h-4 w-4" />
            </button>
          ) : null}
        </div>

        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center shrink-0">
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            aria-label="Filter by category"
            className="h-11 min-h-[44px] !w-full sm:!w-52 shrink-0 rounded-xl border border-[#E2E8F0] bg-white px-3 text-sm text-[#0F172A] outline-none focus:border-[#F43F5E]"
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
            disabled={loading}
            className="inline-flex h-11 min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-xl bg-[#F43F5E] px-6 text-sm font-semibold text-white hover:bg-[#E11D48] disabled:opacity-60 transition"
          >
            <Search className="h-4 w-4" />
            <span>Search</span>
          </button>
        </div>
      </form>

      {/* Trending Hashtags */}
      {data && data.trendingHashtags.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 px-0.5">
          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0F172A]">
            <Flame className="h-3.5 w-3.5 text-[#F43F5E]" /> Trending:
          </span>
          {data.trendingHashtags.map((t) => (
            <button
              key={t.tag}
              type="button"
              onClick={() => {
                const tag = `#${t.tag}`;
                setQ(tag);
                void loadExplore(tag, category);
              }}
              className="rounded-xl border border-[#FECDD3] bg-[#FFF1F2] px-3 py-1 text-xs font-semibold text-[#E11D48] hover:bg-[#FFE4E6] transition"
            >
              #{t.tag}
            </button>
          ))}
        </div>
      )}

      {/* Full-Width Content Navigation Tabs */}
      <div className="flex overflow-x-auto rounded-2xl border border-[#E2E8F0] bg-white p-1.5 shadow-2xs [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {tabs.map(({ id, label, count, Icon }) => {
          const active = tab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`relative flex flex-1 min-w-[130px] h-11 items-center justify-center gap-2 rounded-xl px-4 text-xs sm:text-sm transition-all duration-200 ${
                active
                  ? "bg-[#FFF1F2] font-semibold text-[#E11D48]"
                  : "font-medium text-[#64748B] hover:bg-[#F8FAFC] hover:text-[#0F172A]"
              }`}
            >
              <Icon className={`h-4 w-4 shrink-0 ${active ? "text-[#F43F5E]" : "text-[#94A3B8]"}`} />
              <span className="whitespace-nowrap">{label}</span>
              <span
                className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
                  active ? "bg-white text-[#E11D48]" : "bg-[#F1F5F9] text-[#64748B]"
                }`}
              >
                {count}
              </span>
              {active && (
                <span className="absolute bottom-0.5 left-4 right-4 h-0.5 rounded-full bg-[#F43F5E]" />
              )}
            </button>
          );
        })}
      </div>

      {/* Results / Loading / Error / Empty States */}
      {errorMsg && !loading ? (
        <div className="flex min-h-[200px] flex-col items-center justify-center rounded-2xl border border-red-200 bg-white p-6 text-center space-y-3">
          <AlertCircle className="h-8 w-8 text-[#DC2626]" />
          <div className="space-y-1">
            <p className="text-sm font-bold text-[#0F172A]">Could not load Explore results</p>
            <p className="text-xs text-[#64748B]">{errorMsg}</p>
          </div>
          <button
            type="button"
            onClick={() => void loadExplore(q, category)}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#F43F5E] px-4 text-xs font-semibold text-white hover:bg-[#E11D48]"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Retry
          </button>
        </div>
      ) : loading ? (
        tab === "reels" ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6 gap-3.5">
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <div key={n} className="aspect-[9/16] animate-pulse rounded-2xl border border-[#E2E8F0] bg-white" />
            ))}
          </div>
        ) : tab === "members" || tab === "groups" ? (
          <div className="grid gap-3.5 md:grid-cols-2 xl:grid-cols-3">
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <div key={n} className="h-28 animate-pulse rounded-2xl border border-[#E2E8F0] bg-white" />
            ))}
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {[1, 2, 3].map((n) => (
              <div key={n} className="h-64 animate-pulse rounded-2xl border border-[#E2E8F0] bg-white" />
            ))}
          </div>
        )
      ) : !data ? null : tab === "posts" ? (
        data.posts.length === 0 ? (
          <ExploreEmptyState
            icon={<Grid3X3 className="h-5 w-5" />}
            title="No matching posts"
            description="Explore another topic or try a different search."
            hasFilters={hasFilters}
            onClearFilters={handleClearFilters}
          />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
            {data.posts.map((p) => (
              <PostCard key={p.id} post={p} />
            ))}
          </div>
        )
      ) : tab === "reels" ? (
        data.reels.length === 0 ? (
          <ExploreEmptyState
            icon={<Clapperboard className="h-5 w-5" />}
            title="No matching reels"
            description="Try searching with different keywords."
            hasFilters={hasFilters}
            onClearFilters={handleClearFilters}
          />
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6 gap-3.5">
            {data.reels.map((r, idx) => {
              const thumb = r.media[0]?.thumbnailUrl;
              const vid = r.media.find((m) => m.mediaType === "VIDEO")?.url;
              return (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => setActiveReelIdx(idx)}
                  className="group relative aspect-[9/16] overflow-hidden rounded-2xl border border-[#E2E8F0] bg-[#0F172A] text-left shadow-2xs"
                >
                  {thumb ? (
                    <img
                      src={thumb}
                      alt={r.caption || "Reel"}
                      className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                    />
                  ) : vid ? (
                    <video src={vid} muted preload="metadata" className="h-full w-full object-cover" />
                  ) : null}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-black/25 p-3 flex flex-col justify-between">
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1 rounded-full bg-black/50 px-2 py-0.5 text-[10px] font-semibold text-white">
                        <Eye className="h-3 w-3" /> {r.viewCount ?? 0}
                      </span>
                      <span className="grid h-7 w-7 place-items-center rounded-full bg-white/90 text-[#F43F5E] shadow-xs transition group-hover:scale-110">
                        <Play className="h-3.5 w-3.5 fill-current ml-0.5" />
                      </span>
                    </div>
                    <div className="text-white space-y-0.5">
                      <p className="text-xs font-bold truncate">@{r.author.username}</p>
                      {r.caption ? <p className="text-[11px] text-white/85 line-clamp-2">{r.caption}</p> : null}
                      <p className="inline-flex items-center gap-1 text-[10px] text-white/75 pt-0.5">
                        <Heart className="h-3 w-3" /> {r.likeCount}
                      </p>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        )
      ) : tab === "members" ? (
        data.members.length === 0 ? (
          <ExploreEmptyState
            icon={<UserCheck className="h-5 w-5" />}
            title="No members found"
            description="Try another name or username, or adjust your search filters."
            hasFilters={hasFilters}
            onClearFilters={handleClearFilters}
          />
        ) : (
          <div className="grid gap-3.5 md:grid-cols-2 xl:grid-cols-3">
            {data.members.map((m) => (
              <div
                key={m.userId}
                className="flex flex-col justify-between gap-3 rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-2xs hover:border-[#FECDD3] transition"
              >
                <div className="flex items-start gap-3">
                  <Link href={`/dashboard/creator-hub/profile/${m.username}`} className="shrink-0">
                    <CreatorAvatar src={m.avatarUrl} name={m.displayName} size="lg" />
                  </Link>
                  <div className="min-w-0 flex-1">
                    <Link
                      href={`/dashboard/creator-hub/profile/${m.username}`}
                      className="block truncate text-sm font-bold text-[#0F172A] hover:text-[#E11D48] transition"
                    >
                      {m.displayName}
                    </Link>
                    <p className="truncate text-xs text-[#64748B]">@{m.username}</p>
                    <p className="mt-1 text-[11px] font-semibold text-[#64748B]">
                      {m.followersCount} {m.followersCount === 1 ? "follower" : "followers"}
                    </p>
                  </div>
                </div>

                {m.bio ? <p className="text-xs text-[#334155] line-clamp-2 leading-relaxed">{m.bio}</p> : null}

                <div className="flex items-center gap-2 pt-1">
                  <Link
                    href={`/dashboard/creator-hub/profile/${m.username}`}
                    className="inline-flex h-9 flex-1 items-center justify-center rounded-xl border border-[#FECDD3] bg-white px-3 text-xs font-semibold text-[#E11D48] hover:bg-[#FFF1F2] transition"
                  >
                    View Profile
                  </Link>
                  <button
                    type="button"
                    disabled={busyFollowId === m.userId}
                    onClick={() => void handleToggleFollow(m)}
                    className={`inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-semibold transition disabled:opacity-50 ${
                      m.isFollowing || m.requested
                        ? "border border-[#E2E8F0] bg-[#F8FAFC] text-[#334155] hover:bg-slate-100"
                        : "bg-[#F43F5E] text-white hover:bg-[#E11D48]"
                    }`}
                  >
                    <UserPlus className="h-3.5 w-3.5" />
                    {m.isFollowing ? "Following" : m.requested ? "Requested" : "Follow"}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )
      ) : data.groups.length === 0 ? (
        <ExploreEmptyState
          icon={<Users className="h-5 w-5" />}
          title="Find your community"
          description="Explore available groups and connect with people who share your interests."
          hasFilters={hasFilters}
          onClearFilters={handleClearFilters}
          extraHref="/dashboard/creator-hub/groups"
          extraLabel="Browse Groups"
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {data.groups.map((g) => (
            <div
              key={g.id}
              className="flex flex-col justify-between gap-3 rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-2xs hover:border-[#FECDD3] transition"
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1 rounded-lg bg-[#FFF1F2] px-2.5 py-0.5 text-[11px] font-semibold text-[#E11D48]">
                    <Users className="h-3 w-3" /> {g.category}
                  </span>
                  <span className="rounded-md bg-[#F8FAFC] px-2 py-0.5 text-[10px] font-semibold text-[#64748B]">
                    {g.privacy}
                  </span>
                </div>
                <Link
                  href={`/dashboard/creator-hub/groups/${g.id}`}
                  className="block text-sm font-bold text-[#0F172A] hover:text-[#E11D48] transition"
                >
                  {g.name}
                </Link>
                <p className="text-xs text-[#334155] line-clamp-2 leading-relaxed">{g.description}</p>
                <p className="text-xs font-semibold text-[#64748B]">{g.memberCount} members</p>
              </div>

              <div className="flex items-center gap-2 pt-1">
                <Link
                  href={`/dashboard/creator-hub/groups/${g.id}`}
                  className="inline-flex h-9 flex-1 items-center justify-center rounded-xl border border-[#FECDD3] bg-white px-3 text-xs font-semibold text-[#E11D48] hover:bg-[#FFF1F2] transition"
                >
                  View Community
                </Link>
                <button
                  type="button"
                  disabled={busyGroupId === g.id || g.isMember || g.requested}
                  onClick={() => void handleJoinGroup(g)}
                  className={`inline-flex h-9 flex-1 items-center justify-center rounded-xl px-3 text-xs font-semibold transition ${
                    g.isMember || g.requested
                      ? "border border-[#E2E8F0] bg-[#F8FAFC] text-[#64748B]"
                      : "bg-[#F43F5E] text-white hover:bg-[#E11D48]"
                  }`}
                >
                  {g.isMember ? "Joined" : g.requested ? "Requested" : "Join"}
                </button>
              </div>
            </div>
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

function ExploreEmptyState({
  icon,
  title,
  description,
  hasFilters,
  onClearFilters,
  extraHref,
  extraLabel,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  hasFilters: boolean;
  onClearFilters: () => void;
  extraHref?: string;
  extraLabel?: string;
}) {
  return (
    <div className="flex min-h-[200px] flex-col items-center justify-center rounded-2xl border border-[#E2E8F0] bg-white px-6 py-8 text-center shadow-2xs space-y-3">
      <div className="grid h-11 w-11 place-items-center rounded-2xl border border-[#FECDD3] bg-[#FFF1F2] text-[#F43F5E]">
        {icon}
      </div>
      <div className="space-y-1">
        <h2 className="text-base font-bold text-[#0F172A]">{title}</h2>
        <p className="text-xs sm:text-sm text-[#64748B] max-w-md mx-auto">{description}</p>
      </div>
      <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
        {hasFilters ? (
          <button
            type="button"
            onClick={onClearFilters}
            className="inline-flex h-9 items-center justify-center rounded-xl border border-[#FECDD3] bg-white px-4 text-xs font-semibold text-[#E11D48] hover:bg-[#FFF1F2] transition"
          >
            Clear Filters
          </button>
        ) : null}
        {extraHref && extraLabel ? (
          <Link
            href={extraHref}
            className="inline-flex h-9 items-center justify-center rounded-xl bg-[#F43F5E] px-4 text-xs font-semibold text-white hover:bg-[#E11D48] transition"
          >
            {extraLabel}
          </Link>
        ) : null}
      </div>
    </div>
  );
}

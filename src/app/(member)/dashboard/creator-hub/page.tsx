"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Bell,
  Bookmark,
  Clapperboard,
  Grid3X3,
  Heart,
  Loader2,
  MessageSquare,
  Play,
  Search,
  Share2,
  UserPlus,
  Users,
} from "lucide-react";
import { api } from "@/lib/api-client";
import { useToasts } from "@/components/ui/toast";
import { CreatorAvatar } from "@/components/creator-hub/avatar";
import { StoryStrip } from "@/components/creator-hub/story-strip";
import { PostComposer } from "@/components/creator-hub/post-composer";
import { PostCard } from "@/components/creator-hub/post-card";
import { CommentsDrawer } from "@/components/creator-hub/comments-drawer";
import { ReelViewerModal } from "@/components/creator-hub/reel-viewer-modal";
import { ShareModal } from "@/components/creator-hub/share-modal";
import {
  ConnectionsModal,
  FollowRequestsModal,
  SuggestionsModal,
} from "@/components/creator-hub/social-modals";
import type { CreatorPost, StoryGroup, SuggestedMember } from "@/components/creator-hub/types";

type HubTab = "posts" | "reels" | "saved";

type MyProfileSummary = {
  userId: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
  postCount: number;
  followersCount: number;
  followingCount: number;
};

type SavedItem = {
  savedId: string;
  post: CreatorPost;
};

export default function CreatorHubPage() {
  const router = useRouter();
  const push = useToasts((s) => s.push);
  const [activeTab, setActiveTab] = useState<HubTab>("posts");
  const [storyCreatorOpen, setStoryCreatorOpen] = useState(false);
  const [headerSearch, setHeaderSearch] = useState("");

  // Posts tab state
  const [posts, setPosts] = useState<CreatorPost[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [loadingPosts, setLoadingPosts] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);

  // Reels tab state
  const [reels, setReels] = useState<CreatorPost[]>([]);
  const [loadingReels, setLoadingReels] = useState(false);
  const [activeReelIdx, setActiveReelIdx] = useState<number | null>(null);

  // Saved tab state
  const [savedFilter, setSavedFilter] = useState<"ALL" | "POSTS" | "REELS">("ALL");
  const [savedItems, setSavedItems] = useState<SavedItem[]>([]);
  const [loadingSaved, setLoadingSaved] = useState(false);
  const [selectedSavedPost, setSelectedSavedPost] = useState<CreatorPost | null>(null);
  const [shareSavedPost, setShareSavedPost] = useState<CreatorPost | null>(null);

  // Right rail & stories state
  const [stories, setStories] = useState<StoryGroup[]>([]);
  const [myProfile, setMyProfile] = useState<MyProfileSummary | null>(null);
  const [suggestions, setSuggestions] = useState<SuggestedMember[]>([]);
  const [pendingRequestsCount, setPendingRequestsCount] = useState(0);
  const [unreadMessagesCount, setUnreadMessagesCount] = useState(0);

  // Modals
  const [connModalTab, setConnModalTab] = useState<"followers" | "following" | null>(null);
  const [requestsModalOpen, setRequestsModalOpen] = useState(false);
  const [suggestionsModalOpen, setSuggestionsModalOpen] = useState(false);

  const loadPosts = useCallback(
    async (cursor?: string | null) => {
      if (cursor) setLoadingMore(true);
      else setLoadingPosts(true);
      try {
        const params = new URLSearchParams({ filter: "latest", limit: "12" });
        if (cursor) params.set("cursor", cursor);
        const res = await api<{ items: CreatorPost[]; nextCursor: string | null }>(
          `/api/creator-hub/feed?${params.toString()}`,
        );
        setPosts((prev) => (cursor ? [...prev, ...res.items] : res.items));
        setNextCursor(res.nextCursor);
      } catch (err) {
        push(err instanceof Error ? err.message : "Failed to load posts.", "err");
      } finally {
        setLoadingPosts(false);
        setLoadingMore(false);
      }
    },
    [push],
  );

  const loadReels = useCallback(async () => {
    setLoadingReels(true);
    try {
      const res = await api<{ items: CreatorPost[] }>("/api/creator-hub/reels?limit=24");
      setReels(res.items);
    } catch (err) {
      push(err instanceof Error ? err.message : "Failed to load reels.", "err");
    } finally {
      setLoadingReels(false);
    }
  }, [push]);

  const loadSaved = useCallback(async () => {
    setLoadingSaved(true);
    try {
      const params = new URLSearchParams();
      if (savedFilter !== "ALL") params.set("type", savedFilter);
      const res = await api<{ items: SavedItem[] }>(`/api/creator-hub/saved?${params.toString()}`);
      setSavedItems(res.items);
    } catch (err) {
      push(err instanceof Error ? err.message : "Failed to load saved content.", "err");
    } finally {
      setLoadingSaved(false);
    }
  }, [savedFilter, push]);

  const loadSidebarAndStories = useCallback(async () => {
    const [storiesRes, profileRes, sugRes, reqRes, convRes] = await Promise.allSettled([
      api<StoryGroup[]>("/api/creator-hub/stories"),
      api<{ profile: MyProfileSummary }>("/api/creator-hub/profiles/me"),
      api<SuggestedMember[]>("/api/creator-hub/suggestions?limit=5"),
      api<{ incoming: unknown[] }>("/api/creator-hub/follow-requests"),
      api<Array<{ unreadCount: number }>>("/api/creator-hub/conversations"),
    ]);
    if (storiesRes.status === "fulfilled") setStories(storiesRes.value);
    if (profileRes.status === "fulfilled") setMyProfile(profileRes.value.profile);
    if (sugRes.status === "fulfilled") setSuggestions(sugRes.value);
    if (reqRes.status === "fulfilled") setPendingRequestsCount(reqRes.value.incoming.length);
    if (convRes.status === "fulfilled") {
      setUnreadMessagesCount(convRes.value.reduce((s, c) => s + (c.unreadCount || 0), 0));
    }
  }, []);

  useEffect(() => {
    void loadPosts(null);
    void loadSidebarAndStories();
  }, [loadPosts, loadSidebarAndStories]);

  useEffect(() => {
    if (activeTab === "reels") void loadReels();
    if (activeTab === "saved") void loadSaved();
  }, [activeTab, loadReels, loadSaved]);

  const toggleSuggestedFollow = async (m: SuggestedMember) => {
    try {
      if (m.followState === "FOLLOW") {
        await api(`/api/creator-hub/follow/${m.userId}`, { method: "POST" });
        setSuggestions((prev) =>
          prev.map((x) => (x.userId === m.userId ? { ...x, followState: "REQUESTED" } : x)),
        );
        push(`Follow request sent to ${m.displayName}.`);
      } else {
        await api(`/api/creator-hub/follow/${m.userId}/cancel`, { method: "POST" });
        setSuggestions((prev) =>
          prev.map((x) => (x.userId === m.userId ? { ...x, followState: "FOLLOW" } : x)),
        );
        push("Follow request cancelled.");
      }
    } catch (err) {
      push(err instanceof Error ? err.message : "Action failed.", "err");
    }
  };

  const unsaveItem = async (e: React.MouseEvent, postId: string) => {
    e.stopPropagation();
    try {
      await api(`/api/creator-hub/posts/${postId}/save`, { method: "POST", body: JSON.stringify({}) });
      setSavedItems((prev) => prev.filter((item) => item.post.id !== postId));
      push("Removed from saved.");
    } catch (err) {
      push(err instanceof Error ? err.message : "Failed to unsave.", "err");
    }
  };

  const handleHeaderSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const q = headerSearch.trim();
    router.push(
      q ? `/dashboard/creator-hub/explore?q=${encodeURIComponent(q)}` : "/dashboard/creator-hub/explore",
    );
  };

  return (
    <div className="mx-auto w-full max-w-[1040px] space-y-5">
      {/* Clean Instagram-Inspired Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[#0F172A]">
            Creator Hub
          </h1>
          <p className="text-xs text-[#64748B]">Connect, create, and inspire safely</p>
        </div>

        <div className="flex items-center gap-2">
          <form onSubmit={handleHeaderSearch} className="relative hidden sm:block w-52 md:w-60">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#94A3B8]" />
            <input
              type="search"
              value={headerSearch}
              onChange={(e) => setHeaderSearch(e.target.value)}
              placeholder="Search members..."
              aria-label="Search members and content"
              className="has-left-icon h-9 min-h-[36px] rounded-full border border-[#E2E8F0] bg-white py-1 text-xs"
            />
          </form>

          <Link
            href="/dashboard/creator-hub/explore"
            aria-label="Explore Creator Hub"
            className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[#E2E8F0] bg-white text-[#0F172A] hover:border-[#FECDD3] hover:text-[#E11D48] transition sm:hidden"
          >
            <Search className="h-4 w-4" />
          </Link>

          <button
            type="button"
            onClick={() => setRequestsModalOpen(true)}
            aria-label="Follow Requests"
            className="relative inline-flex h-9 w-9 items-center justify-center rounded-full border border-[#E2E8F0] bg-white text-[#0F172A] hover:border-[#FECDD3] hover:text-[#E11D48] transition"
          >
            <UserPlus className="h-4 w-4" />
            {pendingRequestsCount > 0 && (
              <span className="absolute -right-1 -top-1 rounded-full bg-[#F43F5E] px-1.5 text-[10px] font-bold text-white">
                {pendingRequestsCount}
              </span>
            )}
          </button>

          <Link
            href="/notifications"
            aria-label="Notifications"
            className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[#E2E8F0] bg-white text-[#0F172A] hover:border-[#FECDD3] hover:text-[#E11D48] transition"
          >
            <Bell className="h-4 w-4" />
          </Link>

          <Link
            href="/dashboard/creator-hub/messages"
            aria-label="Creator Hub Messages"
            className="relative inline-flex h-9 w-9 items-center justify-center rounded-full border border-[#E2E8F0] bg-white text-[#0F172A] hover:border-[#FECDD3] hover:text-[#E11D48] transition"
          >
            <MessageSquare className="h-4 w-4" />
            {unreadMessagesCount > 0 && (
              <span className="absolute -right-1 -top-1 rounded-full bg-[#F43F5E] px-1.5 text-[10px] font-bold text-white">
                {unreadMessagesCount}
              </span>
            )}
          </Link>

          <button
            type="button"
            onClick={() => setSuggestionsModalOpen(true)}
            aria-label="Suggested Members"
            className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[#E2E8F0] bg-white text-[#0F172A] hover:bg-[#F8FAFC] lg:hidden"
          >
            <Users className="h-4 w-4" />
          </button>

          <Link
            href="/dashboard/creator-hub/profile/me"
            aria-label="My Profile"
            className="shrink-0 rounded-full ring-1 ring-[#E2E8F0] hover:ring-[#F43F5E] transition"
          >
            <CreatorAvatar
              src={myProfile?.avatarUrl}
              name={myProfile?.displayName || "Member"}
              size="md"
              className="border-0"
            />
          </Link>
        </div>
      </div>

      {/* Balanced Social Feed + Right Connections Rail */}
      <div className="grid grid-cols-1 gap-7 lg:grid-cols-[minmax(0,680px)_310px] lg:justify-between lg:items-start">
        {/* Center Feed Column (~680px) */}
        <div className="min-w-0 space-y-4">
          {/* Stories Carousel */}
          <StoryStrip
            groups={stories}
            myAvatarUrl={myProfile?.avatarUrl}
            myDisplayName={myProfile?.displayName}
            onRefresh={() => void loadSidebarAndStories()}
            externalCreatorOpen={storyCreatorOpen}
            onExternalCreatorClose={() => setStoryCreatorOpen(false)}
          />

          {/* Compact Content Composer */}
          <PostComposer
            myAvatarUrl={myProfile?.avatarUrl}
            myDisplayName={myProfile?.displayName}
            myUsername={myProfile?.username}
            onCreated={(created) => {
              if (created.kind === "REEL") {
                setReels((prev) => [created, ...prev]);
                setActiveTab("reels");
              } else {
                setPosts((prev) => [created, ...prev]);
                setActiveTab("posts");
              }
              setMyProfile((p) => (p ? { ...p, postCount: p.postCount + 1 } : p));
            }}
            onAddStoryClick={() => setStoryCreatorOpen(true)}
          />

          {/* Instagram-Style Underline Tabs: Posts | Reels | Saved */}
          <div className="grid grid-cols-3 border-b border-[#E2E8F0]">
            {(
              [
                { id: "posts", label: "Posts", Icon: Grid3X3 },
                { id: "reels", label: "Reels", Icon: Clapperboard },
                { id: "saved", label: "Saved", Icon: Bookmark },
              ] as const
            ).map(({ id, label, Icon }) => {
              const active = activeTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setActiveTab(id)}
                  className={`relative inline-flex h-11 items-center justify-center gap-2 text-xs font-semibold transition ${
                    active
                      ? "text-[#0F172A]"
                      : "text-[#64748B] hover:text-[#0F172A]"
                  }`}
                >
                  <Icon className={`h-4 w-4 ${active ? "text-[#F43F5E]" : ""}`} />
                  <span>{label}</span>
                  {active && (
                    <span className="absolute bottom-0 left-4 right-4 h-0.5 rounded-full bg-[#F43F5E]" />
                  )}
                </button>
              );
            })}
          </div>

          {/* Tab 1: Posts Feed */}
          {activeTab === "posts" && (
            <div className="space-y-4">
              {loadingPosts ? (
                <div className="space-y-4">
                  {[1, 2].map((n) => (
                    <div
                      key={n}
                      className="h-56 animate-pulse rounded-2xl border border-[#E2E8F0] bg-white"
                    />
                  ))}
                </div>
              ) : posts.length === 0 ? (
                <div className="rounded-2xl border border-[#E2E8F0] bg-white p-10 text-center space-y-2">
                  <p className="text-sm font-bold text-[#0F172A]">Your feed is quiet</p>
                  <p className="text-xs text-[#64748B] max-w-sm mx-auto">
                    Share your first post above or follow creators in Suggested Members to see updates here.
                  </p>
                </div>
              ) : (
                <>
                  {posts.map((post) => (
                    <PostCard
                      key={post.id}
                      post={post}
                      onRemoved={(id) => {
                        setPosts((prev) => prev.filter((p) => p.id !== id));
                        void loadSidebarAndStories();
                      }}
                    />
                  ))}
                  {nextCursor && (
                    <div className="pt-1 text-center">
                      <button
                        type="button"
                        disabled={loadingMore}
                        onClick={() => void loadPosts(nextCursor)}
                        className="inline-flex h-10 items-center gap-2 rounded-xl border border-[#E2E8F0] bg-white px-5 text-xs font-semibold text-[#0F172A] hover:bg-[#F8FAFC] disabled:opacity-50"
                      >
                        {loadingMore ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
                        Load More
                      </button>
                    </div>
                  )}
                </>
              )}
            </div>
          )}

          {/* Tab 2: Reels Media Grid */}
          {activeTab === "reels" && (
            <div>
              {loadingReels ? (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  {[1, 2, 3].map((n) => (
                    <div key={n} className="aspect-[9/14] animate-pulse rounded-xl bg-white border border-[#E2E8F0]" />
                  ))}
                </div>
              ) : reels.length === 0 ? (
                <div className="rounded-2xl border border-[#E2E8F0] bg-white p-10 text-center space-y-2">
                  <Clapperboard className="mx-auto h-8 w-8 text-[#F43F5E]" />
                  <p className="text-sm font-bold text-[#0F172A]">No reels yet</p>
                  <p className="text-xs text-[#64748B]">
                    Tap &ldquo;Create Reel&rdquo; above to share your first vertical video.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  {reels.map((reel, idx) => {
                    const thumb = reel.media[0]?.thumbnailUrl;
                    const vid = reel.media.find((m) => m.mediaType === "VIDEO")?.url;
                    return (
                      <button
                        key={reel.id}
                        type="button"
                        onClick={() => setActiveReelIdx(idx)}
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
                        <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-black/20 p-2.5 flex flex-col justify-between">
                          <span className="self-end rounded-full bg-black/45 p-1.5 text-white">
                            <Clapperboard className="h-3.5 w-3.5" />
                          </span>
                          <div className="flex items-center justify-between text-white text-[11px]">
                            <span className="font-semibold truncate">@{reel.author.username}</span>
                            <span className="inline-flex items-center gap-1 shrink-0">
                              <Play className="h-3 w-3 fill-white" />
                              {reel.viewCount ?? reel.likeCount}
                            </span>
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* Tab 3: Private Saved Content Grid */}
          {activeTab === "saved" && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex gap-1.5">
                  {(["ALL", "POSTS", "REELS"] as const).map((f) => (
                    <button
                      key={f}
                      type="button"
                      onClick={() => setSavedFilter(f)}
                      className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                        savedFilter === f
                          ? "bg-[#FFF1F2] text-[#E11D48]"
                          : "text-[#64748B] hover:bg-white hover:text-[#0F172A]"
                      }`}
                    >
                      {f === "ALL" ? "All" : f === "POSTS" ? "Posts" : "Reels"}
                    </button>
                  ))}
                </div>
                <Link
                  href="/dashboard/creator-hub/saved"
                  className="text-xs font-semibold text-[#E11D48] hover:underline"
                >
                  Collections →
                </Link>
              </div>

              {loadingSaved ? (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  {[1, 2, 3].map((n) => (
                    <div key={n} className="aspect-square animate-pulse rounded-xl bg-white border border-[#E2E8F0]" />
                  ))}
                </div>
              ) : savedItems.length === 0 ? (
                <div className="rounded-2xl border border-[#E2E8F0] bg-white p-10 text-center space-y-2">
                  <Bookmark className="mx-auto h-8 w-8 text-[#F43F5E]" />
                  <p className="text-sm font-bold text-[#0F172A]">Nothing saved yet</p>
                  <p className="text-xs text-[#64748B]">
                    Bookmark posts or reels to keep them privately organized here.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  {savedItems.map((item) => {
                    const p = item.post;
                    const first = p.media[0];
                    const isReel = p.kind === "REEL";
                    return (
                      <div
                        key={item.savedId}
                        onClick={() => setSelectedSavedPost(p)}
                        role="button"
                        tabIndex={0}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") setSelectedSavedPost(p);
                        }}
                        className="group relative aspect-square cursor-pointer overflow-hidden rounded-xl border border-[#E2E8F0] bg-white"
                      >
                        {first ? (
                          first.mediaType === "VIDEO" ? (
                            <video
                              src={first.url}
                              muted
                              preload="metadata"
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <img
                              src={first.url}
                              alt={p.caption || "Saved item"}
                              className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                            />
                          )
                        ) : (
                          <div className="flex h-full w-full flex-col justify-between bg-[#F8FAFC] p-3.5">
                            <span className="text-[10px] font-semibold text-[#E11D48]">{p.category}</span>
                            <p className="text-xs text-[#0F172A] line-clamp-4">{p.caption}</p>
                            <span className="text-[11px] text-[#64748B]">@{p.author.username}</span>
                          </div>
                        )}

                        <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-black/20 p-2.5 flex flex-col justify-between opacity-95">
                          <div className="flex items-center justify-between">
                            <span className="rounded-md bg-black/50 p-1 text-white">
                              {isReel ? <Clapperboard className="h-3 w-3" /> : <Grid3X3 className="h-3 w-3" />}
                            </span>
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                aria-label="Share post"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setShareSavedPost(p);
                                }}
                                className="rounded-full bg-black/55 p-1.5 text-white hover:bg-[#F43F5E] transition"
                              >
                                <Share2 className="h-3 w-3" />
                              </button>
                              <button
                                type="button"
                                aria-label="Unsave item"
                                onClick={(e) => void unsaveItem(e, p.id)}
                                className="rounded-full bg-black/55 p-1.5 text-white hover:bg-[#F43F5E] transition"
                              >
                                <Bookmark className="h-3 w-3 fill-white" />
                              </button>
                            </div>
                          </div>
                          <div className="flex items-center justify-between text-white text-[11px]">
                            <span className="truncate font-semibold">@{p.author.username}</span>
                            <span className="inline-flex items-center gap-1 shrink-0">
                              <Heart className="h-3 w-3 fill-white" /> {p.likeCount}
                            </span>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Right Social Rail (~310px) */}
        <aside className="hidden lg:block space-y-5 lg:sticky lg:top-24">
          {/* Current Member Profile Summary */}
          <section className="rounded-2xl border border-[#E2E8F0] bg-white p-4 space-y-3.5">
            {myProfile ? (
              <>
                <div className="flex items-center justify-between gap-3">
                  <Link
                    href="/dashboard/creator-hub/profile/me"
                    className="flex items-center gap-3 min-w-0 flex-1"
                  >
                    <CreatorAvatar
                      src={myProfile.avatarUrl}
                      name={myProfile.displayName}
                      size="lg"
                    />
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-[#0F172A] truncate">
                        {myProfile.displayName}
                      </p>
                      <p className="text-xs text-[#64748B] truncate">@{myProfile.username}</p>
                    </div>
                  </Link>
                  <Link
                    href="/dashboard/creator-hub/profile/me"
                    className="shrink-0 text-xs font-semibold text-[#E11D48] hover:underline"
                  >
                    View Profile
                  </Link>
                </div>

                <div className="grid grid-cols-3 divide-x divide-[#F1F5F9] border-t border-[#F1F5F9] pt-3 text-center">
                  <Link href="/dashboard/creator-hub/profile/me" className="px-1 hover:text-[#E11D48]">
                    <p className="text-sm font-bold text-[#0F172A]">{myProfile.postCount}</p>
                    <p className="text-[11px] text-[#64748B]">Posts</p>
                  </Link>
                  <button
                    type="button"
                    onClick={() => setConnModalTab("followers")}
                    className="px-1 hover:text-[#E11D48]"
                  >
                    <p className="text-sm font-bold text-[#0F172A]">{myProfile.followersCount}</p>
                    <p className="text-[11px] text-[#64748B]">Followers</p>
                  </button>
                  <button
                    type="button"
                    onClick={() => setConnModalTab("following")}
                    className="px-1 hover:text-[#E11D48]"
                  >
                    <p className="text-sm font-bold text-[#0F172A]">{myProfile.followingCount}</p>
                    <p className="text-[11px] text-[#64748B]">Following</p>
                  </button>
                </div>
              </>
            ) : (
              <div className="h-24 animate-pulse rounded-xl bg-[#F8FAFC]" />
            )}
          </section>

          {/* Follow Requests */}
          <button
            type="button"
            onClick={() => setRequestsModalOpen(true)}
            className="flex w-full items-center justify-between rounded-2xl border border-[#E2E8F0] bg-white px-4 py-3 text-left hover:border-[#FECDD3] transition"
          >
            <div className="flex items-center gap-3">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#FFF1F2] text-[#E11D48]">
                <UserPlus className="h-4 w-4" />
              </span>
              <div>
                <p className="text-xs font-bold text-[#0F172A]">Follow Requests</p>
                <p className="text-[11px] text-[#64748B]">Incoming &amp; sent</p>
              </div>
            </div>
            <span
              className={`rounded-full px-2 py-0.5 text-xs font-bold ${
                pendingRequestsCount > 0
                  ? "bg-[#F43F5E] text-white"
                  : "bg-[#F1F5F9] text-[#64748B]"
              }`}
            >
              {pendingRequestsCount}
            </span>
          </button>

          {/* Suggested Members */}
          <section className="space-y-3 px-1">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-bold text-[#64748B]">Suggested for you</h2>
              <button
                type="button"
                onClick={() => setSuggestionsModalOpen(true)}
                className="text-xs font-semibold text-[#0F172A] hover:text-[#E11D48]"
              >
                See All
              </button>
            </div>

            {suggestions.length === 0 ? (
              <p className="text-xs text-[#64748B]">No new suggestions right now.</p>
            ) : (
              <div className="space-y-3">
                {suggestions.map((m) => (
                  <div key={m.userId} className="flex items-center justify-between gap-2">
                    <Link
                      href={`/dashboard/creator-hub/profile/${m.username}`}
                      className="flex items-center gap-2.5 min-w-0 flex-1"
                    >
                      <CreatorAvatar src={m.avatarUrl} name={m.displayName} size="sm" />
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-[#0F172A] truncate">{m.displayName}</p>
                        <p className="text-[11px] text-[#64748B] truncate">@{m.username}</p>
                      </div>
                    </Link>

                    <button
                      type="button"
                      onClick={() => void toggleSuggestedFollow(m)}
                      className={`shrink-0 text-xs font-semibold transition ${
                        m.followState === "REQUESTED"
                          ? "text-[#64748B] hover:text-[#0F172A]"
                          : "text-[#F43F5E] hover:text-[#E11D48]"
                      }`}
                    >
                      {m.followState === "REQUESTED" ? "Requested" : "Follow"}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>
        </aside>
      </div>

      {/* Fullscreen Reel Viewer */}
      <ReelViewerModal
        reels={reels}
        activeIdx={activeReelIdx}
        onChangeIdx={setActiveReelIdx}
        onClose={() => setActiveReelIdx(null)}
        onUpdateReel={(id, updater) =>
          setReels((prev) => prev.map((r) => (r.id === id ? updater(r) : r)))
        }
      />

      {/* Saved Post Modal */}
      <CommentsDrawer
        open={Boolean(selectedSavedPost)}
        onClose={() => setSelectedSavedPost(null)}
        postId={selectedSavedPost?.id ?? null}
        post={selectedSavedPost}
        commentsDisabled={selectedSavedPost?.commentsDisabled}
      />

      <ShareModal
        open={Boolean(shareSavedPost)}
        onClose={() => setShareSavedPost(null)}
        post={shareSavedPost}
      />

      {myProfile && (
        <ConnectionsModal
          open={connModalTab !== null}
          onClose={() => setConnModalTab(null)}
          targetUserId={myProfile.userId}
          initialTab={connModalTab ?? "followers"}
          isOwner
          onChanged={() => void loadSidebarAndStories()}
        />
      )}

      <FollowRequestsModal
        open={requestsModalOpen}
        onClose={() => setRequestsModalOpen(false)}
        onUpdated={() => void loadSidebarAndStories()}
      />

      <SuggestionsModal
        open={suggestionsModalOpen}
        onClose={() => setSuggestionsModalOpen(false)}
        onChanged={() => void loadSidebarAndStories()}
      />
    </div>
  );
}

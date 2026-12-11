"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Bookmark,
  ChevronDown,
  CircleDot,
  Clapperboard,
  Compass,
  Grid3X3,
  Heart,
  ImagePlus,
  Loader2,
  MessageSquare,
  Play,
  Plus,
  Search,
  Share2,
  Sparkle,
  UserPlus,
  Users,
  X,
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
  const [composerOpenMode, setComposerOpenMode] = useState<"POST" | "REEL" | null>(null);
  const [createMenuOpen, setCreateMenuOpen] = useState(false);
  const [headerSearch, setHeaderSearch] = useState("");
  const [searchResults, setSearchResults] = useState<
    Array<{ userId: string; username: string; displayName: string; avatarUrl: string | null; followState?: string }>
  >([]);
  const [searchingMembers, setSearchingMembers] = useState(false);
  const [searchDropdownOpen, setSearchDropdownOpen] = useState(false);
  const searchWrapRef = useRef<HTMLDivElement | null>(null);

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
    setSearchDropdownOpen(false);
    const q = headerSearch.trim();
    router.push(
      q ? `/dashboard/creator-hub/explore?q=${encodeURIComponent(q)}` : "/dashboard/creator-hub/explore",
    );
  };

  useEffect(() => {
    const q = headerSearch.trim();
    if (!q) {
      setSearchResults([]);
      setSearchingMembers(false);
      return;
    }
    const timer = window.setTimeout(async () => {
      setSearchingMembers(true);
      try {
        const res = await api<{
          members?: Array<{
            userId: string;
            username: string;
            displayName: string;
            avatarUrl: string | null;
            followState?: string;
          }>;
        }>(`/api/creator-hub/explore?q=${encodeURIComponent(q)}`);
        setSearchResults((res.members || []).slice(0, 6));
      } catch {
        setSearchResults([]);
      } finally {
        setSearchingMembers(false);
      }
    }, 260);
    return () => window.clearTimeout(timer);
  }, [headerSearch]);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (searchWrapRef.current && !searchWrapRef.current.contains(e.target as Node)) {
        setSearchDropdownOpen(false);
      }
    };
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setSearchDropdownOpen(false);
        setCreateMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", onDocClick);
    window.addEventListener("keydown", onEsc);
    return () => {
      document.removeEventListener("mousedown", onDocClick);
      window.removeEventListener("keydown", onEsc);
    };
  }, []);

  return (
    <div className="w-full space-y-5">
      {/* Premium Community Workspace Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E2E8F0] bg-white px-4 py-3.5 shadow-2xs">
        <div className="flex items-center gap-3 min-w-0">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-[#FECDD3] bg-[#FFF1F2] text-[#F43F5E]">
            <Sparkle className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <h1 className="text-xl sm:text-[26px] font-bold tracking-tight text-[#0F172A] leading-tight">
              Creator Hub
            </h1>
            <p className="text-xs sm:text-[13px] text-[#64748B]">Connect. Create. Inspire.</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
          <div ref={searchWrapRef} className="relative hidden md:block w-60 lg:w-72">
            <form onSubmit={handleHeaderSearch} className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#94A3B8]" />
              <input
                type="text"
                value={headerSearch}
                onFocus={() => setSearchDropdownOpen(true)}
                onChange={(e) => {
                  setHeaderSearch(e.target.value);
                  setSearchDropdownOpen(true);
                }}
                placeholder="Search members & creators..."
                aria-label="Search members and content"
                className="has-left-icon h-9 w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] pl-8 pr-8 text-xs text-[#0F172A] outline-none transition focus:border-[#F43F5E] focus:bg-white"
              />
              {searchingMembers ? (
                <Loader2 className="absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 animate-spin text-[#F43F5E]" />
              ) : headerSearch ? (
                <button
                  type="button"
                  onClick={() => {
                    setHeaderSearch("");
                    setSearchResults([]);
                  }}
                  aria-label="Clear search"
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full p-0.5 text-[#94A3B8] hover:text-[#0F172A]"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              ) : null}
            </form>

            {searchDropdownOpen && headerSearch.trim().length > 0 && (
              <div className="absolute right-0 left-0 z-30 mt-2 overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white shadow-lg">
                {searchingMembers ? (
                  <div className="p-3 text-xs text-[#64748B]">Searching community…</div>
                ) : searchResults.length === 0 ? (
                  <div className="p-3 text-xs text-[#64748B]">No matching members found.</div>
                ) : (
                  <div className="divide-y divide-[#F1F5F9]">
                    {searchResults.map((m) => (
                      <Link
                        key={m.userId}
                        href={`/dashboard/creator-hub/profile/${m.username}`}
                        onClick={() => setSearchDropdownOpen(false)}
                        className="flex items-center gap-2.5 px-3 py-2.5 hover:bg-[#FFF1F2]/60 transition"
                      >
                        <CreatorAvatar src={m.avatarUrl} name={m.displayName} size="sm" />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-xs font-semibold text-[#0F172A]">{m.displayName}</p>
                          <p className="truncate text-[11px] text-[#64748B]">@{m.username}</p>
                        </div>
                        {m.followState && m.followState !== "SELF" ? (
                          <span className="rounded-full bg-[#F8FAFC] border border-[#E2E8F0] px-2 py-0.5 text-[10px] font-semibold text-[#64748B]">
                            {m.followState === "FOLLOWING"
                              ? "Following"
                              : m.followState === "REQUESTED"
                                ? "Requested"
                                : "Profile"}
                          </span>
                        ) : null}
                      </Link>
                    ))}
                  </div>
                )}
                <Link
                  href={`/dashboard/creator-hub/explore?q=${encodeURIComponent(headerSearch.trim())}`}
                  onClick={() => setSearchDropdownOpen(false)}
                  className="block border-t border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-center text-[11px] font-semibold text-[#E11D48] hover:bg-[#FFF1F2]"
                >
                  Search all posts &amp; reels for &ldquo;{headerSearch.trim()}&rdquo; →
                </Link>
              </div>
            )}
          </div>

          <Link
            href="/dashboard/creator-hub/explore"
            aria-label="Explore Creator Hub"
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[#E2E8F0] bg-white text-[#334155] hover:border-[#FECDD3] hover:text-[#E11D48] transition md:hidden"
          >
            <Search className="h-4 w-4" />
          </Link>

          <button
            type="button"
            onClick={() => setRequestsModalOpen(true)}
            aria-label="Follow Requests"
            title="Follow Requests"
            className="relative inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[#E2E8F0] bg-white text-[#334155] hover:border-[#FECDD3] hover:text-[#E11D48] transition"
          >
            <UserPlus className="h-4 w-4" />
            {pendingRequestsCount > 0 && (
              <span className="absolute -right-1 -top-1 rounded-full bg-[#F43F5E] px-1.5 text-[10px] font-bold text-white">
                {pendingRequestsCount}
              </span>
            )}
          </button>

          <Link
            href="/dashboard/creator-hub/messages"
            aria-label="Creator Hub Messages"
            title="Messages"
            className="relative inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[#E2E8F0] bg-white text-[#334155] hover:border-[#FECDD3] hover:text-[#E11D48] transition"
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
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[#E2E8F0] bg-white text-[#334155] hover:bg-[#F8FAFC] lg:hidden"
          >
            <Users className="h-4 w-4" />
          </button>

          {/* Primary Rose Create Dropdown */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setCreateMenuOpen((v) => !v)}
              aria-expanded={createMenuOpen}
              className="inline-flex h-9 items-center gap-1 sm:gap-1.5 rounded-xl bg-[#F43F5E] px-2.5 sm:px-3.5 text-xs font-semibold text-white shadow-xs hover:bg-[#E11D48] active:scale-[0.98] transition"
            >
              <Plus className="h-4 w-4" />
              <span>Create</span>
              <ChevronDown className="h-3.5 w-3.5 opacity-85" />
            </button>
            {createMenuOpen && (
              <>
                <div className="fixed inset-0 z-20" onClick={() => setCreateMenuOpen(false)} />
                <div className="absolute right-0 z-30 mt-2 w-48 rounded-2xl border border-[#E2E8F0] bg-white p-1.5 shadow-lg">
                  <button
                    type="button"
                    onClick={() => {
                      setCreateMenuOpen(false);
                      setComposerOpenMode("POST");
                    }}
                    className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-[#0F172A] hover:bg-[#FFF1F2] hover:text-[#E11D48]"
                  >
                    <ImagePlus className="h-4 w-4 text-[#F43F5E]" />
                    Create Post
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setCreateMenuOpen(false);
                      setComposerOpenMode("REEL");
                    }}
                    className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-[#0F172A] hover:bg-[#FFF1F2] hover:text-[#BE123C]"
                  >
                    <Clapperboard className="h-4 w-4 text-[#BE123C]" />
                    Create Reel
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setCreateMenuOpen(false);
                      setStoryCreatorOpen(true);
                    }}
                    className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-[#0F172A] hover:bg-[#FFF1F2] hover:text-[#E11D48]"
                  >
                    <CircleDot className="h-4 w-4 text-[#F43F5E]" />
                    Add Story
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Full-Width Balanced Social Feed + Right Community Panel */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_300px] xl:grid-cols-[minmax(0,1fr)_320px] lg:items-start">
        {/* Main Community Feed Column */}
        <div className="min-w-0">
          <div className="mx-auto w-full max-w-[740px] space-y-4">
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
            externalOpenMode={composerOpenMode}
            onExternalOpenHandled={() => setComposerOpenMode(null)}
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

          {/* Segmented Feed Navigation Tabs: Posts | Reels | Saved */}
          <div className="grid grid-cols-3 rounded-2xl border border-[#E2E8F0] bg-white p-1 shadow-2xs">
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
                  className={`relative inline-flex h-10 items-center justify-center gap-2 rounded-xl text-xs font-semibold transition-all duration-200 ${
                    active
                      ? "bg-[#FFF1F2] text-[#E11D48] shadow-2xs"
                      : "text-[#64748B] hover:bg-[#F8FAFC] hover:text-[#0F172A]"
                  }`}
                >
                  <Icon className={`h-4 w-4 ${active ? "text-[#F43F5E]" : ""}`} />
                  <span>{label}</span>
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
                <div className="rounded-2xl border border-[#E2E8F0] bg-white px-6 py-10 text-center shadow-2xs space-y-4">
                  <div className="mx-auto grid h-12 w-12 place-items-center rounded-2xl border border-[#FECDD3] bg-[#FFF1F2] text-[#F43F5E]">
                    <Sparkle className="h-6 w-6" />
                  </div>
                  <div className="space-y-1.5">
                    <h3 className="text-base font-bold text-[#0F172A]">
                      Your community journey starts here.
                    </h3>
                    <p className="text-xs sm:text-sm text-[#64748B] max-w-md mx-auto">
                      Share your first post or discover members who inspire you.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
                    <button
                      type="button"
                      onClick={() => setComposerOpenMode("POST")}
                      className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#F43F5E] px-4 text-xs font-semibold text-white hover:bg-[#E11D48] transition"
                    >
                      <Plus className="h-4 w-4" />
                      Create Your First Post
                    </button>
                    <Link
                      href="/dashboard/creator-hub/explore"
                      className="inline-flex h-10 items-center gap-2 rounded-xl border border-[#FECDD3] bg-white px-4 text-xs font-semibold text-[#E11D48] hover:bg-[#FFF1F2] transition"
                    >
                      <Compass className="h-4 w-4" />
                      Discover Members
                    </Link>
                  </div>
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
        </div>

        {/* Right Community Panel */}
        <aside className="hidden lg:block space-y-4 lg:sticky lg:top-20 max-h-[calc(100vh-6rem)] overflow-y-auto pr-0.5">
          {/* Current Member Profile Summary */}
          <section className="overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white shadow-2xs">
            {myProfile ? (
              <>
                <div className="bg-gradient-to-b from-[#FFF1F2] to-white px-4 pt-4 pb-3">
                  <div className="flex items-start justify-between gap-3">
                    <Link
                      href="/dashboard/creator-hub/profile/me"
                      className="flex items-center gap-3 min-w-0 flex-1"
                    >
                      <div className="rounded-full p-[2px] ring-2 ring-[#F43F5E]/40 shrink-0">
                        <CreatorAvatar
                          src={myProfile.avatarUrl}
                          name={myProfile.displayName}
                          size="lg"
                          className="border-0"
                        />
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-[#0F172A] leading-snug break-words">
                          {myProfile.displayName}
                        </p>
                        <p className="text-xs text-[#64748B] truncate">@{myProfile.username}</p>
                      </div>
                    </Link>
                  </div>
                  <div className="mt-3">
                    <Link
                      href="/dashboard/creator-hub/profile/me"
                      className="inline-flex h-8 w-full items-center justify-center rounded-xl border border-[#FECDD3] bg-white text-xs font-semibold text-[#E11D48] hover:bg-[#FFF1F2] transition"
                    >
                      View Profile
                    </Link>
                  </div>
                </div>

                <div className="grid grid-cols-3 divide-x divide-[#F1F5F9] border-t border-[#F1F5F9] py-3 text-center">
                  <Link href="/dashboard/creator-hub/profile/me" className="px-1 hover:text-[#E11D48] transition">
                    <p className="text-sm font-bold text-[#0F172A]">{myProfile.postCount}</p>
                    <p className="text-[11px] text-[#64748B]">Posts</p>
                  </Link>
                  <button
                    type="button"
                    onClick={() => setConnModalTab("followers")}
                    className="px-1 hover:text-[#E11D48] transition"
                  >
                    <p className="text-sm font-bold text-[#0F172A]">{myProfile.followersCount}</p>
                    <p className="text-[11px] text-[#64748B]">Followers</p>
                  </button>
                  <button
                    type="button"
                    onClick={() => setConnModalTab("following")}
                    className="px-1 hover:text-[#E11D48] transition"
                  >
                    <p className="text-sm font-bold text-[#0F172A]">{myProfile.followingCount}</p>
                    <p className="text-[11px] text-[#64748B]">Following</p>
                  </button>
                </div>
              </>
            ) : (
              <div className="h-32 animate-pulse bg-[#F8FAFC]" />
            )}
          </section>

          {/* Follow Requests */}
          <button
            type="button"
            onClick={() => setRequestsModalOpen(true)}
            className="flex w-full items-center justify-between rounded-2xl border border-[#E2E8F0] bg-white px-4 py-3.5 text-left shadow-2xs hover:border-[#FECDD3] transition"
          >
            <div className="flex items-center gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#FECDD3] bg-[#FFF1F2] text-[#F43F5E]">
                <UserPlus className="h-4 w-4" />
              </span>
              <div>
                <p className="text-xs font-bold text-[#0F172A]">Follow Requests</p>
                <p className="text-[11px] text-[#64748B]">Review incoming &amp; sent</p>
              </div>
            </div>
            <span
              className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                pendingRequestsCount > 0
                  ? "bg-[#F43F5E] text-white"
                  : "bg-[#F1F5F9] text-[#64748B]"
              }`}
            >
              {pendingRequestsCount}
            </span>
          </button>

          {/* Suggested Members */}
          <section className="rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-2xs space-y-3.5">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-bold uppercase tracking-wider text-[#64748B]">Suggested for you</h2>
              <button
                type="button"
                onClick={() => setSuggestionsModalOpen(true)}
                className="text-xs font-semibold text-[#E11D48] hover:underline"
              >
                See All
              </button>
            </div>

            {suggestions.length === 0 ? (
              <div className="rounded-xl bg-[#F8FAFC] p-3 text-center">
                <p className="text-xs font-medium text-[#64748B]">No new suggestions right now.</p>
                <Link
                  href="/dashboard/creator-hub/explore"
                  className="mt-1 inline-block text-[11px] font-semibold text-[#E11D48] hover:underline"
                >
                  Explore community →
                </Link>
              </div>
            ) : (
              <div className="space-y-3">
                {suggestions.map((m) => (
                  <div key={m.userId} className="flex items-center justify-between gap-2.5">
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
                      className={`shrink-0 rounded-lg px-2.5 py-1 text-[11px] font-semibold transition ${
                        m.followState === "REQUESTED"
                          ? "border border-[#E2E8F0] bg-[#F8FAFC] text-[#64748B] hover:text-[#0F172A]"
                          : "border border-[#FECDD3] bg-[#FFF1F2] text-[#E11D48] hover:bg-[#F43F5E] hover:text-white"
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

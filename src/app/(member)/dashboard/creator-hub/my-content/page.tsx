"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Bookmark,
  ChevronDown,
  Clapperboard,
  Eye,
  FileText,
  Heart,
  ImageOff,
  LayoutGrid,
  List,
  MessageCircle,
  MoreHorizontal,
  Play,
  Plus,
  Search,
  Share2,
  SlidersHorizontal,
} from "lucide-react";
import { api } from "@/lib/api-client";
import { useToasts } from "@/components/ui/toast";
import { CREATOR_HUB_CATEGORIES } from "@/validations/creator-hub";
import { PostComposer } from "@/components/creator-hub/post-composer";
import { StoryCreatorModal } from "@/components/creator-hub/story-creator-modal";
import { CommentsDrawer } from "@/components/creator-hub/comments-drawer";
import { ReelViewerModal } from "@/components/creator-hub/reel-viewer-modal";
import { ConfirmDialog } from "@/components/creator-hub/confirm-dialog";
import type { CreatorPost } from "@/components/creator-hub/types";

type StatusTab = "PUBLISHED" | "DRAFT" | "ARCHIVED";
type TypeFilter = "ALL" | "POSTS" | "REELS";
type ViewMode = "grid" | "list";
type PendingAction = { kind: "archive" | "restore" | "delete"; item: CreatorPost } | null;

function kindLabel(item: CreatorPost) {
  if (item.kind === "REEL") return "Reel";
  if (item.kind === "TEXT" || item.media.length === 0) return "Text Post";
  if (item.kind === "VIDEO") return "Video";
  if (item.kind === "MULTI_IMAGE") return "Post";
  if (item.kind === "GROUP_POST") return "Group Post";
  return "Post";
}

function statusLabel(item: CreatorPost) {
  if (item.status === "HIDDEN") return "Restricted";
  if (item.status === "DRAFT") return "Draft";
  if (item.status === "ARCHIVED") return "Archived";
  return "Published";
}

function ContentThumb({ item }: { item: CreatorPost }) {
  const media = item.media[0];
  const [failed, setFailed] = useState(false);
  const [tiny, setTiny] = useState(false);
  const reel = item.kind === "REEL";
  const showText = !media || tiny || item.kind === "TEXT";

  return (
    <div className={`relative overflow-hidden bg-[#FFF1F2] ${reel ? "aspect-[4/5]" : "aspect-square"}`}>
      {showText ? (
        <p className="flex h-full items-center justify-center px-3 text-center text-xs font-medium leading-snug text-[#0F172A] line-clamp-6">
          {item.caption?.trim() || "Untitled Draft"}
        </p>
      ) : failed ? (
        <div className="flex h-full flex-col items-center justify-center gap-1 bg-[#F8FAFC] text-[#64748B]">
          <ImageOff className="h-4 w-4" />
          <span className="text-[11px] font-medium">Media unavailable</span>
        </div>
      ) : media.mediaType === "VIDEO" && !media.thumbnailUrl ? (
        <video
          src={media.url}
          muted
          playsInline
          preload="metadata"
          onError={() => setFailed(true)}
          onLoadedMetadata={(event) => {
            if (event.currentTarget.videoWidth > 0 && event.currentTarget.videoWidth < 24) setTiny(true);
          }}
          className="h-full w-full object-cover"
        />
      ) : (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={media.thumbnailUrl || media.url}
          alt={item.caption?.slice(0, 80) || kindLabel(item)}
          onError={() => setFailed(true)}
          onLoad={(event) => {
            if (event.currentTarget.naturalWidth > 0 && event.currentTarget.naturalWidth < 24) setTiny(true);
          }}
          className="h-full w-full object-cover"
        />
      )}
      <span className="absolute left-2 top-2 rounded-md bg-white/95 px-1.5 py-0.5 text-[10px] font-semibold text-[#0F172A]">
        {kindLabel(item)}
      </span>
      {(reel || media?.mediaType === "VIDEO") && (
        <span className="absolute right-2 top-2 rounded-full bg-black/55 p-1 text-white">
          <Play className="h-3 w-3 fill-white" />
        </span>
      )}
      {item.media.length > 1 && (
        <span className="absolute bottom-2 right-2 rounded-md bg-black/55 px-1.5 py-0.5 text-[10px] font-semibold text-white">
          {item.media.length}
        </span>
      )}
    </div>
  );
}

function Engagement({ item }: { item: CreatorPost }) {
  if (item.status === "DRAFT") return null;
  const stats = [
    { label: "Likes", value: item.likeCount, Icon: Heart },
    { label: "Comments", value: item.commentCount, Icon: MessageCircle },
    { label: "Shares", value: item.shareCount, Icon: Share2 },
    { label: "Saves", value: item.saveCount, Icon: Bookmark },
    ...(typeof item.viewCount === "number" ? [{ label: "Views", value: item.viewCount, Icon: Eye }] : []),
  ];
  return (
    <div className="flex flex-wrap items-center gap-2.5 text-[#64748B]">
      {stats.map(({ label, value, Icon }) => (
        <span key={label} className="inline-flex items-center gap-1 text-[11px] font-medium" aria-label={`${value} ${label.toLowerCase()}`}>
          <Icon className="h-3.5 w-3.5" />
          {value}
        </span>
      ))}
    </div>
  );
}

export default function CreatorHubMyContentPage() {
  const push = useToasts((s) => s.push);
  const [items, setItems] = useState<CreatorPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusTab, setStatusTab] = useState<StatusTab>("PUBLISHED");
  const [query, setQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState<TypeFilter>("ALL");
  const [category, setCategory] = useState("ALL");
  const [sort, setSort] = useState<"newest" | "oldest">("newest");
  const [view, setView] = useState<ViewMode>("grid");
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [composerMode, setComposerMode] = useState<"POST" | "REEL" | null>(null);
  const [storyOpen, setStoryOpen] = useState(false);
  const [editing, setEditing] = useState<CreatorPost | null>(null);
  const [menuId, setMenuId] = useState<string | null>(null);
  const [selectedPost, setSelectedPost] = useState<CreatorPost | null>(null);
  const [viewerReels, setViewerReels] = useState<CreatorPost[]>([]);
  const [reelIdx, setReelIdx] = useState<number | null>(null);
  const [pending, setPending] = useState<PendingAction>(null);
  const [acting, setActing] = useState(false);

  useEffect(() => {
    try {
      const saved = sessionStorage.getItem("creator-studio-view");
      if (saved === "grid" || saved === "list") setView(saved);
    } catch {
      // ignore storage errors
    }
  }, []);

  const changeView = (next: ViewMode) => {
    setView(next);
    try {
      sessionStorage.setItem("creator-studio-view", next);
    } catch {
      // ignore storage errors
    }
  };

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api<CreatorPost[]>("/api/creator-hub/my-content?status=ALL");
      setItems(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load your content.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const published = items.filter((item) => item.status === "PUBLISHED" || item.status === "HIDDEN");
  const drafts = items.filter((item) => item.status === "DRAFT");
  const archived = items.filter((item) => item.status === "ARCHIVED");
  const engagement = published.reduce(
    (sum, item) => sum + item.likeCount + item.commentCount + item.shareCount + item.saveCount,
    0,
  );

  const visible = useMemo(() => {
    const source = statusTab === "PUBLISHED" ? published : statusTab === "DRAFT" ? drafts : archived;
    const q = query.trim().toLowerCase();
    return source
      .filter((item) => {
        if (typeFilter === "REELS" && item.kind !== "REEL") return false;
        if (typeFilter === "POSTS" && item.kind === "REEL") return false;
        if (category !== "ALL" && item.category !== category) return false;
        if (!q) return true;
        const hay = `${item.caption} ${item.category} ${(item.hashtags || []).join(" ")}`.toLowerCase();
        return hay.includes(q);
      })
      .sort((a, b) => {
        const delta = new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
        return sort === "newest" ? -delta : delta;
      });
  }, [archived, category, drafts, published, query, sort, statusTab, typeFilter]);

  const categories = Array.from(new Set([...CREATOR_HUB_CATEGORIES, ...items.map((item) => item.category)])).filter(Boolean);

  const openItem = (item: CreatorPost) => {
    if (item.status === "DRAFT") {
      setEditing(item);
      return;
    }
    if (item.kind === "REEL") {
      const reels = visible.filter((entry) => entry.kind === "REEL");
      setViewerReels(reels.length ? reels : [item]);
      setReelIdx(Math.max(0, reels.findIndex((entry) => entry.id === item.id)));
      return;
    }
    setSelectedPost(item);
  };

  const runStatus = async (item: CreatorPost, status: "PUBLISHED" | "ARCHIVED" | "DRAFT") => {
    setActing(true);
    try {
      await api(`/api/creator-hub/posts/${item.id}`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      });
      push(
        status === "ARCHIVED"
          ? "Content archived."
          : status === "PUBLISHED"
            ? item.status === "DRAFT"
              ? "Draft published."
              : "Content restored."
            : "Saved to drafts.",
      );
      setPending(null);
      await load();
    } catch (err) {
      push(err instanceof Error ? err.message : "Update failed.", "err");
    } finally {
      setActing(false);
    }
  };

  const confirmPending = async () => {
    if (!pending || acting) return;
    if (pending.kind === "delete") {
      setActing(true);
      try {
        await api(`/api/creator-hub/posts/${pending.item.id}`, { method: "DELETE" });
        push("Content removed from Creator Hub.");
        setPending(null);
        await load();
      } catch (err) {
        push(err instanceof Error ? err.message : "Delete failed.", "err");
      } finally {
        setActing(false);
      }
      return;
    }
    if (pending.kind === "archive") {
      await runStatus(pending.item, "ARCHIVED");
      return;
    }
    await runStatus(pending.item, "PUBLISHED");
  };

  const copyLink = async (item: CreatorPost) => {
    const url = `${window.location.origin}/dashboard/creator-hub?post=${item.id}`;
    await navigator.clipboard.writeText(url);
    push("Content link copied.");
    setMenuId(null);
  };

  const actionsFor = (item: CreatorPost) => {
    const locked = item.status === "HIDDEN";
    if (item.status === "DRAFT") {
      return [
        { label: "Continue Editing", run: () => setEditing(item) },
        { label: "Publish", run: () => void runStatus(item, "PUBLISHED") },
        { label: "Delete Draft", run: () => setPending({ kind: "delete", item }), danger: true },
      ];
    }
    if (item.status === "ARCHIVED") {
      return [
        { label: "View Content", run: () => openItem(item) },
        { label: "Restore", run: () => setPending({ kind: "restore", item }) },
        { label: "Delete", run: () => setPending({ kind: "delete", item }), danger: true },
      ];
    }
    return [
      { label: "View Content", run: () => openItem(item) },
      ...(locked
        ? []
        : [
            { label: "Edit Content", run: () => setEditing(item) },
            { label: "Archive", run: () => setPending({ kind: "archive", item }) },
          ]),
      { label: "Copy Link", run: () => void copyLink(item) },
      ...(locked ? [] : [{ label: "Delete", run: () => setPending({ kind: "delete", item }), danger: true }]),
    ];
  };

  const menu = (item: CreatorPost) =>
    menuId === item.id ? (
      <div className="absolute right-0 z-30 mt-1 w-48 rounded-xl border border-[#E2E8F0] bg-white p-1.5 shadow-lg max-lg:fixed max-lg:inset-x-3 max-lg:bottom-[calc(4.75rem+env(safe-area-inset-bottom))] max-lg:top-auto max-lg:z-50 max-lg:mt-0 max-lg:w-auto max-lg:rounded-2xl max-lg:p-2">
        {item.status === "HIDDEN" && (
          <p className="px-3 py-2 text-xs text-[#64748B]">
            {item.moderationNote || "This content was restricted by an administrator."}
          </p>
        )}
        {actionsFor(item).map((action) => (
          <button
            key={action.label}
            type="button"
            onClick={() => {
              setMenuId(null);
              action.run();
            }}
            className={`flex h-11 w-full items-center rounded-lg px-3 text-left text-sm font-medium hover:bg-[#F8FAFC] ${
              action.danger ? "text-[#DC2626]" : "text-[#0F172A]"
            }`}
          >
            {action.label}
          </button>
        ))}
      </div>
    ) : null;

  const filters = (
    <>
      <select
        value={typeFilter}
        onChange={(event) => setTypeFilter(event.target.value as TypeFilter)}
        aria-label="Content type"
        className="h-10 min-w-[120px] rounded-xl border border-[#E2E8F0] bg-white px-3 text-xs font-semibold text-[#334155]"
      >
        <option value="ALL">All</option>
        <option value="POSTS">Posts</option>
        <option value="REELS">Reels</option>
      </select>
      <select
        value={category}
        onChange={(event) => setCategory(event.target.value)}
        aria-label="Category"
        className="h-10 min-w-[150px] rounded-xl border border-[#E2E8F0] bg-white px-3 text-xs font-semibold text-[#334155]"
      >
        <option value="ALL">All categories</option>
        {categories.map((item) => (
          <option key={item} value={item}>
            {item}
          </option>
        ))}
      </select>
      <select
        value={sort}
        onChange={(event) => setSort(event.target.value as "newest" | "oldest")}
        aria-label="Sort content"
        className="h-10 rounded-xl border border-[#E2E8F0] bg-white px-3 text-xs font-semibold text-[#334155]"
      >
        <option value="newest">Newest</option>
        <option value="oldest">Oldest</option>
      </select>
    </>
  );

  return (
    <div className="w-full space-y-4">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <span className="mt-0.5 inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#FFF1F2] text-[#F43F5E]">
            <FileText className="h-5 w-5" />
          </span>
          <div>
            <h1 className="text-xl font-bold text-[#0F172A]">My Content</h1>
            <p className="text-xs text-[#64748B] sm:text-sm">Create, manage and organize your content in one place.</p>
          </div>
        </div>
        <div className="relative">
          <button
            type="button"
            onClick={() => setCreateOpen((value) => !value)}
            aria-expanded={createOpen}
            className="inline-flex h-11 items-center gap-2 rounded-xl bg-[#F43F5E] px-4 text-sm font-semibold text-white transition duration-200 hover:bg-[#E11D48] motion-reduce:transition-none"
          >
            <Plus className="h-4 w-4" />
            Create Content
            <ChevronDown className="h-4 w-4" />
          </button>
          {createOpen && (
            <div className="absolute right-0 z-20 mt-1 w-48 rounded-xl border border-[#E2E8F0] bg-white p-1.5 shadow-lg">
              <button type="button" onClick={() => { setCreateOpen(false); setComposerMode("POST"); }} className="flex h-11 w-full items-center gap-2 rounded-lg px-3 text-left text-sm font-medium text-[#0F172A] hover:bg-[#FFF1F2]">
                <FileText className="h-4 w-4 text-[#F43F5E]" /> Create Post
              </button>
              <button type="button" onClick={() => { setCreateOpen(false); setComposerMode("REEL"); }} className="flex h-11 w-full items-center gap-2 rounded-lg px-3 text-left text-sm font-medium text-[#0F172A] hover:bg-[#FFF1F2]">
                <Clapperboard className="h-4 w-4 text-[#F43F5E]" /> Create Reel
              </button>
              <button type="button" onClick={() => { setCreateOpen(false); setStoryOpen(true); }} className="flex h-11 w-full items-center gap-2 rounded-lg px-3 text-left text-sm font-medium text-[#0F172A] hover:bg-[#FFF1F2]">
                <Plus className="h-4 w-4 text-[#F43F5E]" /> Add Story
              </button>
            </div>
          )}
        </div>
      </header>

      <section className="flex overflow-x-auto rounded-xl border border-[#E2E8F0] bg-white">
        {[
          { label: "Published", value: published.filter((item) => item.status === "PUBLISHED").length, tab: "PUBLISHED" as const },
          { label: "Drafts", value: drafts.length, tab: "DRAFT" as const },
          { label: "Archived", value: archived.length, tab: "ARCHIVED" as const },
          { label: "Engagement", value: engagement, tab: null },
        ].map((stat, index) => (
          <button
            key={stat.label}
            type="button"
            disabled={!stat.tab}
            onClick={() => stat.tab && setStatusTab(stat.tab)}
            className={`min-w-[112px] flex-1 px-4 py-3 text-left ${index > 0 ? "border-l border-[#E2E8F0]" : ""} ${stat.tab ? "hover:bg-[#FFF1F2]" : ""}`}
          >
            <span className="block text-lg font-semibold text-[#0F172A]">{stat.value}</span>
            <span className="text-xs text-[#64748B]">{stat.label}</span>
          </button>
        ))}
      </section>

      <div className="flex border-b border-[#E2E8F0]">
        {([
          ["PUBLISHED", "Published", published.filter((item) => item.status === "PUBLISHED").length],
          ["DRAFT", "Drafts", drafts.length],
          ["ARCHIVED", "Archived", archived.length],
        ] as const).map(([id, label, count]) => {
          const active = statusTab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => setStatusTab(id)}
              className={`relative h-11 px-4 text-sm transition duration-200 motion-reduce:transition-none ${
                active ? "font-semibold text-[#F43F5E]" : "font-medium text-[#64748B] hover:text-[#0F172A]"
              }`}
            >
              {label}
              <span className="ml-1.5 text-xs text-[#94A3B8]">{count}</span>
              {active && <span className="absolute inset-x-3 bottom-0 h-0.5 rounded-full bg-[#F43F5E]" />}
            </button>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <label className="relative min-w-[180px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#94A3B8]" />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search captions or hashtags"
            className="h-10 w-full !pl-9 text-sm"
          />
        </label>
        <div className="hidden items-center gap-2 md:flex">{filters}</div>
        <button
          type="button"
          onClick={() => setFiltersOpen(true)}
          className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-white px-3 text-xs font-semibold text-[#334155] md:hidden"
        >
          <SlidersHorizontal className="h-4 w-4" /> Filters
        </button>
        <div className="ml-auto flex rounded-xl border border-[#E2E8F0] bg-white p-0.5">
          <button type="button" aria-label="Grid view" aria-pressed={view === "grid"} onClick={() => changeView("grid")} className={`inline-flex h-9 w-9 items-center justify-center rounded-lg ${view === "grid" ? "bg-[#FFF1F2] text-[#E11D48]" : "text-[#64748B]"}`}>
            <LayoutGrid className="h-4 w-4" />
          </button>
          <button type="button" aria-label="List view" aria-pressed={view === "list"} onClick={() => changeView("list")} className={`inline-flex h-9 w-9 items-center justify-center rounded-lg ${view === "list" ? "bg-[#FFF1F2] text-[#E11D48]" : "text-[#64748B]"}`}>
            <List className="h-4 w-4" />
          </button>
        </div>
      </div>

      {filtersOpen && (
        <div className="fixed inset-0 z-40 flex items-end bg-[#0F172A]/40 md:hidden" onClick={() => setFiltersOpen(false)}>
          <div className="w-full space-y-3 rounded-t-2xl bg-white p-4 pb-[calc(5.25rem+env(safe-area-inset-bottom))]" onClick={(event) => event.stopPropagation()}>
            <p className="text-sm font-semibold text-[#0F172A]">Filters</p>
            <div className="grid gap-2">{filters}</div>
            <button type="button" onClick={() => setFiltersOpen(false)} className="h-11 w-full rounded-xl bg-[#F43F5E] text-sm font-semibold text-white">
              Apply
            </button>
          </div>
        </div>
      )}

      {loading ? (
        <div className={view === "grid" ? "grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4" : "space-y-2"}>
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className={`animate-pulse bg-white ${view === "grid" ? "aspect-square rounded-xl" : "h-20 rounded-xl"}`} />
          ))}
        </div>
      ) : error ? (
        <div className="rounded-xl border border-[#E2E8F0] bg-white px-4 py-10 text-center">
          <p className="text-sm font-semibold text-[#0F172A]">Content could not be loaded</p>
          <p className="mt-1 text-xs text-[#64748B]">{error}</p>
          <button type="button" onClick={() => void load()} className="mt-4 h-11 rounded-xl bg-[#F43F5E] px-4 text-sm font-semibold text-white">
            Retry
          </button>
        </div>
      ) : visible.length === 0 ? (
        <div className="rounded-xl border border-[#E2E8F0] bg-white px-4 py-10 text-center">
          <p className="text-sm font-semibold text-[#0F172A]">
            {query || typeFilter !== "ALL" || category !== "ALL"
              ? "No matching content"
              : statusTab === "DRAFT"
                ? "No drafts yet"
                : statusTab === "ARCHIVED"
                  ? "No archived content"
                  : "No published content"}
          </p>
          <p className="mx-auto mt-1 max-w-sm text-xs text-[#64748B]">
            {query || typeFilter !== "ALL" || category !== "ALL"
              ? "Try a different search or clear the filters."
              : statusTab === "DRAFT"
                ? "Start creating content and save it for later."
                : statusTab === "ARCHIVED"
                  ? "Your archived posts and reels will appear here."
                  : "Publish a post or reel to see it in your studio."}
          </p>
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            {query || typeFilter !== "ALL" || category !== "ALL" ? (
              <button
                type="button"
                onClick={() => {
                  setQuery("");
                  setTypeFilter("ALL");
                  setCategory("ALL");
                }}
                className="h-11 rounded-xl border border-[#FECDD3] bg-white px-4 text-sm font-semibold text-[#E11D48]"
              >
                Clear Filters
              </button>
            ) : statusTab === "ARCHIVED" ? (
              <button type="button" onClick={() => setStatusTab("PUBLISHED")} className="h-11 rounded-xl border border-[#FECDD3] px-4 text-sm font-semibold text-[#E11D48]">
                View Published Content
              </button>
            ) : (
              <>
                <button type="button" onClick={() => setComposerMode("POST")} className="h-11 rounded-xl bg-[#F43F5E] px-4 text-sm font-semibold text-white">
                  {statusTab === "DRAFT" ? "Create Content" : "Create Your First Post"}
                </button>
                {statusTab !== "DRAFT" && (
                  <button type="button" onClick={() => setComposerMode("REEL")} className="h-11 rounded-xl border border-[#FECDD3] px-4 text-sm font-semibold text-[#E11D48]">
                    Create Reel
                  </button>
                )}
              </>
            )}
          </div>
        </div>
      ) : view === "grid" ? (
        <div className="grid grid-cols-1 gap-3 min-[360px]:grid-cols-2 md:grid-cols-3 xl:grid-cols-4">
          {visible.map((item) => (
            <article key={item.id} className={`relative rounded-xl border border-[#E2E8F0] bg-white transition duration-200 hover:border-[#FECDD3] motion-reduce:transition-none ${menuId === item.id ? "z-30" : "z-0"}`}>
              <button type="button" onClick={() => openItem(item)} className="block w-full overflow-hidden rounded-t-xl text-left" aria-label={`Open ${kindLabel(item)}`}>
                <ContentThumb item={item} />
              </button>
              <div className="space-y-1.5 p-3">
                <div className="flex items-start justify-between gap-2">
                  <p className="line-clamp-2 text-sm font-medium text-[#0F172A]">{item.caption?.trim() || "Untitled Draft"}</p>
                  <div className="relative shrink-0">
                    <button type="button" aria-label="More options" onClick={() => setMenuId((id) => (id === item.id ? null : item.id))} className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-[#64748B] hover:bg-[#F8FAFC]">
                      <MoreHorizontal className="h-4 w-4" />
                    </button>
                    {menu(item)}
                  </div>
                </div>
                <p className="text-xs text-[#64748B]">
                  {item.category} · {statusLabel(item)}
                </p>
                <p className="text-[11px] text-[#94A3B8]">
                  {item.status === "DRAFT" ? "Last edited " : ""}
                  {new Date(item.status === "DRAFT" ? item.updatedAt || item.createdAt : item.createdAt).toLocaleDateString("en-IN")}
                </p>
                <Engagement item={item} />
                {item.status === "DRAFT" && (
                  <button type="button" onClick={() => setEditing(item)} className="mt-1 inline-flex h-10 items-center rounded-xl bg-[#F43F5E] px-3 text-xs font-semibold text-white hover:bg-[#E11D48]">
                    Continue Editing
                  </button>
                )}
              </div>
            </article>
          ))}
        </div>
      ) : (
        <div className="rounded-xl border border-[#E2E8F0] bg-white">
          <div className="hidden grid-cols-[88px_minmax(0,1.4fr)_120px_180px_90px_48px] gap-3 border-b border-[#E2E8F0] px-3 py-2 text-[11px] font-semibold uppercase tracking-wide text-[#94A3B8] lg:grid">
            <span>Preview</span>
            <span>Caption</span>
            <span>Date</span>
            <span>Engagement</span>
            <span>Status</span>
            <span />
          </div>
          {visible.map((item) => (
            <article key={item.id} className={`relative flex items-center gap-3 border-b border-[#F1F5F9] px-3 py-2.5 last:border-b-0 lg:grid lg:grid-cols-[88px_minmax(0,1.4fr)_120px_180px_90px_48px] ${menuId === item.id ? "z-30" : "z-0"}`}>
              <button type="button" onClick={() => openItem(item)} className="h-16 w-16 shrink-0 overflow-hidden rounded-lg lg:h-[72px] lg:w-[72px]" aria-label={`Open ${kindLabel(item)}`}>
                <ContentThumb item={item} />
              </button>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-[#0F172A]">{item.caption?.trim() || "Untitled Draft"}</p>
                <p className="text-xs text-[#64748B]">{kindLabel(item)} · {item.category}</p>
                <div className="mt-1 lg:hidden">
                  <Engagement item={item} />
                </div>
              </div>
              <p className="hidden text-xs text-[#64748B] lg:block">{new Date(item.createdAt).toLocaleDateString("en-IN")}</p>
              <div className="hidden lg:block">
                <Engagement item={item} />
              </div>
              <p className="hidden text-xs font-semibold text-[#334155] lg:block">{statusLabel(item)}</p>
              <div className="relative">
                <button type="button" aria-label="More options" onClick={() => setMenuId((id) => (id === item.id ? null : item.id))} className="inline-flex h-11 w-11 items-center justify-center rounded-lg text-[#64748B] hover:bg-[#F8FAFC]">
                  <MoreHorizontal className="h-4 w-4" />
                </button>
                {menu(item)}
              </div>
            </article>
          ))}
        </div>
      )}

      <PostComposer
        hideInlineBar
        externalOpenMode={composerMode}
        onExternalOpenHandled={() => setComposerMode(null)}
        editingPost={editing}
        onEditingHandled={() => setEditing(null)}
        onCreated={() => void load()}
      />

      <StoryCreatorModal open={storyOpen} onClose={() => setStoryOpen(false)} onPublished={() => { setStoryOpen(false); push("Story published."); }} />

      <CommentsDrawer
        open={Boolean(selectedPost)}
        onClose={() => setSelectedPost(null)}
        postId={selectedPost?.id ?? null}
        post={selectedPost}
        onPostChange={(next) => {
          setSelectedPost(next);
          setItems((current) => current.map((item) => (item.id === next.id ? { ...item, ...next } : item)));
        }}
        onPostRemoved={(id) => {
          setSelectedPost(null);
          setItems((current) => current.filter((item) => item.id !== id));
        }}
      />

      <ReelViewerModal
        reels={viewerReels}
        activeIdx={reelIdx}
        onChangeIdx={setReelIdx}
        onClose={() => setReelIdx(null)}
        onUpdateReel={(id, updater) => {
          setViewerReels((current) => current.map((reel) => (reel.id === id ? updater(reel) : reel)));
          setItems((current) => current.map((reel) => (reel.id === id ? updater(reel) : reel)));
        }}
      />

      <ConfirmDialog
        open={Boolean(pending)}
        title={pending?.kind === "delete" ? "Delete content?" : pending?.kind === "archive" ? "Archive content?" : "Restore content?"}
        description={
          pending?.kind === "delete"
            ? `“${pending.item.caption?.trim().slice(0, 80) || "Untitled"}” will be removed from Creator Hub. This cannot be undone from your studio.`
            : pending?.kind === "archive"
              ? "Archived content is removed from your profile, feed, and reels until you restore it."
              : "Restored content returns with its original audience. Private posts stay private."
        }
        confirmLabel={pending?.kind === "delete" ? "Delete Content" : pending?.kind === "archive" ? "Archive Content" : "Restore"}
        destructive={pending?.kind === "delete"}
        loading={acting}
        onCancel={() => !acting && setPending(null)}
        onConfirm={() => void confirmPending()}
      />
    </div>
  );
}

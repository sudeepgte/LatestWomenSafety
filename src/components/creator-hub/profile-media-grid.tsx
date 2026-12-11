"use client";

import { useState } from "react";
import Link from "next/link";
import { Bookmark, Clapperboard, Grid3X3, Heart, ImageOff, Layers, MessageCircle, Play } from "lucide-react";
import type { CreatorPost } from "./types";

type TabId = "posts" | "reels" | "saved";
type SavedFilter = "all" | "posts" | "reels";

function TextTile({ caption }: { caption: string }) {
  return (
    <div className="flex h-full w-full items-center justify-center bg-[#FFF1F2] p-2 sm:p-3">
      <p className="line-clamp-6 text-center text-[11px] font-medium leading-snug text-[#0F172A] sm:text-xs">
        {caption.trim() || "Text post"}
      </p>
    </div>
  );
}

function MediaTile({ item, reel }: { item: CreatorPost; reel: boolean }) {
  const media = item.media[0];
  const [failed, setFailed] = useState(false);
  const [tiny, setTiny] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const preview = media?.thumbnailUrl || (media && media.mediaType !== "VIDEO" ? media.url : null);

  const noteTiny = (event: { currentTarget: HTMLImageElement | HTMLVideoElement }) => {
    const el = event.currentTarget;
    const width = el instanceof HTMLVideoElement ? el.videoWidth : el.naturalWidth;
    const height = el instanceof HTMLVideoElement ? el.videoHeight : el.naturalHeight;
    if (width > 0 && height > 0 && (width < 24 || height < 24)) setTiny(true);
  };

  if (!media || tiny) {
    return <TextTile caption={item.caption || ""} />;
  }

  if (!failed && media.mediaType === "VIDEO" && !media.thumbnailUrl) {
    return (
      <video
        key={attempt}
        src={media.url}
        muted
        playsInline
        preload="metadata"
        onLoadedMetadata={noteTiny}
        onError={() => setFailed(true)}
        className="h-full w-full object-cover"
      />
    );
  }

  if (failed || !preview) {
    return (
      <div className="flex h-full w-full flex-col items-center justify-center gap-1 bg-[#F8FAFC] px-2 text-center">
        <ImageOff className="h-4 w-4 text-[#94A3B8]" />
        <span className="text-[10px] font-medium text-[#64748B]">Media unavailable</span>
        <button
          type="button"
          onClick={(event) => {
            event.stopPropagation();
            setFailed(false);
            setAttempt((value) => value + 1);
          }}
          className="text-[10px] font-semibold text-[#E11D48]"
        >
          Retry
        </button>
      </div>
    );
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      key={`${preview}-${attempt}`}
      src={attempt ? `${preview}${preview.includes("?") ? "&" : "?"}retry=${attempt}` : preview}
      alt={item.caption?.slice(0, 80) || (reel ? "Reel" : "Post")}
      onLoad={noteTiny}
      onError={() => setFailed(true)}
      className="h-full w-full object-cover transition duration-200 group-hover:scale-[1.03] motion-reduce:transition-none motion-reduce:group-hover:scale-100"
    />
  );
}

export function ProfileMediaGrid({
  tab,
  onTabChange,
  posts,
  reels,
  saved,
  isOwner,
  savedFilter,
  onSavedFilter,
  onOpenItem,
}: {
  tab: TabId;
  onTabChange: (tab: TabId) => void;
  posts: CreatorPost[];
  reels: CreatorPost[];
  saved: CreatorPost[];
  isOwner: boolean;
  savedFilter: SavedFilter;
  onSavedFilter: (filter: SavedFilter) => void;
  onOpenItem: (item: CreatorPost) => void;
}) {
  const filteredSaved = saved.filter((item) => {
    if (savedFilter === "posts") return item.kind !== "REEL";
    if (savedFilter === "reels") return item.kind === "REEL";
    return true;
  });
  const items = tab === "posts" ? posts : tab === "reels" ? reels : filteredSaved;
  const reelLayout = tab === "reels" || (tab === "saved" && savedFilter === "reels");

  const tabs: Array<{ id: TabId; label: string; Icon: typeof Grid3X3 }> = [
    { id: "posts", label: "Posts", Icon: Grid3X3 },
    { id: "reels", label: "Reels", Icon: Clapperboard },
    ...(isOwner ? [{ id: "saved" as const, label: "Saved", Icon: Bookmark }] : []),
  ];

  return (
    <section className="-mx-3 sm:-mx-5 lg:mx-0">
      <div className="flex border-b border-[#E2E8F0]">
        {tabs.map(({ id, label, Icon }) => {
          const active = tab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => onTabChange(id)}
              className={`relative inline-flex h-12 flex-1 items-center justify-center gap-2 text-xs font-semibold transition duration-200 motion-reduce:transition-none sm:text-sm ${
                active ? "text-[#0F172A]" : "text-[#64748B] hover:text-[#0F172A]"
              }`}
            >
              <Icon className={`h-4 w-4 ${active ? "text-[#F43F5E]" : ""}`} />
              <span className={active ? "font-semibold" : "font-medium"}>{label}</span>
              <span className={`absolute bottom-0 left-6 right-6 h-0.5 origin-center rounded-full bg-[#F43F5E] transition-transform duration-200 motion-reduce:transition-none ${active ? "scale-x-100" : "scale-x-0"}`} />
            </button>
          );
        })}
      </div>

      {tab === "saved" && isOwner && (
        <div className="flex gap-2 px-3 py-3 sm:px-0">
          {(
            [
              ["all", "All"],
              ["posts", "Posts"],
              ["reels", "Reels"],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => onSavedFilter(id)}
              className={`h-9 rounded-full px-3 text-xs font-semibold transition ${
                savedFilter === id ? "bg-[#FFF1F2] text-[#E11D48]" : "bg-white text-[#64748B] hover:bg-[#F8FAFC]"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      )}

      {items.length === 0 ? (
        <div className="px-4 py-14 text-center">
          <p className="text-sm font-semibold text-[#0F172A]">
            {tab === "posts" ? "No posts yet" : tab === "reels" ? "No reels yet" : "Nothing saved yet"}
          </p>
          <p className="mx-auto mt-1 max-w-xs text-xs text-[#64748B]">
            {tab === "posts"
              ? isOwner
                ? "Share a photo or a note with the community."
                : "This member has not published a post."
              : tab === "reels"
                ? isOwner
                  ? "Record a short reel when you are ready."
                  : "This member has not published a reel."
                : "Posts and reels you save will appear here."}
          </p>
          {isOwner && (
            <Link
              href={tab === "reels" ? "/dashboard/creator-hub/reels" : tab === "saved" ? "/dashboard/creator-hub/explore" : "/dashboard/creator-hub"}
              className="mt-4 inline-flex h-11 items-center rounded-xl bg-[#F43F5E] px-4 text-sm font-semibold text-white hover:bg-[#E11D48]"
            >
              {tab === "posts" ? "Create Post" : tab === "reels" ? "Create Reel" : "Discover Content"}
            </Link>
          )}
        </div>
      ) : (
        <div className={`grid grid-cols-3 gap-1 ${reelLayout ? "lg:grid-cols-4" : ""}`}>
          {items.map((item) => {
            const reel = item.kind === "REEL" || reelLayout;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onOpenItem(item)}
                className={`group relative overflow-hidden bg-[#F8FAFC] text-left ${reel ? "aspect-[9/16]" : "aspect-square"}`}
              >
                <MediaTile item={item} reel={reel} />
                {(item.media.length > 1 || item.kind === "REEL" || item.media[0]?.mediaType === "VIDEO") && (
                  <span className="absolute right-1.5 top-1.5 text-white drop-shadow">
                    {item.kind === "REEL" || item.media[0]?.mediaType === "VIDEO" ? (
                      <Play className="h-4 w-4 fill-white" />
                    ) : (
                      <Layers className="h-4 w-4" />
                    )}
                  </span>
                )}
                {reel && typeof item.viewCount === "number" && (
                  <span className="absolute bottom-1.5 left-1.5 inline-flex items-center gap-1 text-[11px] font-semibold text-white drop-shadow">
                    <Play className="h-3 w-3 fill-white" /> {item.viewCount}
                  </span>
                )}
                <div className="pointer-events-none absolute inset-0 hidden items-center justify-center gap-4 bg-black/40 text-xs font-bold text-white opacity-0 transition duration-200 group-hover:opacity-100 motion-reduce:transition-none md:flex">
                  <span className="inline-flex items-center gap-1">
                    <Heart className="h-4 w-4 fill-white" /> {item.likeCount}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <MessageCircle className="h-4 w-4 fill-white" /> {item.commentCount}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
}

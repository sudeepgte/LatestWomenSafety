"use client";

import { useCallback, useEffect, useState } from "react";
import {
  CircleDot,
  Clock,
  Eye,
  Heart,
  Play,
  Plus,
  Sparkles,
  Trash2,
  Users,
} from "lucide-react";
import { api } from "@/lib/api-client";
import { useToasts } from "@/components/ui/toast";
import { CreatorAvatar, formatRelativeTime } from "@/components/creator-hub/avatar";
import { StoryStrip } from "@/components/creator-hub/story-strip";
import { StoryViewerModal } from "@/components/creator-hub/story-viewer-modal";
import { formatRemainingTime, StoryStickersLayer, StoryTextDisplay } from "@/components/creator-hub/story-themes";
import type { StoryGroup } from "@/components/creator-hub/types";

const AUDIENCE_LABELS: Record<string, string> = {
  FOLLOWERS: "Followers",
  COMMUNITY: "Community",
  ONLY_ME: "Only Me",
};

export default function CreatorHubStoriesPage() {
  const push = useToasts((s) => s.push);
  const [groups, setGroups] = useState<StoryGroup[]>([]);
  const [myProfile, setMyProfile] = useState<{ displayName: string; avatarUrl: string | null } | null>(
    null,
  );
  const [loading, setLoading] = useState(true);
  const [creatorOpen, setCreatorOpen] = useState(false);

  // Direct preview / management viewer state
  const [viewerGroupIdx, setViewerGroupIdx] = useState<number | null>(null);
  const [viewerStoryIdx, setViewerStoryIdx] = useState(0);
  const [openViewersOnLaunch, setOpenViewersOnLaunch] = useState(false);

  const loadStories = useCallback(async () => {
    setLoading(true);
    try {
      const [storiesRes, profileRes] = await Promise.allSettled([
        api<StoryGroup[]>("/api/creator-hub/stories"),
        api<{ profile: { displayName: string; avatarUrl: string | null } }>(
          "/api/creator-hub/profiles/me",
        ),
      ]);
      if (storiesRes.status === "fulfilled") setGroups(storiesRes.value);
      if (profileRes.status === "fulfilled") setMyProfile(profileRes.value.profile);
    } catch (err) {
      push(err instanceof Error ? err.message : "Failed to load stories.", "err");
    } finally {
      setLoading(false);
    }
  }, [push]);

  useEffect(() => {
    void loadStories();
  }, [loadStories]);

  const myGroupIdx = groups.findIndex((g) => g.stories.some((s) => s.isOwner));
  const myStories = myGroupIdx >= 0 ? groups[myGroupIdx].stories : [];

  async function deleteStoryDirect(storyId: string) {
    try {
      await api(`/api/creator-hub/stories/${storyId}`, { method: "DELETE" });
      push("Story deleted.", "ok");
      void loadStories();
    } catch (err) {
      push(err instanceof Error ? err.message : "Failed to delete story.", "err");
    }
  }

  return (
    <div className="w-full space-y-6">
      {/* Compact Premium Stories Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FFF1F2] text-[#F43F5E] border border-[#FECDD3]">
            <CircleDot className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-[26px] sm:text-[30px] font-bold tracking-tight text-[#0F172A] leading-tight">
              Stories
            </h1>
            <p className="mt-0.5 text-sm text-[#64748B]">
              Share your moments. Express yourself. Connect with your community.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          {myStories.length > 0 && (
            <button
              type="button"
              onClick={() => {
                document.getElementById("my-stories-section")?.scrollIntoView({ behavior: "smooth" });
              }}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-white px-3.5 text-xs font-semibold text-[#334155] hover:border-[#FECDD3] hover:text-[#E11D48] transition"
            >
              <Sparkles className="h-3.5 w-3.5 text-[#F43F5E]" />
              My Stories ({myStories.length})
            </button>
          )}
          <button
            type="button"
            onClick={() => setCreatorOpen(true)}
            className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#F43F5E] px-4 text-xs font-semibold text-white hover:bg-[#E11D48] transition shadow-xs"
          >
            <Plus className="h-4 w-4" />
            Create Story
          </button>
        </div>
      </div>

      {loading ? (
        <div className="space-y-5">
          <div className="h-28 animate-pulse rounded-2xl border border-[#E2E8F0] bg-white" />
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6 gap-4">
            {Array.from({ length: 6 }).map((_, i) => (
              <div
                key={i}
                className="aspect-[9/16] animate-pulse rounded-2xl border border-[#E2E8F0] bg-white"
              />
            ))}
          </div>
        </div>
      ) : (
        <>
          <StoryStrip
            groups={groups}
            myAvatarUrl={myProfile?.avatarUrl}
            myDisplayName={myProfile?.displayName}
            onRefresh={() => void loadStories()}
            externalCreatorOpen={creatorOpen}
            onExternalCreatorClose={() => setCreatorOpen(false)}
          />

          {/* Active Stories Collection */}
          {groups.length > 0 ? (
            <section className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-semibold text-[#0F172A]">Active Stories</h2>
                <span className="text-xs text-[#64748B]">
                  {groups.reduce((acc, g) => acc + g.stories.length, 0)} active in last 24h
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6 gap-4">
                {groups.map((grp, grpIdx) => {
                  const firstUnseenIdx = grp.stories.findIndex((s) => !s.seen);
                  const previewIdx = firstUnseenIdx >= 0 ? firstUnseenIdx : 0;
                  const preview = grp.stories[previewIdx];
                  if (!preview) return null;

                  return (
                    <button
                      key={grp.author.id}
                      type="button"
                      onClick={() => {
                        setOpenViewersOnLaunch(false);
                        setViewerGroupIdx(grpIdx);
                        setViewerStoryIdx(previewIdx);
                      }}
                      className="group relative aspect-[9/16] w-full overflow-hidden rounded-2xl border border-[#E2E8F0] bg-[#0F172A] text-left shadow-xs transition hover:-translate-y-0.5 hover:border-[#FECDD3] hover:shadow-md"
                    >
                      {/* Story Visual */}
                      {preview.mediaType === "TEXT" ? (
                        <StoryTextDisplay
                          text={preview.textContent}
                          bgTheme={preview.bgTheme}
                          styleMetadata={preview.styleMetadata}
                          compact
                        />
                      ) : preview.mediaType === "VIDEO" && preview.mediaUrl ? (
                        <div className="relative h-full w-full bg-[#0F172A]">
                          <video
                            src={preview.mediaUrl}
                            muted
                            playsInline
                            preload="metadata"
                            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                          />
                          <span className="absolute right-2.5 top-2.5 flex h-7 w-7 items-center justify-center rounded-full bg-black/55 text-white backdrop-blur-xs">
                            <Play className="h-3.5 w-3.5 fill-white" />
                          </span>
                        </div>
                      ) : preview.mediaUrl ? (
                        <img
                          src={preview.mediaUrl}
                          alt={preview.caption || grp.author.displayName}
                          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                        />
                      ) : null}

                      {/* Stickers (non-interactive preview) */}
                      <StoryStickersLayer
                        stickers={preview.styleMetadata?.stickers}
                        interactive={false}
                      />

                      {/* Top Author Overlay */}
                      <div className="absolute inset-x-0 top-0 z-10 bg-gradient-to-b from-black/70 via-black/30 to-transparent p-3">
                        <div className="flex items-center gap-2">
                          <div
                            className={`rounded-full p-[2px] ${
                              grp.hasUnseen
                                ? "bg-gradient-to-tr from-[#F43F5E] to-[#FB7185]"
                                : "bg-white/60"
                            }`}
                          >
                            <CreatorAvatar
                              src={grp.author.avatarUrl}
                              name={grp.author.displayName}
                              size="xs"
                              className="border-0"
                            />
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-xs font-semibold text-white">
                              {grp.author.displayName}
                            </p>
                            <p className="text-[10px] text-white/75">
                              {formatRelativeTime(preview.createdAt)}
                              {grp.stories.length > 1 ? ` · ${grp.stories.length} stories` : ""}
                            </p>
                          </div>
                        </div>
                      </div>

                      {/* Bottom Caption Overlay */}
                      {preview.caption && (
                        <div className="absolute inset-x-0 bottom-0 z-10 bg-gradient-to-t from-black/80 via-black/40 to-transparent p-3 pt-6">
                          <p className="line-clamp-2 text-[11px] leading-snug text-white/95">
                            {preview.caption}
                          </p>
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>
            </section>
          ) : (
            <div className="rounded-2xl border border-[#E2E8F0] bg-white p-10 text-center space-y-3 shadow-xs">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#FFF1F2] text-[#F43F5E] border border-[#FECDD3]">
                <CircleDot className="h-6 w-6" />
              </div>
              <div className="space-y-1">
                <p className="text-base font-bold text-[#0F172A]">No active stories right now</p>
                <p className="text-xs text-[#64748B] max-w-md mx-auto">
                  Share a 24-hour text reflection, photo, or short video with your followers or the community.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCreatorOpen(true)}
                className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#F43F5E] px-4 text-xs font-semibold text-white hover:bg-[#E11D48] transition"
              >
                <Plus className="h-4 w-4" /> Create Story
              </button>
            </div>
          )}

          {/* My Stories Management Section */}
          {myStories.length > 0 && myGroupIdx >= 0 && (
            <section
              id="my-stories-section"
              className="rounded-2xl border border-[#E2E8F0] bg-white p-5 space-y-4 shadow-xs"
            >
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-base font-semibold text-[#0F172A]">My Active Stories</h2>
                  <p className="text-xs text-[#64748B]">
                    Track views, reactions, and remaining 24-hour visibility.
                  </p>
                </div>
                <span className="rounded-full bg-[#FFF1F2] border border-[#FECDD3] px-2.5 py-1 text-xs font-semibold text-[#E11D48]">
                  {myStories.length} active
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
                {myStories.map((st, idx) => (
                  <div
                    key={st.id}
                    className="flex items-center gap-3.5 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC]/70 p-3 hover:border-[#FECDD3] transition"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setOpenViewersOnLaunch(false);
                        setViewerGroupIdx(myGroupIdx);
                        setViewerStoryIdx(idx);
                      }}
                      className="relative h-20 w-14 shrink-0 overflow-hidden rounded-xl border border-[#E2E8F0] bg-[#0F172A]"
                    >
                      {st.mediaType === "TEXT" ? (
                        <StoryTextDisplay
                          text={st.textContent}
                          bgTheme={st.bgTheme}
                          styleMetadata={st.styleMetadata}
                          compact
                        />
                      ) : st.mediaType === "VIDEO" && st.mediaUrl ? (
                        <video src={st.mediaUrl} muted className="h-full w-full object-cover" />
                      ) : st.mediaUrl ? (
                        <img
                          src={st.mediaUrl}
                          alt={st.caption || "My story"}
                          className="h-full w-full object-cover"
                        />
                      ) : null}
                    </button>

                    <div className="min-w-0 flex-1 space-y-1.5">
                      <p className="truncate text-xs font-semibold text-[#0F172A]">
                        {st.caption || st.textContent || `${st.mediaType} Story`}
                      </p>
                      <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#64748B]">
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3 w-3 text-[#F43F5E]" />
                          {formatRemainingTime(st.expiresAt)}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Users className="h-3 w-3" />
                          {AUDIENCE_LABELS[st.audience] ?? st.audience}
                        </span>
                      </div>
                      <div className="flex items-center gap-3 text-[11px] font-semibold text-[#334155]">
                        <span className="inline-flex items-center gap-1">
                          <Eye className="h-3.5 w-3.5 text-[#64748B]" /> {st.viewsCount ?? 0} views
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Heart className="h-3.5 w-3.5 text-[#F43F5E]" /> {st.reactionsCount ?? 0} reactions
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-col gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setOpenViewersOnLaunch(true);
                          setViewerGroupIdx(myGroupIdx);
                          setViewerStoryIdx(idx);
                        }}
                        className="rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#334155] hover:border-[#FECDD3] hover:text-[#E11D48] transition"
                      >
                        Viewers
                      </button>
                      <button
                        type="button"
                        onClick={() => void deleteStoryDirect(st.id)}
                        aria-label="Delete story"
                        className="inline-flex items-center justify-center gap-1 rounded-lg border border-[#FECDD3] bg-[#FFF1F2] px-2.5 py-1 text-[11px] font-semibold text-[#E11D48] hover:bg-[#FFE4E6] transition"
                      >
                        <Trash2 className="h-3 w-3" /> Delete
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}
        </>
      )}

      <StoryViewerModal
        groups={groups}
        viewerGroupIdx={viewerGroupIdx}
        storyIdx={viewerStoryIdx}
        onChangeGroup={setViewerGroupIdx}
        onChangeStory={setViewerStoryIdx}
        onClose={() => {
          setViewerGroupIdx(null);
          setOpenViewersOnLaunch(false);
        }}
        onRefresh={() => void loadStories()}
        initialOpenViewers={openViewersOnLaunch}
      />
    </div>
  );
}

"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
import { CreatorAvatar } from "@/components/creator-hub/avatar";
import { StoryCreatorModal } from "@/components/creator-hub/story-creator-modal";
import { StoryViewerModal } from "@/components/creator-hub/story-viewer-modal";
import type { StoryGroup } from "@/components/creator-hub/types";

export function StoryStrip({
  groups,
  myAvatarUrl,
  myDisplayName,
  onRefresh,
  externalCreatorOpen,
  onExternalCreatorClose,
}: {
  groups: StoryGroup[];
  myAvatarUrl?: string | null;
  myDisplayName?: string;
  onRefresh: () => void;
  externalCreatorOpen?: boolean;
  onExternalCreatorClose?: () => void;
}) {
  const [creatorOpen, setCreatorOpen] = useState(false);
  const [viewerGroupIdx, setViewerGroupIdx] = useState<number | null>(null);
  const [storyIdx, setStoryIdx] = useState(0);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);
  const stripRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (externalCreatorOpen) {
      setCreatorOpen(true);
    }
  }, [externalCreatorOpen]);

  function closeCreator() {
    setCreatorOpen(false);
    onExternalCreatorClose?.();
  }

  function updateScrollState() {
    const el = stripRef.current;
    if (!el) return;
    setCanScrollLeft(el.scrollLeft > 4);
    setCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
  }

  useEffect(() => {
    updateScrollState();
    const el = stripRef.current;
    if (!el) return;
    const ro = new ResizeObserver(updateScrollState);
    ro.observe(el);
    return () => ro.disconnect();
  }, [groups]);

  function scrollStrip(dir: "left" | "right") {
    const el = stripRef.current;
    if (!el) return;
    el.scrollBy({ left: dir === "left" ? -260 : 260, behavior: "smooth" });
  }

  const myGroupIdx = groups.findIndex((g) => g.stories.some((s) => s.isOwner));

  return (
    <>
      <div className="relative rounded-2xl border border-[#E2E8F0] bg-white px-4 py-3.5 shadow-xs">
        {canScrollLeft && (
          <button
            type="button"
            onClick={() => scrollStrip("left")}
            aria-label="Scroll stories left"
            className="hidden sm:flex absolute left-2 top-1/2 z-10 -translate-y-1/2 h-8 w-8 items-center justify-center rounded-full border border-[#E2E8F0] bg-white/95 text-[#334155] shadow-md hover:border-[#FECDD3] hover:text-[#E11D48] transition"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
        )}
        {canScrollRight && (
          <button
            type="button"
            onClick={() => scrollStrip("right")}
            aria-label="Scroll stories right"
            className="hidden sm:flex absolute right-2 top-1/2 z-10 -translate-y-1/2 h-8 w-8 items-center justify-center rounded-full border border-[#E2E8F0] bg-white/95 text-[#334155] shadow-md hover:border-[#FECDD3] hover:text-[#E11D48] transition"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        )}

        <div
          ref={stripRef}
          onScroll={updateScrollState}
          className="flex items-center gap-4 overflow-x-auto pb-0.5 scrollbar-none"
        >
          {/* Your Story tile */}
          <div className="flex w-[72px] sm:w-[78px] shrink-0 flex-col items-center gap-1.5 text-center">
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  if (myGroupIdx >= 0) {
                    setViewerGroupIdx(myGroupIdx);
                    setStoryIdx(0);
                  } else {
                    setCreatorOpen(true);
                  }
                }}
                className="group relative flex items-center justify-center rounded-full p-[2.5px] bg-gradient-to-tr from-[#FECDD3] via-[#F43F5E]/40 to-[#FFE4E6] transition hover:scale-105"
                aria-label={myGroupIdx >= 0 ? "View your story" : "Your Story"}
              >
                <div className="rounded-full bg-white p-[2px]">
                  <CreatorAvatar
                    src={myAvatarUrl}
                    name={myDisplayName || "You"}
                    size="xl"
                    className="h-14 w-14 sm:h-16 sm:w-16 border-0"
                  />
                </div>
              </button>
              <button
                type="button"
                onClick={() => setCreatorOpen(true)}
                aria-label="Create new story"
                className="absolute -bottom-0.5 -right-0.5 flex h-6 w-6 items-center justify-center rounded-full border-2 border-white bg-[#F43F5E] text-white shadow-sm hover:bg-[#E11D48] transition"
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
            </div>
            <span className="w-full truncate text-[11px] font-semibold text-[#0F172A]">
              Your Story
            </span>
          </div>

          {groups.map((grp, idx) => {
            const count = grp.stories.length;
            const ringStyle =
              count > 1 && grp.hasUnseen
                ? {
                    background: `repeating-conic-gradient(#F43F5E 0deg ${Math.max(
                      20,
                      Math.floor(360 / count) - 10,
                    )}deg, transparent ${Math.max(
                      20,
                      Math.floor(360 / count) - 10,
                    )}deg ${Math.floor(360 / count)}deg)`,
                  }
                : undefined;

            return (
              <button
                key={grp.author.id}
                type="button"
                onClick={() => {
                  setViewerGroupIdx(idx);
                  setStoryIdx(0);
                }}
                className="flex w-[72px] sm:w-[78px] shrink-0 flex-col items-center gap-1.5 text-center group"
              >
                <div
                  style={ringStyle}
                  className={`rounded-full p-[2.5px] transition group-hover:scale-105 ${
                    ringStyle
                      ? ""
                      : grp.hasUnseen
                        ? "bg-gradient-to-tr from-[#F43F5E] via-[#FB7185] to-[#BE123C]"
                        : "bg-[#CBD5E1]"
                  }`}
                >
                  <div className="rounded-full bg-white p-[2px]">
                    <CreatorAvatar
                      src={grp.author.avatarUrl}
                      name={grp.author.displayName}
                      size="xl"
                      className="h-14 w-14 sm:h-16 sm:w-16 border-0"
                    />
                  </div>
                </div>
                <span
                  className={`w-full truncate text-[11px] ${
                    grp.hasUnseen ? "font-semibold text-[#0F172A]" : "font-normal text-[#64748B]"
                  }`}
                >
                  {grp.author.displayName}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <StoryCreatorModal
        open={creatorOpen}
        onClose={closeCreator}
        onPublished={onRefresh}
        myDisplayName={myDisplayName}
        myAvatarUrl={myAvatarUrl}
      />

      <StoryViewerModal
        groups={groups}
        viewerGroupIdx={viewerGroupIdx}
        storyIdx={storyIdx}
        onChangeGroup={setViewerGroupIdx}
        onChangeStory={setStoryIdx}
        onClose={() => setViewerGroupIdx(null)}
        onRefresh={onRefresh}
      />
    </>
  );
}

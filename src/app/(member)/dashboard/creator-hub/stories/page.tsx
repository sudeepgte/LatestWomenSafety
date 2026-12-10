"use client";

import { useCallback, useEffect, useState } from "react";
import { CircleDot } from "lucide-react";
import { api } from "@/lib/api-client";
import { useToasts } from "@/components/ui/toast";
import { StoryStrip } from "@/components/creator-hub/story-strip";
import type { StoryGroup } from "@/components/creator-hub/types";

export default function CreatorHubStoriesPage() {
  const push = useToasts((s) => s.push);
  const [groups, setGroups] = useState<StoryGroup[]>([]);
  const [myProfile, setMyProfile] = useState<{ displayName: string; avatarUrl: string | null } | null>(null);
  const [loading, setLoading] = useState(true);

  const loadStories = useCallback(async () => {
    setLoading(true);
    try {
      const [storiesRes, profileRes] = await Promise.allSettled([
        api<StoryGroup[]>("/api/creator-hub/stories"),
        api<{ profile: { displayName: string; avatarUrl: string | null } }>("/api/creator-hub/profiles/me"),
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

  return (
    <div className="mx-auto w-full max-w-3xl space-y-5">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold text-[#0F172A]">Stories</h1>
        <p className="text-xs text-[#64748B]">
          Share moments, safety tips, and daily reflections that expire automatically after 24 hours.
        </p>
      </div>

      {loading ? (
        <div className="h-24 animate-pulse rounded-2xl border border-[#E2E8F0] bg-white" />
      ) : (
        <>
          <StoryStrip
            groups={groups}
            myAvatarUrl={myProfile?.avatarUrl}
            myDisplayName={myProfile?.displayName}
            onRefresh={() => void loadStories()}
          />
          {groups.length === 0 && (
            <div className="rounded-2xl border border-[#E2E8F0] bg-white p-10 text-center space-y-2">
              <CircleDot className="mx-auto h-8 w-8 text-[#F43F5E]" />
              <p className="text-sm font-bold text-[#0F172A]">No active stories right now</p>
              <p className="text-xs text-[#64748B]">
                Tap &ldquo;Your Story&rdquo; above to share a 24-hour update.
              </p>
            </div>
          )}
        </>
      )}
    </div>
  );
}

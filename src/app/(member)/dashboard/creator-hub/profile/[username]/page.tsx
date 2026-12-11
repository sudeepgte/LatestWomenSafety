"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  Ban,
  Camera,
  Check,
  Flag,
  Link2,
  Lock,
  MessageSquare,
  MoreHorizontal,
  Settings,
  Share2,
  UserPlus,
  VolumeX,
} from "lucide-react";
import { api } from "@/lib/api-client";
import { useToasts } from "@/components/ui/toast";
import { CreatorAvatar } from "@/components/creator-hub/avatar";
import { ConnectionsModal } from "@/components/creator-hub/social-modals";
import { CommentsDrawer } from "@/components/creator-hub/comments-drawer";
import { ReelViewerModal } from "@/components/creator-hub/reel-viewer-modal";
import { ReportModal } from "@/components/creator-hub/report-modal";
import { EditProfileModal } from "@/components/creator-hub/edit-profile-modal";
import { ProfileMediaGrid } from "@/components/creator-hub/profile-media-grid";
import { StoryViewerModal } from "@/components/creator-hub/story-viewer-modal";
import type { CreatorPost, StoryGroup } from "@/components/creator-hub/types";

type Profile = {
  userId: string;
  username: string;
  displayName: string;
  bio: string | null;
  interests: string[];
  avatarUrl: string | null;
  coverUrl: string | null;
  isPrivate: boolean;
  followersCount: number;
  followingCount: number;
  postCount: number;
  reelCount: number;
  hasActiveStory: boolean;
  isMuted: boolean;
  isOwner: boolean;
  followState: "SELF" | "FOLLOWING" | "REQUESTED" | "FOLLOW_BACK" | "FOLLOW";
  canViewContent: boolean;
  canMessage: boolean;
};

type ProfileResponse = {
  profile: Profile;
  posts: CreatorPost[];
  reels: CreatorPost[];
};

function statLabel(count: number, singular: string, plural: string) {
  return `${count} ${count === 1 ? singular : plural}`;
}

function ProfileStats({
  profile,
  onOpen,
  stacked,
}: {
  profile: Profile;
  onOpen: (tab: "followers" | "following") => void;
  stacked?: boolean;
}) {
  const items = [
    { key: "posts", value: profile.postCount, label: statLabel(profile.postCount, "Post", "Posts"), action: null },
    {
      key: "followers",
      value: profile.followersCount,
      label: statLabel(profile.followersCount, "Follower", "Followers"),
      action: "followers" as const,
    },
    {
      key: "following",
      value: profile.followingCount,
      label: statLabel(profile.followingCount, "Following", "Following"),
      action: "following" as const,
    },
  ];

  return (
    <div className={stacked ? "flex flex-1 items-center justify-around" : "flex flex-wrap items-center gap-x-8 gap-y-2"}>
      {items.map((item) => {
        const body = stacked ? (
          <>
            <span className="block text-lg font-semibold leading-none text-[#0F172A]">{item.value}</span>
            <span className="mt-1 block text-xs text-[#64748B]">{item.label.replace(/^\d+\s/, "")}</span>
          </>
        ) : (
          <span className="text-sm text-[#64748B]">
            <strong className="text-lg font-semibold text-[#0F172A]">{item.value}</strong> {item.label.replace(/^\d+\s/, "")}
          </span>
        );
        if (!item.action || !profile.canViewContent) {
          return (
            <div key={item.key} className={stacked ? "min-w-[64px] text-center" : ""}>
              {body}
            </div>
          );
        }
        return (
          <button
            key={item.key}
            type="button"
            onClick={() => onOpen(item.action!)}
            className={`rounded-xl transition duration-200 hover:text-[#E11D48] motion-reduce:transition-none ${
              stacked ? "min-h-11 min-w-[72px] px-1 text-center" : "min-h-11 px-1"
            }`}
          >
            {body}
          </button>
        );
      })}
    </div>
  );
}

export default function CreatorHubProfilePage() {
  const { username } = useParams<{ username: string }>();
  const router = useRouter();
  const push = useToasts((s) => s.push);
  const [data, setData] = useState<ProfileResponse | null>(null);
  const [savedPosts, setSavedPosts] = useState<CreatorPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<"posts" | "reels" | "saved">("posts");
  const [savedFilter, setSavedFilter] = useState<"all" | "posts" | "reels">("all");
  const [connModalTab, setConnModalTab] = useState<"followers" | "following" | null>(null);
  const [selectedPost, setSelectedPost] = useState<CreatorPost | null>(null);
  const [viewerReels, setViewerReels] = useState<CreatorPost[]>([]);
  const [activeReelIdx, setActiveReelIdx] = useState<number | null>(null);
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [storyGroups, setStoryGroups] = useState<StoryGroup[]>([]);
  const [storyGroupIdx, setStoryGroupIdx] = useState<number | null>(null);
  const [storyIdx, setStoryIdx] = useState(0);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api<ProfileResponse>(`/api/creator-hub/profiles/${username}`);
      setData(res);
      if (res.profile.isOwner) {
        const savedRes = await api<{ items: Array<{ post: CreatorPost }> }>("/api/creator-hub/saved");
        setSavedPosts(savedRes.items.map((item) => item.post).filter((post) => post.status !== "REMOVED"));
      } else {
        setSavedPosts([]);
        setTab((current) => (current === "saved" ? "posts" : current));
      }
    } catch (err) {
      push(err instanceof Error ? err.message : "Failed to load profile.", "err");
    } finally {
      setLoading(false);
    }
  }, [username, push]);

  useEffect(() => {
    void load();
  }, [load]);

  const profileUrl = () =>
    data ? `${window.location.origin}/dashboard/creator-hub/profile/${data.profile.username}` : "";

  const copyProfileLink = async () => {
    if (!data) return;
    await navigator.clipboard.writeText(profileUrl());
    push("Profile link copied.");
    setMoreMenuOpen(false);
  };

  const shareProfile = async () => {
    if (!data) return;
    const url = profileUrl();
    setMoreMenuOpen(false);
    if (navigator.share) {
      try {
        await navigator.share({ title: data.profile.displayName, url });
        return;
      } catch {
        return;
      }
    }
    await navigator.clipboard.writeText(url);
    push("Profile link copied.");
  };

  const handleFollowAction = async () => {
    if (!data) return;
    const { userId, followState } = data.profile;
    try {
      if (followState === "FOLLOW" || followState === "FOLLOW_BACK") {
        await api(`/api/creator-hub/follow/${userId}`, { method: "POST" });
        push(data.profile.isPrivate ? "Follow request sent." : "You are now following this member.");
      } else if (followState === "REQUESTED") {
        await api(`/api/creator-hub/follow/${userId}/cancel`, { method: "POST" });
        push("Follow request cancelled.");
      } else if (followState === "FOLLOWING") {
        await api(`/api/creator-hub/follow/${userId}`, { method: "DELETE" });
        push("Unfollowed member.");
      }
      await load();
    } catch (err) {
      push(err instanceof Error ? err.message : "Follow action failed.", "err");
    }
  };

  const startMessage = async () => {
    if (!data) return;
    try {
      const conv = await api<{ id: string }>("/api/creator-hub/conversations/direct", {
        method: "POST",
        body: JSON.stringify({ targetUserId: data.profile.userId }),
      });
      router.push(`/dashboard/creator-hub/messages?c=${conv.id}`);
    } catch (err) {
      push(err instanceof Error ? err.message : "Cannot message this member.", "err");
    }
  };

  const blockMember = async () => {
    if (!data) return;
    setMoreMenuOpen(false);
    if (!window.confirm(`Block @${data.profile.username}?`)) return;
    try {
      await api(`/api/creator-hub/safety/block/${data.profile.userId}`, { method: "POST" });
      push("Member blocked.");
      router.push("/dashboard/creator-hub");
    } catch (err) {
      push(err instanceof Error ? err.message : "Failed to block member.", "err");
    }
  };

  const toggleMute = async () => {
    if (!data) return;
    setMoreMenuOpen(false);
    try {
      await api(`/api/creator-hub/safety/mute/${data.profile.userId}`, {
        method: data.profile.isMuted ? "DELETE" : "POST",
      });
      push(data.profile.isMuted ? "Member unmuted." : "Member muted.");
      await load();
    } catch (err) {
      push(err instanceof Error ? err.message : "Could not update mute.", "err");
    }
  };

  const openStory = async () => {
    if (!data?.profile.hasActiveStory) return;
    try {
      const groups = await api<StoryGroup[]>("/api/creator-hub/stories");
      const idx = groups.findIndex(
        (group) => group.author.id === data.profile.userId || group.author.username === data.profile.username,
      );
      if (idx >= 0) {
        setStoryGroups(groups);
        setStoryIdx(0);
        setStoryGroupIdx(idx);
        return;
      }
    } catch {
      // Fall through to the stories page.
    }
    router.push("/dashboard/creator-hub/stories");
  };

  const openItem = (item: CreatorPost) => {
    if (!data) return;
    if (item.kind === "REEL") {
      const source =
        tab === "reels"
          ? data.reels
          : savedPosts.filter((post) => post.kind === "REEL" && (savedFilter === "all" || savedFilter === "reels"));
      const index = source.findIndex((post) => post.id === item.id);
      setViewerReels(source.length ? source : [item]);
      setActiveReelIdx(index >= 0 ? index : 0);
      return;
    }
    setSelectedPost(item);
  };

  const replacePost = (next: CreatorPost) => {
    setSelectedPost(next);
    setData((prev) =>
      prev
        ? {
            ...prev,
            posts: prev.posts.map((post) => (post.id === next.id ? next : post)),
            reels: prev.reels.map((post) => (post.id === next.id ? next : post)),
          }
        : prev,
    );
    setSavedPosts((current) => current.map((post) => (post.id === next.id ? next : post)));
  };

  const removePost = (id: string) => {
    setSelectedPost(null);
    setData((prev) =>
      prev
        ? {
            ...prev,
            posts: prev.posts.filter((post) => post.id !== id),
            reels: prev.reels.filter((post) => post.id !== id),
            profile: {
              ...prev.profile,
              postCount: prev.posts.some((post) => post.id === id)
                ? Math.max(0, prev.profile.postCount - 1)
                : prev.profile.postCount,
              reelCount: prev.reels.some((post) => post.id === id)
                ? Math.max(0, prev.profile.reelCount - 1)
                : prev.profile.reelCount,
            },
          }
        : prev,
    );
    setSavedPosts((current) => current.filter((post) => post.id !== id));
  };

  if (loading && !data) {
    return (
      <div className="mx-auto w-full max-w-[935px] space-y-6">
        <div className="flex items-center gap-6">
          <div className="h-[84px] w-[84px] animate-pulse rounded-full bg-white sm:h-[104px] sm:w-[104px] lg:h-32 lg:w-32" />
          <div className="flex-1 space-y-3">
            <div className="h-6 w-40 animate-pulse rounded-lg bg-white" />
            <div className="h-4 w-64 animate-pulse rounded-lg bg-white" />
          </div>
        </div>
        <div className="grid grid-cols-3 gap-1">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <div key={n} className="aspect-square animate-pulse bg-white" />
          ))}
        </div>
      </div>
    );
  }

  if (!data) return null;
  const { profile, posts, reels } = data;

  const avatar = (
    <div className="relative shrink-0">
      <button
        type="button"
        onClick={() => void openStory()}
        disabled={!profile.hasActiveStory}
        aria-label={profile.hasActiveStory ? "View story" : "Profile photo"}
        className={`rounded-full ${profile.hasActiveStory ? "ring-2 ring-[#F43F5E] ring-offset-2 ring-offset-[#F8FAFC]" : ""}`}
      >
        <CreatorAvatar src={profile.avatarUrl} name={profile.displayName} size="profile" />
      </button>
      {profile.isOwner && (
        <button
          type="button"
          onClick={() => setEditOpen(true)}
          aria-label="Change profile photo"
          className="absolute bottom-0 right-0 inline-flex h-8 w-8 items-center justify-center rounded-full border border-[#E2E8F0] bg-white text-[#0F172A] shadow-sm transition hover:text-[#E11D48]"
        >
          <Camera className="h-3.5 w-3.5" />
        </button>
      )}
    </div>
  );

  const ownerActions = (
    <>
      <button
        type="button"
        onClick={() => setEditOpen(true)}
        className="inline-flex h-11 items-center justify-center rounded-xl bg-[#F43F5E] px-4 text-sm font-semibold text-white transition duration-200 hover:bg-[#E11D48] motion-reduce:transition-none"
      >
        Edit Profile
      </button>
      <button
        type="button"
        onClick={() => void shareProfile()}
        className="inline-flex h-11 items-center justify-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-white px-4 text-sm font-semibold text-[#0F172A] hover:bg-[#F8FAFC]"
      >
        <Share2 className="h-4 w-4" /> Share Profile
      </button>
      <Link
        href="/dashboard/creator-hub/settings"
        aria-label="Privacy and safety settings"
        className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-[#E2E8F0] bg-white text-[#0F172A] hover:bg-[#F8FAFC]"
      >
        <Settings className="h-4 w-4" />
      </Link>
    </>
  );

  const visitorActions = (
    <>
      <button
        type="button"
        onClick={() => void handleFollowAction()}
        className={`inline-flex h-11 items-center justify-center gap-1.5 rounded-xl px-4 text-sm font-semibold transition duration-200 motion-reduce:transition-none ${
          profile.followState === "FOLLOWING" || profile.followState === "REQUESTED"
            ? "border border-[#E2E8F0] bg-white text-[#0F172A] hover:bg-[#F8FAFC]"
            : "bg-[#F43F5E] text-white hover:bg-[#E11D48]"
        }`}
      >
        {profile.followState === "FOLLOWING" ? (
          <>
            <Check className="h-4 w-4" /> Following
          </>
        ) : profile.followState === "REQUESTED" ? (
          "Requested"
        ) : profile.followState === "FOLLOW_BACK" ? (
          <>
            <UserPlus className="h-4 w-4" /> Follow Back
          </>
        ) : (
          <>
            <UserPlus className="h-4 w-4" /> Follow
          </>
        )}
      </button>
      {profile.canMessage && (
        <button
          type="button"
          onClick={() => void startMessage()}
          className="inline-flex h-11 items-center justify-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-white px-4 text-sm font-semibold text-[#0F172A] hover:bg-[#F8FAFC]"
        >
          <MessageSquare className="h-4 w-4" /> Message
        </button>
      )}
      <div className="relative">
        <button
          type="button"
          onClick={() => setMoreMenuOpen((value) => !value)}
          aria-label="Profile options"
          aria-expanded={moreMenuOpen}
          className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-[#E2E8F0] bg-white text-[#64748B] hover:bg-[#F8FAFC]"
        >
          <MoreHorizontal className="h-4 w-4" />
        </button>
        {moreMenuOpen && (
          <div className="absolute right-0 top-full z-20 mt-1 w-48 rounded-xl border border-[#E2E8F0] bg-white p-1.5 text-sm shadow-lg">
            <button type="button" onClick={() => void shareProfile()} className="flex h-11 w-full items-center gap-2 rounded-lg px-3 text-left font-medium text-[#0F172A] hover:bg-[#F8FAFC]">
              <Share2 className="h-4 w-4 text-[#64748B]" /> Share Profile
            </button>
            <button type="button" onClick={() => void copyProfileLink()} className="flex h-11 w-full items-center gap-2 rounded-lg px-3 text-left font-medium text-[#0F172A] hover:bg-[#F8FAFC]">
              <Link2 className="h-4 w-4 text-[#64748B]" /> Copy Profile Link
            </button>
            <button type="button" onClick={() => void toggleMute()} className="flex h-11 w-full items-center gap-2 rounded-lg px-3 text-left font-medium text-[#0F172A] hover:bg-[#F8FAFC]">
              <VolumeX className="h-4 w-4 text-[#64748B]" /> {profile.isMuted ? "Unmute" : "Mute"}
            </button>
            <button type="button" onClick={() => void blockMember()} className="flex h-11 w-full items-center gap-2 rounded-lg px-3 text-left font-medium text-red-600 hover:bg-red-50">
              <Ban className="h-4 w-4" /> Block
            </button>
            <button
              type="button"
              onClick={() => {
                setMoreMenuOpen(false);
                setReportOpen(true);
              }}
              className="flex h-11 w-full items-center gap-2 rounded-lg px-3 text-left font-medium text-[#0F172A] hover:bg-[#F8FAFC]"
            >
              <Flag className="h-4 w-4 text-[#64748B]" /> Report
            </button>
          </div>
        )}
      </div>
    </>
  );

  const bioBlock = (
    <div className="space-y-2">
      <p className="text-sm font-semibold text-[#0F172A]">{profile.displayName}</p>
      {profile.bio ? (
        <p className="max-w-xl whitespace-pre-line text-sm leading-relaxed text-[#334155]">{profile.bio}</p>
      ) : profile.isOwner ? (
        <button type="button" onClick={() => setEditOpen(true)} className="text-sm font-medium text-[#64748B] hover:text-[#E11D48]">
          Tell the community a little about yourself...
        </button>
      ) : null}
      {profile.interests.length > 0 && (
        <div className="flex flex-wrap gap-1.5 pt-1">
          {profile.interests.map((tag) => (
            <span key={tag} className="rounded-full bg-[#FFF1F2] px-2.5 py-1 text-xs font-medium text-[#E11D48]">
              {tag}
            </span>
          ))}
        </div>
      )}
    </div>
  );

  return (
    <div className="mx-auto w-full max-w-[935px]">
      <section className="lg:hidden">
        <div className="mb-3 flex items-center justify-between gap-3">
          <h1 className="min-w-0 break-all text-lg font-semibold text-[#0F172A]">
            {profile.username}
            {profile.isPrivate && <Lock className="ml-1.5 inline h-3.5 w-3.5 text-[#64748B]" aria-label="Private account" />}
          </h1>
          {profile.isOwner && (
            <Link href="/dashboard/creator-hub/settings" aria-label="Privacy and safety settings" className="inline-flex h-11 w-11 items-center justify-center rounded-xl text-[#0F172A]">
              <Settings className="h-5 w-5" />
            </Link>
          )}
        </div>
        <div className="flex items-center gap-4">
          {avatar}
          <ProfileStats profile={profile} stacked onOpen={setConnModalTab} />
        </div>
        <div className="mt-4">{bioBlock}</div>
        <div className="mt-4 flex flex-wrap gap-2">
          {profile.isOwner ? (
            <>
              <button type="button" onClick={() => setEditOpen(true)} className="inline-flex h-11 flex-1 items-center justify-center rounded-xl bg-[#F43F5E] px-4 text-sm font-semibold text-white hover:bg-[#E11D48]">
                Edit Profile
              </button>
              <button type="button" onClick={() => void shareProfile()} className="inline-flex h-11 flex-1 items-center justify-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-white px-4 text-sm font-semibold text-[#0F172A]">
                <Share2 className="h-4 w-4" /> Share Profile
              </button>
            </>
          ) : (
            visitorActions
          )}
        </div>
      </section>

      <section className="hidden lg:block">
        <div className="flex items-start gap-10">
          {avatar}
          <div className="min-w-0 flex-1 pt-2">
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="min-w-0 break-all text-[22px] font-semibold leading-tight text-[#0F172A]">{profile.username}</h1>
              {profile.isPrivate && <Lock className="h-4 w-4 shrink-0 text-[#64748B]" aria-label="Private account" />}
              <div className="flex flex-wrap items-center gap-2">{profile.isOwner ? ownerActions : visitorActions}</div>
            </div>
            <div className="mt-4">
              <ProfileStats profile={profile} onOpen={setConnModalTab} />
            </div>
            <div className="mt-4">{bioBlock}</div>
          </div>
        </div>
      </section>

      <div className="mt-6">
        {!profile.canViewContent ? (
          <div className="border-t border-[#E2E8F0] px-4 py-16 text-center">
            <Lock className="mx-auto h-10 w-10 text-[#0F172A]" />
            <h2 className="mt-3 text-base font-semibold text-[#0F172A]">Private Account</h2>
            <p className="mx-auto mt-1 max-w-xs text-sm text-[#64748B]">
              Follow this account to see their posts and reels once the request is accepted.
            </p>
          </div>
        ) : (
          <ProfileMediaGrid
            tab={tab}
            onTabChange={setTab}
            posts={posts}
            reels={reels}
            saved={savedPosts}
            isOwner={profile.isOwner}
            savedFilter={savedFilter}
            onSavedFilter={setSavedFilter}
            onOpenItem={openItem}
          />
        )}
      </div>

      <EditProfileModal
        open={editOpen}
        profile={profile}
        onClose={() => setEditOpen(false)}
        onSaved={(updated) => {
          setEditOpen(false);
          router.refresh();
          if (username !== "me" && updated.username !== username) {
            router.replace(`/dashboard/creator-hub/profile/${updated.username}`);
          } else {
            void load();
          }
        }}
      />

      <ConnectionsModal
        open={connModalTab !== null}
        onClose={() => setConnModalTab(null)}
        targetUserId={profile.userId}
        initialTab={connModalTab ?? "followers"}
        isOwner={profile.isOwner}
        onChanged={() => void load()}
      />

      <CommentsDrawer
        open={Boolean(selectedPost)}
        onClose={() => setSelectedPost(null)}
        postId={selectedPost?.id ?? null}
        post={selectedPost}
        onPostChange={replacePost}
        onPostRemoved={removePost}
      />

      <ReelViewerModal
        reels={viewerReels}
        activeIdx={activeReelIdx}
        onChangeIdx={setActiveReelIdx}
        onClose={() => setActiveReelIdx(null)}
        onUpdateReel={(id, updater) => {
          setViewerReels((current) => current.map((reel) => (reel.id === id ? updater(reel) : reel)));
          setData((prev) =>
            prev ? { ...prev, reels: prev.reels.map((reel) => (reel.id === id ? updater(reel) : reel)) } : prev,
          );
        }}
      />

      <StoryViewerModal
        groups={storyGroups}
        viewerGroupIdx={storyGroupIdx}
        storyIdx={storyIdx}
        onChangeGroup={(idx) => {
          setStoryGroupIdx(idx);
          setStoryIdx(0);
        }}
        onChangeStory={setStoryIdx}
        onClose={() => setStoryGroupIdx(null)}
        onRefresh={() => void openStory()}
      />

      <ReportModal
        open={reportOpen}
        onClose={() => setReportOpen(false)}
        targetType="MEMBER"
        targetId={profile.userId}
        title="Report Member"
      />
    </div>
  );
}

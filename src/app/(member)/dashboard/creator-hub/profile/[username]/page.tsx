"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  Ban,
  Bookmark,
  Check,
  Clapperboard,
  Flag,
  Grid3X3,
  Heart,
  Layers,
  Lock,
  MessageCircle,
  MessageSquare,
  MoreHorizontal,
  Settings,
  UserPlus,
  X,
} from "lucide-react";
import { api } from "@/lib/api-client";
import { useToasts } from "@/components/ui/toast";
import { CreatorAvatar } from "@/components/creator-hub/avatar";
import { ConnectionsModal } from "@/components/creator-hub/social-modals";
import { CommentsDrawer } from "@/components/creator-hub/comments-drawer";
import { ReelViewerModal } from "@/components/creator-hub/reel-viewer-modal";
import { ReportModal } from "@/components/creator-hub/report-modal";
import type { CreatorPost } from "@/components/creator-hub/types";

type ProfileResponse = {
  profile: {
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
    isOwner: boolean;
    followState: "SELF" | "FOLLOWING" | "REQUESTED" | "FOLLOW_BACK" | "FOLLOW";
    canViewContent: boolean;
    canMessage: boolean;
  };
  posts: CreatorPost[];
  reels: CreatorPost[];
};

export default function CreatorHubProfilePage() {
  const { username } = useParams<{ username: string }>();
  const router = useRouter();
  const push = useToasts((s) => s.push);
  const [data, setData] = useState<ProfileResponse | null>(null);
  const [savedPosts, setSavedPosts] = useState<CreatorPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<"posts" | "reels" | "saved">("posts");
  const [connModalTab, setConnModalTab] = useState<"followers" | "following" | null>(null);
  const [selectedPost, setSelectedPost] = useState<CreatorPost | null>(null);
  const [activeReelIdx, setActiveReelIdx] = useState<number | null>(null);
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);

  // Edit Profile Modal
  const [editOpen, setEditOpen] = useState(false);
  const [editUsername, setEditUsername] = useState("");
  const [editDisplayName, setEditDisplayName] = useState("");
  const [editBio, setEditBio] = useState("");
  const [editInterests, setEditInterests] = useState("");
  const [savingProfile, setSavingProfile] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api<ProfileResponse>(`/api/creator-hub/profiles/${username}`);
      setData(res);
      setEditUsername(res.profile.username);
      setEditDisplayName(res.profile.displayName);
      setEditBio(res.profile.bio || "");
      setEditInterests(res.profile.interests.join(", "));
      if (res.profile.isOwner) {
        const savedRes = await api<{ items: Array<{ post: CreatorPost }> }>("/api/creator-hub/saved");
        setSavedPosts(savedRes.items.map((i) => i.post));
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

  const handleFollowAction = async () => {
    if (!data) return;
    const { userId, followState } = data.profile;
    try {
      if (followState === "FOLLOW" || followState === "FOLLOW_BACK") {
        await api(`/api/creator-hub/follow/${userId}`, { method: "POST" });
        push("Follow request sent.");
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
    if (!window.confirm(`Block @${data.profile.username}?`)) return;
    try {
      await api(`/api/creator-hub/safety/block/${data.profile.userId}`, { method: "POST" });
      push("Member blocked.");
      router.push("/dashboard/creator-hub");
    } catch (err) {
      push(err instanceof Error ? err.message : "Failed to block member.", "err");
    }
  };

  const saveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const updated = await api<{ username: string }>("/api/creator-hub/profiles/me", {
        method: "PATCH",
        body: JSON.stringify({
          username: editUsername.trim().toLowerCase(),
          displayName: editDisplayName.trim(),
          bio: editBio.trim() || null,
          interests: editInterests
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean),
        }),
      });
      push("Profile updated.");
      setEditOpen(false);
      if (username !== "me" && updated.username !== username) {
        router.replace(`/dashboard/creator-hub/profile/${updated.username}`);
      } else {
        await load();
      }
    } catch (err) {
      push(err instanceof Error ? err.message : "Failed to update profile.", "err");
    } finally {
      setSavingProfile(false);
    }
  };

  if (loading) {
    return (
      <div className="mx-auto w-full max-w-4xl space-y-6">
        <div className="h-44 animate-pulse rounded-2xl border border-[#E2E8F0] bg-white" />
        <div className="grid grid-cols-3 gap-3">
          {[1, 2, 3].map((n) => (
            <div key={n} className="aspect-square animate-pulse rounded-xl bg-white border border-[#E2E8F0]" />
          ))}
        </div>
      </div>
    );
  }

  if (!data) return null;

  const { profile, posts, reels } = data;
  const gridItems = tab === "posts" ? posts : tab === "reels" ? reels : savedPosts;

  return (
    <div className="mx-auto w-full max-w-4xl space-y-6">
      {/* Instagram-Style Profile Header */}
      <section className="rounded-2xl border border-[#E2E8F0] bg-white px-5 py-6 sm:px-8 sm:py-7">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:gap-10">
          <div className="flex items-center gap-4 sm:block shrink-0">
            <CreatorAvatar
              src={profile.avatarUrl}
              name={profile.displayName}
              size="2xl"
              className="border-2 border-[#FFE4E6]"
            />
            {/* Mobile Name Summary */}
            <div className="sm:hidden min-w-0">
              <div className="flex items-center gap-1.5">
                <h1 className="text-lg font-bold text-[#0F172A] truncate">@{profile.username}</h1>
                {profile.isPrivate && <Lock className="h-3.5 w-3.5 text-[#64748B]" />}
              </div>
              <p className="text-sm font-semibold text-[#334155] truncate">{profile.displayName}</p>
            </div>
          </div>

          <div className="min-w-0 flex-1 space-y-4">
            {/* Top Row: Username + Actions */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="hidden sm:flex items-center gap-2 min-w-0">
                <h1 className="text-xl font-bold text-[#0F172A] truncate">@{profile.username}</h1>
                {profile.isPrivate && (
                  <Lock className="h-4 w-4 text-[#64748B] shrink-0" aria-label="Private account" />
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {profile.isOwner ? (
                  <>
                    <button
                      type="button"
                      onClick={() => setEditOpen(true)}
                      className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] px-4 text-xs font-semibold text-[#0F172A] hover:border-[#FECDD3] hover:bg-[#FFF1F2] hover:text-[#E11D48] transition"
                    >
                      Edit Profile
                    </button>
                    <Link
                      href="/dashboard/creator-hub/settings"
                      aria-label="Privacy and safety settings"
                      className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[#E2E8F0] bg-white text-[#0F172A] hover:bg-[#F8FAFC] transition"
                    >
                      <Settings className="h-4 w-4" />
                    </Link>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => void handleFollowAction()}
                      className={`inline-flex h-9 items-center gap-1.5 rounded-xl px-4 text-xs font-semibold transition ${
                        profile.followState === "FOLLOWING" || profile.followState === "REQUESTED"
                          ? "border border-[#E2E8F0] bg-[#F8FAFC] text-[#0F172A] hover:bg-[#F1F5F9]"
                          : "bg-[#F43F5E] text-white hover:bg-[#E11D48]"
                      }`}
                    >
                      {profile.followState === "FOLLOWING" ? (
                        <>
                          <Check className="h-3.5 w-3.5" /> Following
                        </>
                      ) : profile.followState === "REQUESTED" ? (
                        "Requested"
                      ) : profile.followState === "FOLLOW_BACK" ? (
                        <>
                          <UserPlus className="h-3.5 w-3.5" /> Follow Back
                        </>
                      ) : (
                        <>
                          <UserPlus className="h-3.5 w-3.5" /> Follow
                        </>
                      )}
                    </button>

                    {profile.canMessage && (
                      <button
                        type="button"
                        onClick={() => void startMessage()}
                        className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-white px-4 text-xs font-semibold text-[#0F172A] hover:bg-[#F8FAFC]"
                      >
                        <MessageSquare className="h-3.5 w-3.5" /> Message
                      </button>
                    )}

                    <div className="relative">
                      <button
                        type="button"
                        onClick={() => setMoreMenuOpen((v) => !v)}
                        aria-label="Profile options"
                        className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[#E2E8F0] bg-white text-[#64748B] hover:bg-[#F8FAFC]"
                      >
                        <MoreHorizontal className="h-4 w-4" />
                      </button>
                      {moreMenuOpen && (
                        <div className="absolute right-0 top-full mt-1 w-40 rounded-xl border border-[#E2E8F0] bg-white p-1.5 shadow-lg z-20 text-xs">
                          <button
                            type="button"
                            onClick={() => {
                              setMoreMenuOpen(false);
                              setReportOpen(true);
                            }}
                            className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left font-medium text-[#0F172A] hover:bg-[#F8FAFC]"
                          >
                            <Flag className="h-3.5 w-3.5 text-[#64748B]" /> Report
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setMoreMenuOpen(false);
                              void blockMember();
                            }}
                            className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left font-medium text-red-600 hover:bg-red-50"
                          >
                            <Ban className="h-3.5 w-3.5" /> Block
                          </button>
                        </div>
                      )}
                    </div>
                  </>
                )}
              </div>
            </div>

            {/* Horizontal Stats Row */}
            <div className="flex flex-wrap items-center gap-6 sm:gap-8 text-sm border-y sm:border-y-0 border-[#F1F5F9] py-2.5 sm:py-0">
              <span>
                <strong className="font-bold text-[#0F172A]">{profile.postCount}</strong>{" "}
                <span className="text-[#64748B]">Posts</span>
              </span>
              <button
                type="button"
                onClick={() => profile.canViewContent && setConnModalTab("followers")}
                className="hover:text-[#E11D48] transition"
              >
                <strong className="font-bold text-[#0F172A]">{profile.followersCount}</strong>{" "}
                <span className="text-[#64748B]">Followers</span>
              </button>
              <button
                type="button"
                onClick={() => profile.canViewContent && setConnModalTab("following")}
                className="hover:text-[#E11D48] transition"
              >
                <strong className="font-bold text-[#0F172A]">{profile.followingCount}</strong>{" "}
                <span className="text-[#64748B]">Following</span>
              </button>
            </div>

            {/* Display Name, Bio & Interests */}
            <div className="space-y-1.5">
              <p className="hidden sm:block text-sm font-bold text-[#0F172A]">{profile.displayName}</p>
              {profile.bio ? (
                <p className="text-sm text-[#334155] max-w-xl whitespace-pre-line leading-relaxed">
                  {profile.bio}
                </p>
              ) : profile.isOwner ? (
                <button
                  type="button"
                  onClick={() => setEditOpen(true)}
                  className="text-xs font-medium text-[#64748B] hover:text-[#E11D48]"
                >
                  + Add a bio to introduce yourself to the community
                </button>
              ) : null}

              {profile.interests.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {profile.interests.map((tag) => (
                    <span
                      key={tag}
                      className="rounded-md bg-[#FFF1F2] px-2 py-0.5 text-[11px] font-medium text-[#E11D48]"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Content Grid Tabs: Posts | Reels | Saved (Owner Only) */}
      {!profile.canViewContent ? (
        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-10 text-center space-y-2">
          <Lock className="mx-auto h-8 w-8 text-[#F43F5E]" />
          <h2 className="text-sm font-bold text-[#0F172A]">This Account is Private</h2>
          <p className="text-xs text-[#64748B] max-w-xs mx-auto">
            Follow @{profile.username} to view their posts and reels once your request is accepted.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex justify-center border-b border-[#E2E8F0]">
            {(
              [
                { id: "posts", label: "Posts", count: posts.length, Icon: Grid3X3 },
                { id: "reels", label: "Reels", count: reels.length, Icon: Clapperboard },
                ...(profile.isOwner
                  ? ([{ id: "saved", label: "Saved", count: savedPosts.length, Icon: Bookmark }] as const)
                  : []),
              ] as const
            ).map(({ id, label, count, Icon }) => {
              const active = tab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setTab(id)}
                  className={`relative inline-flex h-11 items-center gap-2 px-6 text-xs font-semibold transition ${
                    active ? "text-[#0F172A]" : "text-[#64748B] hover:text-[#0F172A]"
                  }`}
                >
                  <Icon className={`h-4 w-4 ${active ? "text-[#F43F5E]" : ""}`} />
                  <span>
                    {label} ({count})
                  </span>
                  {active && (
                    <span className="absolute bottom-0 left-3 right-3 h-0.5 rounded-full bg-[#F43F5E]" />
                  )}
                </button>
              );
            })}
          </div>

          {gridItems.length === 0 ? (
            <div className="rounded-2xl border border-[#E2E8F0] bg-white p-10 text-center text-sm text-[#64748B]">
              No {tab} yet.
            </div>
          ) : (
            <div className="grid grid-cols-3 gap-1.5 sm:gap-3">
              {gridItems.map((item, idx) => {
                const firstMedia = item.media[0];
                const isReel = item.kind === "REEL";
                const isMulti = item.media.length > 1;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      if (tab === "reels") setActiveReelIdx(idx);
                      else setSelectedPost(item);
                    }}
                    className="group relative aspect-square overflow-hidden rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] text-left"
                  >
                    {firstMedia ? (
                      firstMedia.mediaType === "VIDEO" ? (
                        <video
                          src={firstMedia.url}
                          muted
                          preload="metadata"
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <img
                          src={firstMedia.url}
                          alt={item.caption.slice(0, 40) || "Post"}
                          className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                        />
                      )
                    ) : (
                      <div className="flex h-full w-full flex-col justify-between bg-white p-3">
                        <span className="text-[10px] font-semibold text-[#E11D48] truncate">
                          {item.category}
                        </span>
                        <p className="text-xs font-medium text-[#0F172A] line-clamp-4">
                          {item.caption}
                        </p>
                        <span className="text-[10px] text-[#94A3B8]">Text post</span>
                      </div>
                    )}

                    {(isReel || isMulti) && (
                      <span className="absolute right-2 top-2 rounded-md bg-black/55 p-1 text-white">
                        {isReel ? <Clapperboard className="h-3.5 w-3.5" /> : <Layers className="h-3.5 w-3.5" />}
                      </span>
                    )}

                    <div className="absolute inset-0 flex items-center justify-center gap-4 bg-black/45 opacity-0 group-hover:opacity-100 transition text-xs font-bold text-white">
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
        </div>
      )}

      {/* Edit Profile Modal */}
      {editOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#0F172A]/60 p-0 sm:p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label="Edit Creator Profile"
        >
          <div className="w-full sm:max-w-md rounded-t-2xl sm:rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-xl space-y-4">
            <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-3">
              <h2 className="text-base font-bold text-[#0F172A]">Edit Profile</h2>
              <button
                type="button"
                onClick={() => setEditOpen(false)}
                aria-label="Close edit profile"
                className="rounded-lg p-1 text-[#64748B] hover:bg-[#F8FAFC]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex items-center gap-3.5 rounded-xl bg-[#F8FAFC] p-3 border border-[#E2E8F0]">
              <CreatorAvatar src={profile.avatarUrl} name={profile.displayName} size="lg" />
              <div className="min-w-0 flex-1">
                <p className="text-xs font-bold text-[#0F172A] truncate">{profile.displayName}</p>
                <Link
                  href="/profile"
                  className="text-xs font-semibold text-[#E11D48] hover:underline"
                >
                  Change profile photo →
                </Link>
              </div>
            </div>

            <form onSubmit={saveProfile} className="space-y-3">
              <div>
                <label className="text-xs font-semibold text-[#0F172A]">Display Name</label>
                <input
                  type="text"
                  required
                  value={editDisplayName}
                  onChange={(e) => setEditDisplayName(e.target.value)}
                  className="mt-1 min-h-[40px] text-sm"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-[#0F172A]">Username</label>
                <input
                  type="text"
                  required
                  value={editUsername}
                  onChange={(e) => setEditUsername(e.target.value)}
                  className="mt-1 min-h-[40px] text-sm"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-[#0F172A]">Bio</label>
                <textarea
                  value={editBio}
                  onChange={(e) => setEditBio(e.target.value)}
                  rows={3}
                  placeholder="Tell the community about yourself..."
                  className="mt-1 text-sm"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-[#0F172A]">
                  Interests (comma-separated)
                </label>
                <input
                  type="text"
                  value={editInterests}
                  onChange={(e) => setEditInterests(e.target.value)}
                  placeholder="Self Defense, Wellness, Career"
                  className="mt-1 min-h-[40px] text-sm"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditOpen(false)}
                  className="h-9 rounded-xl border border-[#E2E8F0] px-4 text-xs font-semibold text-[#0F172A]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingProfile}
                  className="h-9 rounded-xl bg-[#F43F5E] px-5 text-xs font-semibold text-white hover:bg-[#E11D48] disabled:opacity-50"
                >
                  {savingProfile ? "Saving..." : "Save Changes"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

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
      />

      <ReelViewerModal
        reels={reels}
        activeIdx={activeReelIdx}
        onChangeIdx={setActiveReelIdx}
        onClose={() => setActiveReelIdx(null)}
        onUpdateReel={(id, updater) =>
          setData((prev) =>
            prev ? { ...prev, reels: prev.reels.map((r) => (r.id === id ? updater(r) : r)) } : prev,
          )
        }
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

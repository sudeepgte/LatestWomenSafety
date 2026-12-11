"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import {
  Archive,
  Ban,
  Bookmark,
  Check,
  ChevronLeft,
  ChevronRight,
  EyeOff,
  Flag,
  Heart,
  Maximize2,
  MessageCircle,
  MoreHorizontal,
  Pencil,
  Send,
  Share2,
  Trash2,
  UserMinus,
  X,
} from "lucide-react";
import { api } from "@/lib/api-client";
import { useToasts } from "@/components/ui/toast";
import { CreatorAvatar, formatRelativeTime } from "./avatar";
import { EmojiPicker, insertAtCursor } from "./emoji-picker";
import type { CreatorPost } from "./types";
import { CommentsDrawer } from "./comments-drawer";
import { ShareModal } from "./share-modal";
import { ReportModal } from "./report-modal";

export function PostCard({
  post: initialPost,
  onRemoved,
}: {
  post: CreatorPost;
  onRemoved?: (postId: string) => void;
}) {
  const push = useToasts((s) => s.push);
  const [post, setPost] = useState(initialPost);
  const [mediaIdx, setMediaIdx] = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [commentsOpen, setCommentsOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [editCaption, setEditCaption] = useState(initialPost.caption);
  const [captionExpanded, setCaptionExpanded] = useState(false);
  const [quickComment, setQuickComment] = useState("");
  const [postingQuickComment, setPostingQuickComment] = useState(false);
  const quickInputRef = useRef<HTMLInputElement | null>(null);

  const [followState, setFollowState] = useState<"FOLLOW" | "REQUESTED" | "FOLLOWING">(
    initialPost.viewerState.isFollowingAuthor ? "FOLLOWING" : "FOLLOW",
  );

  const toggleLike = async () => {
    const prevLiked = post.viewerState.isLiked;
    const prevCount = post.likeCount;
    setPost((p) => ({
      ...p,
      likeCount: prevLiked ? Math.max(0, prevCount - 1) : prevCount + 1,
      viewerState: { ...p.viewerState, isLiked: !prevLiked },
    }));
    try {
      const res = await api<{ liked: boolean; likeCount: number }>(
        `/api/creator-hub/posts/${post.id}/like`,
        { method: "POST" },
      );
      setPost((p) => ({
        ...p,
        likeCount: res.likeCount,
        viewerState: { ...p.viewerState, isLiked: res.liked },
      }));
    } catch (err) {
      setPost((p) => ({
        ...p,
        likeCount: prevCount,
        viewerState: { ...p.viewerState, isLiked: prevLiked },
      }));
      push(err instanceof Error ? err.message : "Failed to update like.", "err");
    }
  };

  const toggleSave = async () => {
    const prevSaved = post.viewerState.isSaved;
    const prevCount = post.saveCount;
    setPost((p) => ({
      ...p,
      saveCount: prevSaved ? Math.max(0, prevCount - 1) : prevCount + 1,
      viewerState: { ...p.viewerState, isSaved: !prevSaved },
    }));
    try {
      const res = await api<{ saved: boolean; saveCount: number }>(
        `/api/creator-hub/posts/${post.id}/save`,
        { method: "POST", body: JSON.stringify({}) },
      );
      setPost((p) => ({
        ...p,
        saveCount: res.saveCount,
        viewerState: { ...p.viewerState, isSaved: res.saved },
      }));
      push(res.saved ? "Saved to your bookmarks." : "Removed from saved.");
    } catch (err) {
      setPost((p) => ({
        ...p,
        saveCount: prevCount,
        viewerState: { ...p.viewerState, isSaved: prevSaved },
      }));
      push(err instanceof Error ? err.message : "Failed to save content.", "err");
    }
  };

  const handleFollow = async () => {
    try {
      if (followState === "FOLLOW") {
        const res = await api<{ status: "REQUESTED" | "FOLLOWING" }>(
          `/api/creator-hub/follow/${post.author.id}`,
          { method: "POST" },
        );
        setFollowState(res.status);
        push(res.status === "REQUESTED" ? "Follow request sent." : "Following member.");
      } else if (followState === "REQUESTED") {
        await api(`/api/creator-hub/follow/${post.author.id}/cancel`, { method: "POST" });
        setFollowState("FOLLOW");
        push("Follow request cancelled.");
      } else {
        await api(`/api/creator-hub/follow/${post.author.id}`, { method: "DELETE" });
        setFollowState("FOLLOW");
        push("Unfollowed member.");
      }
    } catch (err) {
      push(err instanceof Error ? err.message : "Follow action failed.", "err");
    }
  };

  const submitQuickComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickComment.trim() || postingQuickComment) return;
    setPostingQuickComment(true);
    try {
      await api(`/api/creator-hub/posts/${post.id}/comments`, {
        method: "POST",
        body: JSON.stringify({ body: quickComment.trim() }),
      });
      setQuickComment("");
      setPost((p) => ({ ...p, commentCount: p.commentCount + 1 }));
      push("Comment added.");
    } catch (err) {
      push(err instanceof Error ? err.message : "Could not add comment.", "err");
    } finally {
      setPostingQuickComment(false);
    }
  };

  const saveEdit = async () => {
    try {
      const updated = await api<CreatorPost>(`/api/creator-hub/posts/${post.id}`, {
        method: "PATCH",
        body: JSON.stringify({ caption: editCaption }),
      });
      setPost(updated);
      setEditing(false);
      push("Post updated.");
    } catch (err) {
      push(err instanceof Error ? err.message : "Failed to update post.", "err");
    }
  };

  const archiveOwnPost = async () => {
    try {
      await api(`/api/creator-hub/posts/${post.id}`, {
        method: "PATCH",
        body: JSON.stringify({ status: "ARCHIVED" }),
      });
      push("Post archived.");
      onRemoved?.(post.id);
    } catch (err) {
      push(err instanceof Error ? err.message : "Failed to archive post.", "err");
    }
  };

  const deleteOwnPost = async () => {
    if (!window.confirm("Delete this post?")) return;
    try {
      await api(`/api/creator-hub/posts/${post.id}`, { method: "DELETE" });
      push("Post deleted.");
      onRemoved?.(post.id);
    } catch (err) {
      push(err instanceof Error ? err.message : "Failed to delete post.", "err");
    }
  };

  const hidePost = async () => {
    try {
      await api(`/api/creator-hub/posts/${post.id}/hide`, { method: "POST" });
      push("Post hidden from your feed.");
      onRemoved?.(post.id);
    } catch (err) {
      push(err instanceof Error ? err.message : "Failed to hide post.", "err");
    }
  };

  const blockAuthor = async () => {
    if (!window.confirm(`Block @${post.author.username}?`)) return;
    try {
      await api(`/api/creator-hub/safety/block/${post.author.id}`, { method: "POST" });
      push(`Blocked @${post.author.username}.`);
      onRemoved?.(post.id);
    } catch (err) {
      push(err instanceof Error ? err.message : "Failed to block member.", "err");
    }
  };

  const activeMedia = post.media[mediaIdx] ?? post.media[0] ?? null;
  const isLongCaption = (post.caption?.length ?? 0) > 150;

  return (
    <>
      <article className="overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white">
        {/* Compact Instagram-Style Post Header */}
        <div className="flex items-center justify-between gap-3 px-4 py-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <Link href={`/dashboard/creator-hub/profile/${post.author.username}`} className="shrink-0">
              <CreatorAvatar src={post.author.avatarUrl} name={post.author.displayName} size="md" />
            </Link>

            <div className="min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <Link
                  href={`/dashboard/creator-hub/profile/${post.author.username}`}
                  className="text-xs font-bold text-[#0F172A] hover:text-[#E11D48] truncate"
                >
                  {post.author.displayName}
                </Link>
                <span className="text-[11px] text-[#64748B] truncate">@{post.author.username}</span>
                <span className="text-[11px] text-[#94A3B8]">·</span>
                <span className="text-[11px] text-[#64748B] shrink-0">
                  {formatRelativeTime(post.createdAt)}
                </span>
              </div>
              <div className="flex items-center gap-1.5 text-[11px] text-[#64748B]">
                <span className="font-medium text-[#E11D48]">{post.category}</span>
                {post.group && (
                  <>
                    <span>·</span>
                    <Link href={`/dashboard/creator-hub/groups/${post.group.id}`} className="hover:underline truncate">
                      {post.group.name}
                    </Link>
                  </>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {!post.viewerState.isOwner && followState !== "FOLLOWING" && (
              <button
                type="button"
                onClick={handleFollow}
                className={`inline-flex h-7 items-center gap-1 rounded-lg px-2.5 text-xs font-semibold transition ${
                  followState === "REQUESTED"
                    ? "text-[#64748B] hover:bg-[#F8FAFC]"
                    : "text-[#E11D48] hover:bg-[#FFF1F2]"
                }`}
              >
                {followState === "REQUESTED" ? (
                  <>
                    <Check className="h-3 w-3" /> Requested
                  </>
                ) : (
                  "Follow"
                )}
              </button>
            )}

            <div className="relative">
              <button
                type="button"
                onClick={() => setMenuOpen((v) => !v)}
                aria-label="Post options"
                className="flex h-8 w-8 items-center justify-center rounded-full text-[#64748B] hover:bg-[#F8FAFC] hover:text-[#0F172A]"
              >
                <MoreHorizontal className="h-4 w-4" />
              </button>

              {menuOpen && (
                <div className="absolute right-0 top-full mt-1 w-44 rounded-xl border border-[#E2E8F0] bg-white p-1.5 shadow-lg z-30 text-xs">
                  {post.viewerState.isOwner ? (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          setEditing(true);
                          setMenuOpen(false);
                        }}
                        className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left font-medium text-[#0F172A] hover:bg-[#F8FAFC]"
                      >
                        <Pencil className="h-3.5 w-3.5" /> Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setMenuOpen(false);
                          void archiveOwnPost();
                        }}
                        className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left font-medium text-[#0F172A] hover:bg-[#F8FAFC]"
                      >
                        <Archive className="h-3.5 w-3.5" /> Archive
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setMenuOpen(false);
                          void deleteOwnPost();
                        }}
                        className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left font-medium text-red-600 hover:bg-red-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" /> Delete
                      </button>
                    </>
                  ) : (
                    <>
                      {followState === "FOLLOWING" && (
                        <button
                          type="button"
                          onClick={() => {
                            setMenuOpen(false);
                            void handleFollow();
                          }}
                          className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left font-medium text-[#0F172A] hover:bg-[#F8FAFC]"
                        >
                          <UserMinus className="h-3.5 w-3.5" /> Unfollow
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setMenuOpen(false);
                          void hidePost();
                        }}
                        className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left font-medium text-[#0F172A] hover:bg-[#F8FAFC]"
                      >
                        <EyeOff className="h-3.5 w-3.5" /> Hide
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setMenuOpen(false);
                          void blockAuthor();
                        }}
                        className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left font-medium text-red-600 hover:bg-red-50"
                      >
                        <Ban className="h-3.5 w-3.5" /> Block
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setMenuOpen(false);
                          setReportOpen(true);
                        }}
                        className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left font-medium text-red-600 hover:bg-red-50"
                      >
                        <Flag className="h-3.5 w-3.5" /> Report
                      </button>
                    </>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Media Carousel / Single Media */}
        {activeMedia && (
          <div className="relative bg-[#0F172A] border-y border-[#F1F5F9]">
            {activeMedia.mediaType === "VIDEO" ? (
              <video
                src={activeMedia.url}
                controls
                preload="metadata"
                playsInline
                className="max-h-[520px] w-full bg-black object-contain"
              />
            ) : (
              <div className="relative flex items-center justify-center bg-[#F8FAFC]">
                <img
                  src={activeMedia.url}
                  alt={post.caption.slice(0, 60) || "Community post media"}
                  loading="lazy"
                  onClick={() => setLightboxOpen(true)}
                  className="max-h-[520px] w-full object-contain cursor-zoom-in"
                />
                <button
                  type="button"
                  onClick={() => setLightboxOpen(true)}
                  aria-label="Fullscreen preview"
                  className="absolute right-2.5 top-2.5 rounded-full bg-black/50 p-1.5 text-white hover:bg-black/75 transition"
                >
                  <Maximize2 className="h-3.5 w-3.5" />
                </button>
              </div>
            )}

            {post.media.length > 1 && (
              <>
                <span className="absolute left-2.5 top-2.5 rounded-full bg-black/60 px-2 py-0.5 text-[10px] font-semibold text-white">
                  {mediaIdx + 1}/{post.media.length}
                </span>
                <button
                  type="button"
                  aria-label="Previous image"
                  onClick={() => setMediaIdx((i) => Math.max(0, i - 1))}
                  disabled={mediaIdx === 0}
                  className="absolute left-2 top-1/2 -translate-y-1/2 rounded-full bg-black/55 p-1.5 text-white disabled:opacity-30"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  aria-label="Next image"
                  onClick={() => setMediaIdx((i) => Math.min(post.media.length - 1, i + 1))}
                  disabled={mediaIdx === post.media.length - 1}
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full bg-black/55 p-1.5 text-white disabled:opacity-30"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
                <div className="absolute bottom-2.5 left-1/2 -translate-x-1/2 flex gap-1.5 rounded-full bg-black/45 px-2.5 py-1">
                  {post.media.map((m, idx) => (
                    <button
                      key={m.id}
                      type="button"
                      aria-label={`View slide ${idx + 1}`}
                      onClick={() => setMediaIdx(idx)}
                      className={`h-1.5 w-1.5 rounded-full transition ${
                        idx === mediaIdx ? "bg-[#F43F5E] scale-125" : "bg-white/60"
                      }`}
                    />
                  ))}
                </div>
              </>
            )}
          </div>
        )}

        {/* Engagement Actions & Caption */}
        <div className="px-4 py-3 space-y-2">
          {/* Heart — Comment — Share | Bookmark */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <button
                type="button"
                onClick={() => void toggleLike()}
                aria-label="Like post"
                className={`transition active:scale-110 ${
                  post.viewerState.isLiked ? "text-[#F43F5E]" : "text-[#0F172A] hover:text-[#F43F5E]"
                }`}
              >
                <Heart
                  className={`h-[22px] w-[22px] ${post.viewerState.isLiked ? "fill-[#F43F5E] text-[#F43F5E]" : ""}`}
                />
              </button>

              <button
                type="button"
                onClick={() => setCommentsOpen(true)}
                aria-label="Open comments"
                className="text-[#0F172A] hover:text-[#F43F5E] transition"
              >
                <MessageCircle className="h-[22px] w-[22px]" />
              </button>

              <button
                type="button"
                onClick={() => setShareOpen(true)}
                aria-label="Share post"
                className="text-[#0F172A] hover:text-[#F43F5E] transition"
              >
                <Share2 className="h-[21px] w-[21px]" />
              </button>
            </div>

            <button
              type="button"
              onClick={() => void toggleSave()}
              aria-label={post.viewerState.isSaved ? "Unsave post" : "Save post"}
              className={`transition ${
                post.viewerState.isSaved ? "text-[#F43F5E]" : "text-[#0F172A] hover:text-[#F43F5E]"
              }`}
            >
              <Bookmark
                className={`h-[22px] w-[22px] ${post.viewerState.isSaved ? "fill-[#F43F5E] text-[#F43F5E]" : ""}`}
              />
            </button>
          </div>

          {/* Total Likes */}
          <p className="text-xs font-bold text-[#0F172A]">
            {post.likeCount} {post.likeCount === 1 ? "like" : "likes"}
          </p>

          {/* Caption / Inline Edit */}
          {editing ? (
            <div className="space-y-2">
              <textarea
                value={editCaption}
                onChange={(e) => setEditCaption(e.target.value)}
                rows={3}
                className="text-sm"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditing(false)}
                  className="rounded-xl border border-[#E2E8F0] px-3 py-1.5 text-xs font-semibold text-[#0F172A]"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => void saveEdit()}
                  className="rounded-xl bg-[#F43F5E] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#E11D48]"
                >
                  Save
                </button>
              </div>
            </div>
          ) : post.caption ? (
            <div className="text-sm text-[#0F172A] break-words leading-relaxed">
              <Link
                href={`/dashboard/creator-hub/profile/${post.author.username}`}
                className="font-bold mr-1.5 hover:text-[#E11D48]"
              >
                @{post.author.username}
              </Link>
              <span className="whitespace-pre-line">
                {isLongCaption && !captionExpanded
                  ? `${post.caption.slice(0, 150)}...`
                  : post.caption}
              </span>
              {isLongCaption && (
                <button
                  type="button"
                  onClick={() => setCaptionExpanded((v) => !v)}
                  className="ml-1.5 text-xs font-semibold text-[#64748B] hover:text-[#0F172A]"
                >
                  {captionExpanded ? "less" : "more"}
                </button>
              )}
            </div>
          ) : null}

          {post.hashtags.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {post.hashtags.map((tag) => (
                <Link
                  key={tag}
                  href={`/dashboard/creator-hub/explore?q=${encodeURIComponent(`#${tag}`)}`}
                  className="text-xs font-medium text-[#E11D48] hover:underline"
                >
                  #{tag}
                </Link>
              ))}
            </div>
          )}

          {/* View All Comments */}
          <button
            type="button"
            onClick={() => setCommentsOpen(true)}
            className="block text-xs font-medium text-[#64748B] hover:text-[#0F172A]"
          >
            {post.commentCount > 0
              ? `View all ${post.commentCount} ${post.commentCount === 1 ? "comment" : "comments"}`
              : "View comments"}
          </button>

          {/* Compact Inline Comment Input */}
          {!post.commentsDisabled && (
            <form
              onSubmit={submitQuickComment}
              className="flex items-center gap-1.5 border-t border-[#F1F5F9] pt-2.5"
            >
              <EmojiPicker
                onSelect={(em) =>
                  insertAtCursor(quickInputRef.current, quickComment, em, setQuickComment)
                }
              />
              <input
                ref={quickInputRef}
                type="text"
                value={quickComment}
                onChange={(e) => setQuickComment(e.target.value)}
                placeholder="Add a comment..."
                maxLength={1000}
                className="min-h-[34px] border-0 bg-transparent px-1 py-1 text-xs focus:ring-0 focus:shadow-none"
              />
              {quickComment.trim() && (
                <button
                  type="submit"
                  disabled={postingQuickComment}
                  className="inline-flex items-center gap-1 text-xs font-bold text-[#F43F5E] hover:text-[#E11D48]"
                >
                  <Send className="h-3.5 w-3.5" /> Post
                </button>
              )}
            </form>
          )}
        </div>
      </article>

      {/* Fullscreen Media Lightbox */}
      {lightboxOpen && activeMedia && activeMedia.mediaType === "IMAGE" && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Media preview"
        >
          <button
            type="button"
            onClick={() => setLightboxOpen(false)}
            aria-label="Close preview"
            className="absolute right-4 top-4 rounded-full bg-white/15 p-2 text-white hover:bg-white/25"
          >
            <X className="h-5 w-5" />
          </button>
          <img
            src={activeMedia.url}
            alt={post.caption || "Preview"}
            className="max-h-[90vh] max-w-full rounded-xl object-contain"
          />
        </div>
      )}

      <CommentsDrawer
        open={commentsOpen}
        onClose={() => setCommentsOpen(false)}
        postId={post.id}
        post={post}
        commentsDisabled={post.commentsDisabled}
        onCountDelta={(delta) =>
          setPost((p) => ({ ...p, commentCount: Math.max(0, p.commentCount + delta) }))
        }
      />

      <ShareModal
        open={shareOpen}
        onClose={() => setShareOpen(false)}
        post={post}
        onShared={(added) => setPost((p) => ({ ...p, shareCount: p.shareCount + added }))}
      />

      <ReportModal
        open={reportOpen}
        onClose={() => setReportOpen(false)}
        targetType={post.kind === "REEL" ? "REEL" : "POST"}
        targetId={post.id}
        title="Report Post"
      />
    </>
  );
}

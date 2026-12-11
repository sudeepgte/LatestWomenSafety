"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  Bookmark,
  ChevronLeft,
  ChevronRight,
  Flag,
  Heart,
  Loader2,
  MoreHorizontal,
  Pencil,
  Send,
  Share2,
  Trash2,
  X,
} from "lucide-react";
import { api } from "@/lib/api-client";
import { useToasts } from "@/components/ui/toast";
import { CreatorAvatar, formatRelativeTime } from "./avatar";
import { EmojiPicker, QUICK_REACTIONS, insertAtCursor } from "./emoji-picker";
import { ReportModal } from "./report-modal";
import { ShareModal } from "./share-modal";
import type { CreatorPost } from "./types";

type CommentItem = {
  id: string;
  postId: string;
  parentId: string | null;
  body: string;
  likeCount: number;
  isLiked: boolean;
  isOwner: boolean;
  canModerate: boolean;
  createdAt: string;
  author: {
    id: string;
    displayName: string;
    username: string;
    avatarUrl: string | null;
  };
  replies?: CommentItem[];
};

export function CommentsDrawer({
  open,
  onClose,
  postId,
  post,
  commentsDisabled,
  onCountDelta,
  onPostChange,
  onPostRemoved,
}: {
  open: boolean;
  onClose: () => void;
  postId: string | null;
  post?: CreatorPost | null;
  commentsDisabled?: boolean;
  onCountDelta?: (delta: number) => void;
  onPostChange?: (post: CreatorPost) => void;
  onPostRemoved?: (postId: string) => void;
}) {
  const push = useToasts((s) => s.push);
  const [loading, setLoading] = useState(false);
  const [items, setItems] = useState<CommentItem[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [body, setBody] = useState("");
  const [replyTo, setReplyTo] = useState<{ id: string; username: string } | null>(null);
  const [expandedReplies, setExpandedReplies] = useState<Record<string, boolean>>({});
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editBody, setEditBody] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [reportTargetId, setReportTargetId] = useState<string | null>(null);
  const [mediaIdx, setMediaIdx] = useState(0);
  const [livePost, setLivePost] = useState<CreatorPost | null>(post ?? null);
  const [editingPost, setEditingPost] = useState(false);
  const [editCaption, setEditCaption] = useState("");
  const [postMenuOpen, setPostMenuOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setLivePost(post ?? null);
    setEditingPost(false);
    setPostMenuOpen(false);
  }, [post]);

  const loadComments = useCallback(
    async (cursor?: string | null) => {
      if (!postId) return;
      if (!cursor) setLoading(true);
      try {
        const params = new URLSearchParams();
        if (cursor) params.set("cursor", cursor);
        const res = await api<{ items: CommentItem[]; nextCursor: string | null }>(
          `/api/creator-hub/posts/${postId}/comments?${params.toString()}`,
        );
        setItems((prev) => (cursor ? [...prev, ...res.items] : res.items));
        setNextCursor(res.nextCursor);
      } catch (err) {
        push(err instanceof Error ? err.message : "Failed to load comments.", "err");
      } finally {
        setLoading(false);
      }
    },
    [postId, push],
  );

  useEffect(() => {
    if (open && postId) {
      setMediaIdx(0);
      setReplyTo(null);
      void loadComments(null);
    }
  }, [open, postId, loadComments]);

  if (!open || !postId) return null;

  const submitComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!body.trim() || submitting) return;
    setSubmitting(true);
    try {
      await api<CommentItem>(`/api/creator-hub/posts/${postId}/comments`, {
        method: "POST",
        body: JSON.stringify({
          body: body.trim(),
          parentId: replyTo?.id ?? null,
        }),
      });
      setBody("");
      if (replyTo) {
        setExpandedReplies((prev) => ({ ...prev, [replyTo.id]: true }));
      }
      setReplyTo(null);
      onCountDelta?.(1);
      await loadComments(null);
    } catch (err) {
      push(err instanceof Error ? err.message : "Could not post comment.", "err");
    } finally {
      setSubmitting(false);
    }
  };

  const toggleLike = async (commentId: string) => {
    try {
      await api(`/api/creator-hub/comments/${commentId}/like`, { method: "POST" });
      await loadComments(null);
    } catch (err) {
      push(err instanceof Error ? err.message : "Failed to update like.", "err");
    }
  };

  const saveEdit = async (commentId: string) => {
    if (!editBody.trim()) return;
    try {
      await api(`/api/creator-hub/comments/${commentId}`, {
        method: "PATCH",
        body: JSON.stringify({ body: editBody.trim() }),
      });
      setEditingId(null);
      setEditBody("");
      await loadComments(null);
    } catch (err) {
      push(err instanceof Error ? err.message : "Failed to edit comment.", "err");
    }
  };

  const removeComment = async (commentId: string) => {
    try {
      await api(`/api/creator-hub/comments/${commentId}`, { method: "DELETE" });
      onCountDelta?.(-1);
      await loadComments(null);
    } catch (err) {
      push(err instanceof Error ? err.message : "Failed to delete comment.", "err");
    }
  };

  const view = livePost ?? post ?? null;

  const applyPost = (next: CreatorPost) => {
    setLivePost(next);
    onPostChange?.(next);
  };

  const togglePostLike = async () => {
    if (!view) return;
    try {
      const res = await api<{ liked: boolean; likeCount: number }>(`/api/creator-hub/posts/${view.id}/like`, {
        method: "POST",
      });
      applyPost({
        ...view,
        likeCount: res.likeCount,
        viewerState: { ...view.viewerState, isLiked: res.liked },
      });
    } catch (err) {
      push(err instanceof Error ? err.message : "Failed to update like.", "err");
    }
  };

  const togglePostSave = async () => {
    if (!view) return;
    try {
      const res = await api<{ saved: boolean; saveCount: number }>(`/api/creator-hub/posts/${view.id}/save`, {
        method: "POST",
        body: JSON.stringify({}),
      });
      applyPost({
        ...view,
        saveCount: res.saveCount,
        viewerState: { ...view.viewerState, isSaved: res.saved },
      });
      push(res.saved ? "Saved." : "Removed from saved.");
    } catch (err) {
      push(err instanceof Error ? err.message : "Failed to update save.", "err");
    }
  };

  const savePostEdit = async () => {
    if (!view) return;
    try {
      const updated = await api<CreatorPost>(`/api/creator-hub/posts/${view.id}`, {
        method: "PATCH",
        body: JSON.stringify({ caption: editCaption }),
      });
      applyPost({ ...view, ...updated, viewerState: updated.viewerState ?? view.viewerState });
      setEditingPost(false);
      push("Post updated.");
    } catch (err) {
      push(err instanceof Error ? err.message : "Failed to update post.", "err");
    }
  };

  const deleteOwnPost = async () => {
    if (!view) return;
    if (!window.confirm("Delete this post?")) return;
    try {
      await api(`/api/creator-hub/posts/${view.id}`, { method: "DELETE" });
      push("Post deleted.");
      onPostRemoved?.(view.id);
      onClose();
    } catch (err) {
      push(err instanceof Error ? err.message : "Failed to delete post.", "err");
    }
  };

  const hasMedia = Boolean(view && view.media && view.media.length > 0);
  const activeMedia = hasMedia ? view!.media[mediaIdx] ?? view!.media[0] : null;

  const renderComment = (c: CommentItem, isReply = false) => {
    const replies = c.replies ?? [];
    const showReplies = Boolean(expandedReplies[c.id]);

    return (
      <div
        key={c.id}
        className={isReply ? "ml-8 mt-3 border-l border-[#E2E8F0] pl-3" : "py-2.5"}
      >
        <div className="flex items-start gap-2.5">
          <Link href={`/dashboard/creator-hub/profile/${c.author.username}`} className="shrink-0">
            <CreatorAvatar src={c.author.avatarUrl} name={c.author.displayName} size="xs" />
          </Link>

          <div className="min-w-0 flex-1">
            {editingId === c.id ? (
              <div className="flex gap-2">
                <input
                  type="text"
                  value={editBody}
                  onChange={(e) => setEditBody(e.target.value)}
                  className="text-xs min-h-[34px] py-1 flex-1"
                />
                <button
                  type="button"
                  onClick={() => void saveEdit(c.id)}
                  className="rounded-lg bg-[#F43F5E] px-3 text-xs font-semibold text-white"
                >
                  Save
                </button>
                <button
                  type="button"
                  onClick={() => setEditingId(null)}
                  className="rounded-lg border border-[#E2E8F0] px-2.5 text-xs"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <p className="text-xs sm:text-[13px] text-[#0F172A] break-words leading-snug">
                <Link
                  href={`/dashboard/creator-hub/profile/${c.author.username}`}
                  className="font-bold mr-1.5 hover:text-[#E11D48]"
                >
                  @{c.author.username}
                </Link>
                <span className="text-[#334155]">{c.body}</span>
              </p>
            )}

            <div className="mt-1 flex flex-wrap items-center gap-3 text-[11px] text-[#64748B]">
              <span>{formatRelativeTime(c.createdAt)}</span>
              {c.likeCount > 0 && (
                <span className="font-semibold">
                  {c.likeCount} {c.likeCount === 1 ? "like" : "likes"}
                </span>
              )}
              {!isReply && !commentsDisabled && (
                <button
                  type="button"
                  onClick={() => {
                    setReplyTo({ id: c.id, username: c.author.username });
                    inputRef.current?.focus();
                  }}
                  className="font-semibold hover:text-[#0F172A]"
                >
                  Reply
                </button>
              )}
              {c.isOwner && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingId(c.id);
                    setEditBody(c.body);
                  }}
                  className="inline-flex items-center gap-1 hover:text-[#0F172A]"
                >
                  <Pencil className="h-3 w-3" /> Edit
                </button>
              )}
              {c.canModerate && (
                <button
                  type="button"
                  onClick={() => void removeComment(c.id)}
                  className="inline-flex items-center gap-1 text-red-600 hover:text-red-700"
                >
                  <Trash2 className="h-3 w-3" /> Delete
                </button>
              )}
              {!c.isOwner && (
                <button
                  type="button"
                  onClick={() => setReportTargetId(c.id)}
                  className="inline-flex items-center gap-1 hover:text-[#E11D48]"
                >
                  <Flag className="h-3 w-3" /> Report
                </button>
              )}
            </div>

            {!isReply && replies.length > 0 && (
              <button
                type="button"
                onClick={() =>
                  setExpandedReplies((prev) => ({ ...prev, [c.id]: !prev[c.id] }))
                }
                className="mt-1.5 inline-flex items-center gap-2 text-[11px] font-semibold text-[#64748B] hover:text-[#0F172A]"
              >
                <span className="h-px w-5 bg-[#CBD5E1]" />
                {showReplies
                  ? "Hide replies"
                  : `View replies (${replies.length})`}
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => void toggleLike(c.id)}
            aria-label="Like comment"
            className={`mt-0.5 shrink-0 transition ${
              c.isLiked ? "text-[#F43F5E]" : "text-[#94A3B8] hover:text-[#F43F5E]"
            }`}
          >
            <Heart className={`h-3.5 w-3.5 ${c.isLiked ? "fill-[#F43F5E] text-[#F43F5E]" : ""}`} />
          </button>
        </div>

        {showReplies && replies.map((r) => renderComment(r, true))}
      </div>
    );
  };

  return (
    <>
      <div
        className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-[#0F172A]/60 p-0 md:p-4 backdrop-blur-xs"
        role="dialog"
        aria-modal="true"
        aria-label="Comments"
      >
        <div
          className={`w-full overflow-hidden rounded-t-2xl md:rounded-2xl border border-[#E2E8F0] bg-white shadow-2xl flex flex-col md:flex-row max-h-[88dvh] ${
            hasMedia ? "md:max-w-[980px] md:h-[620px]" : "md:max-w-lg md:h-[560px]"
          }`}
        >
          {/* Left Desktop Media Panel (only when post has media) */}
          {hasMedia && activeMedia && (
            <div className="hidden md:flex md:w-[55%] relative items-center justify-center bg-[#0B1120]">
              {activeMedia.mediaType === "VIDEO" ? (
                <video
                  src={activeMedia.url}
                  controls
                  playsInline
                  className="max-h-full w-full object-contain"
                />
              ) : (
                <img
                  src={activeMedia.url}
                  alt={view?.caption?.slice(0, 60) || "Post media"}
                  className="max-h-full w-full object-contain"
                />
              )}

              {view!.media.length > 1 && (
                <>
                  <button
                    type="button"
                    aria-label="Previous media"
                    onClick={() => setMediaIdx((i) => Math.max(0, i - 1))}
                    disabled={mediaIdx === 0}
                    className="absolute left-3 top-1/2 -translate-y-1/2 rounded-full bg-black/55 p-1.5 text-white disabled:opacity-30"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    aria-label="Next media"
                    onClick={() => setMediaIdx((i) => Math.min(view!.media.length - 1, i + 1))}
                    disabled={mediaIdx === view!.media.length - 1}
                    className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full bg-black/55 p-1.5 text-white disabled:opacity-30"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                  <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex gap-1.5 rounded-full bg-black/45 px-2.5 py-1">
                    {view!.media.map((m, idx) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setMediaIdx(idx)}
                        className={`h-1.5 w-1.5 rounded-full ${
                          idx === mediaIdx ? "bg-[#F43F5E]" : "bg-white/60"
                        }`}
                      />
                    ))}
                  </div>
                </>
              )}
            </div>
          )}

          {/* Right / Mobile Comments Column */}
          <div className={`flex flex-col flex-1 min-w-0 h-full ${hasMedia ? "md:w-[45%]" : "w-full"}`}>
            {/* Mobile Drag Handle */}
            <div className="flex justify-center pt-2.5 pb-1 md:hidden shrink-0">
              <span className="h-1 w-10 rounded-full bg-[#CBD5E1]" />
            </div>

            {/* Header */}
            <div className="flex items-center justify-between border-b border-[#E2E8F0] px-4 py-3 shrink-0">
              {view ? (
                <div className="flex items-center gap-2.5 min-w-0">
                  <CreatorAvatar src={view.author.avatarUrl} name={view.author.displayName} size="sm" />
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-[#0F172A] truncate">
                      @{view.author.username}
                    </p>
                    <p className="text-[11px] text-[#64748B] truncate">{view.category}</p>
                  </div>
                </div>
              ) : (
                <h3 className="text-sm font-bold text-[#0F172A]">Comments</h3>
              )}
              <button
                type="button"
                onClick={onClose}
                aria-label="Close comments"
                className="rounded-lg p-1.5 text-[#64748B] hover:bg-[#F8FAFC]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Scrollable Caption + Comments List */}
            <div className="flex-1 overflow-y-auto px-4 py-3">
              {view && (
                <div className="border-b border-[#F1F5F9] pb-3 mb-2">
                  <div className="flex items-start gap-2.5">
                    <CreatorAvatar src={view.author.avatarUrl} name={view.author.displayName} size="xs" />
                    <div className="min-w-0 flex-1 text-xs sm:text-[13px] text-[#0F172A] leading-snug">
                      {editingPost ? (
                        <div className="space-y-2">
                          <textarea
                            value={editCaption}
                            onChange={(event) => setEditCaption(event.target.value)}
                            rows={3}
                            maxLength={3000}
                            className="w-full text-sm"
                          />
                          <div className="flex gap-2">
                            <button type="button" onClick={() => void savePostEdit()} className="h-9 rounded-lg bg-[#F43F5E] px-3 text-xs font-semibold text-white">
                              Save
                            </button>
                            <button type="button" onClick={() => setEditingPost(false)} className="h-9 rounded-lg border border-[#E2E8F0] px-3 text-xs font-semibold">
                              Cancel
                            </button>
                          </div>
                        </div>
                      ) : (
                        <>
                          <span className="font-bold mr-1.5">@{view.author.username}</span>
                          <span className="text-[#334155] whitespace-pre-line">{view.caption}</span>
                          {view.hashtags?.length > 0 && (
                            <p className="mt-1 text-[12px] font-medium text-[#E11D48]">
                              {view.hashtags.map((tag) => `#${tag.replace(/^#/, "")}`).join(" ")}
                            </p>
                          )}
                          {view.mentions && view.mentions.length > 0 && (
                            <p className="mt-1 text-[12px] text-[#334155]">
                              {view.mentions.map((name) => `@${name.replace(/^@/, "")}`).join(" ")}
                            </p>
                          )}
                          <p className="mt-1 text-[11px] text-[#94A3B8]">{formatRelativeTime(view.createdAt)}</p>
                        </>
                      )}
                    </div>
                    {view.viewerState?.isOwner && (
                      <div className="relative">
                        <button type="button" aria-label="Post actions" onClick={() => setPostMenuOpen((value) => !value)} className="rounded-lg p-1 text-[#64748B] hover:bg-[#F8FAFC]">
                          <MoreHorizontal className="h-4 w-4" />
                        </button>
                        {postMenuOpen && (
                          <div className="absolute right-0 top-full z-10 mt-1 w-36 rounded-xl border border-[#E2E8F0] bg-white p-1 text-xs shadow-lg">
                            <button
                              type="button"
                              onClick={() => {
                                setEditCaption(view.caption || "");
                                setEditingPost(true);
                                setPostMenuOpen(false);
                              }}
                              className="flex h-9 w-full items-center gap-2 rounded-lg px-2 text-left font-medium hover:bg-[#F8FAFC]"
                            >
                              <Pencil className="h-3.5 w-3.5" /> Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setPostMenuOpen(false);
                                void deleteOwnPost();
                              }}
                              className="flex h-9 w-full items-center gap-2 rounded-lg px-2 text-left font-medium text-red-600 hover:bg-red-50"
                            >
                              <Trash2 className="h-3.5 w-3.5" /> Delete
                            </button>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                  <div className="mt-3 flex items-center gap-4 text-[#0F172A]">
                    <button type="button" onClick={() => void togglePostLike()} className="inline-flex items-center gap-1 text-xs font-semibold" aria-label="Like post">
                      <Heart className={`h-5 w-5 ${view.viewerState?.isLiked ? "fill-[#F43F5E] text-[#F43F5E]" : ""}`} />
                      {view.likeCount}
                    </button>
                    <button type="button" onClick={() => setShareOpen(true)} className="inline-flex items-center gap-1 text-xs font-semibold" aria-label="Share post">
                      <Share2 className="h-5 w-5" />
                    </button>
                    <button type="button" onClick={() => void togglePostSave()} className="ml-auto" aria-label={view.viewerState?.isSaved ? "Unsave" : "Save"}>
                      <Bookmark className={`h-5 w-5 ${view.viewerState?.isSaved ? "fill-[#F43F5E] text-[#F43F5E]" : ""}`} />
                    </button>
                  </div>
                </div>
              )}

              {loading ? (
                <div className="py-10 text-center text-xs text-[#64748B]">Loading comments...</div>
              ) : items.length === 0 ? (
                <div className="py-10 text-center text-xs text-[#64748B]">
                  No comments yet. Start the conversation!
                </div>
              ) : (
                <>
                  {items.map((c) => renderComment(c))}
                  {nextCursor && (
                    <div className="py-3 text-center">
                      <button
                        type="button"
                        onClick={() => void loadComments(nextCursor)}
                        className="text-xs font-semibold text-[#E11D48] hover:underline"
                      >
                        Load more comments
                      </button>
                    </div>
                  )}
                </>
              )}
            </div>

            {/* Fixed Bottom Input + Quick Reactions + Emoji Picker */}
            {!commentsDisabled ? (
              <form
                onSubmit={submitComment}
                className="border-t border-[#E2E8F0] px-3.5 py-2.5 space-y-2 bg-white shrink-0 pb-[max(0.65rem,env(safe-area-inset-bottom))]"
              >
                {replyTo && (
                  <div className="flex items-center justify-between rounded-lg bg-[#FFF1F2] px-3 py-1 text-xs text-[#E11D48]">
                    <span>Replying to @{replyTo.username}</span>
                    <button type="button" onClick={() => setReplyTo(null)} className="font-bold">
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )}

                <div className="flex items-center justify-between gap-1 overflow-x-auto pb-0.5">
                  {QUICK_REACTIONS.map((em) => (
                    <button
                      key={em}
                      type="button"
                      onClick={() => insertAtCursor(inputRef.current, body, em, setBody)}
                      className="rounded-lg px-1.5 py-0.5 text-base hover:bg-[#FFF1F2] transition"
                    >
                      {em}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-1.5">
                  <EmojiPicker
                    onSelect={(em) => insertAtCursor(inputRef.current, body, em, setBody)}
                  />
                  <input
                    ref={inputRef}
                    type="text"
                    value={body}
                    onChange={(e) => setBody(e.target.value)}
                    placeholder={replyTo ? `Reply to @${replyTo.username}...` : "Add a comment..."}
                    maxLength={1000}
                    className="min-h-[38px] py-1.5 text-xs sm:text-sm flex-1 border-0 bg-[#F8FAFC] rounded-full px-3.5 focus:ring-0"
                  />
                  <button
                    type="submit"
                    disabled={submitting || !body.trim()}
                    className="inline-flex h-9 shrink-0 items-center justify-center gap-1 rounded-full bg-[#F43F5E] px-4 text-xs font-semibold text-white hover:bg-[#E11D48] disabled:opacity-45"
                  >
                    {submitting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
                    <span>Post</span>
                  </button>
                </div>
              </form>
            ) : (
              <div className="border-t border-[#E2E8F0] p-3 text-center text-xs text-[#64748B]">
                Comments are turned off for this post.
              </div>
            )}
          </div>
        </div>
      </div>

      <ReportModal
        open={Boolean(reportTargetId)}
        onClose={() => setReportTargetId(null)}
        targetType="COMMENT"
        targetId={reportTargetId || ""}
        title="Report Comment"
      />
      <ShareModal open={shareOpen} onClose={() => setShareOpen(false)} post={view} />
    </>
  );
}

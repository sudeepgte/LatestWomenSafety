"use client";

import { useCallback, useEffect, useState } from "react";
import { Archive, FileText, Send, Trash2 } from "lucide-react";
import { api } from "@/lib/api-client";
import { useToasts } from "@/components/ui/toast";
import { PostComposer } from "@/components/creator-hub/post-composer";
import type { CreatorPost } from "@/components/creator-hub/types";

export default function CreatorHubMyContentPage() {
  const push = useToasts((s) => s.push);
  const [statusTab, setStatusTab] = useState<"PUBLISHED" | "DRAFT" | "ARCHIVED">("PUBLISHED");
  const [items, setItems] = useState<CreatorPost[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api<CreatorPost[]>(`/api/creator-hub/my-content?status=${statusTab}`);
      setItems(res);
    } catch (err) {
      push(err instanceof Error ? err.message : "Failed to load your content.", "err");
    } finally {
      setLoading(false);
    }
  }, [statusTab, push]);

  useEffect(() => {
    void load();
  }, [load]);

  const changeStatus = async (postId: string, nextStatus: "PUBLISHED" | "ARCHIVED") => {
    try {
      await api(`/api/creator-hub/posts/${postId}`, {
        method: "PATCH",
        body: JSON.stringify({ status: nextStatus }),
      });
      push(nextStatus === "PUBLISHED" ? "Content published!" : "Content archived.");
      await load();
    } catch (err) {
      push(err instanceof Error ? err.message : "Update failed.", "err");
    }
  };

  const deleteItem = async (postId: string) => {
    if (!window.confirm("Delete this content permanently?")) return;
    try {
      await api(`/api/creator-hub/posts/${postId}`, { method: "DELETE" });
      push("Content deleted.");
      await load();
    } catch (err) {
      push(err instanceof Error ? err.message : "Delete failed.", "err");
    }
  };

  return (
    <div className="mx-auto w-full max-w-4xl space-y-5">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold text-[#0F172A]">My Content</h1>
        <p className="text-xs text-[#64748B]">
          Manage your published posts, reels, saved drafts, and archived items.
        </p>
      </div>

      <PostComposer onCreated={() => void load()} />

      <div className="flex border-b border-[#E2E8F0]">
        {(
          [
            { id: "PUBLISHED", label: "Published" },
            { id: "DRAFT", label: "Drafts" },
            { id: "ARCHIVED", label: "Archived" },
          ] as const
        ).map((t) => {
          const active = statusTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setStatusTab(t.id)}
              className={`relative h-10 px-5 text-xs font-semibold transition ${
                active ? "text-[#0F172A]" : "text-[#64748B] hover:text-[#0F172A]"
              }`}
            >
              {t.label}
              {active && (
                <span className="absolute bottom-0 left-3 right-3 h-0.5 rounded-full bg-[#F43F5E]" />
              )}
            </button>
          );
        })}
      </div>

      {loading ? (
        <div className="space-y-3">
          {[1, 2].map((n) => (
            <div key={n} className="h-24 animate-pulse rounded-2xl border border-[#E2E8F0] bg-white" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-10 text-center space-y-2">
          <FileText className="mx-auto h-8 w-8 text-[#F43F5E]" />
          <p className="text-sm font-bold text-[#0F172A]">No {statusTab.toLowerCase()} content</p>
        </div>
      ) : (
        <div className="space-y-3">
          {items.map((item) => {
            const thumb = item.media[0];
            return (
              <article
                key={item.id}
                className="rounded-2xl border border-[#E2E8F0] bg-white p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  {thumb && (
                    <div className="h-14 w-14 shrink-0 overflow-hidden rounded-xl border border-[#E2E8F0] bg-[#F8FAFC]">
                      {thumb.mediaType === "VIDEO" ? (
                        <video src={thumb.url} muted preload="metadata" className="h-full w-full object-cover" />
                      ) : (
                        <img src={thumb.url} alt="" className="h-full w-full object-cover" />
                      )}
                    </div>
                  )}
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-[11px]">
                      <span className="rounded-md bg-[#FFF1F2] px-2 py-0.5 font-semibold text-[#E11D48]">
                        {item.kind}
                      </span>
                      <span className="text-[#64748B] font-medium">{item.category}</span>
                      <span className="text-[#94A3B8]">
                        {new Date(item.createdAt).toLocaleDateString("en-IN")}
                      </span>
                    </div>
                    <p className="text-sm font-medium text-[#0F172A] line-clamp-1">
                      {item.caption || "(Media attachment)"}
                    </p>
                    <p className="text-xs text-[#64748B]">
                      {item.likeCount} likes · {item.commentCount} comments · {item.shareCount} shares
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2 shrink-0">
                  {statusTab !== "PUBLISHED" && (
                    <button
                      type="button"
                      onClick={() => void changeStatus(item.id, "PUBLISHED")}
                      className="inline-flex h-9 items-center gap-1 rounded-xl bg-[#F43F5E] px-3.5 text-xs font-semibold text-white hover:bg-[#E11D48]"
                    >
                      <Send className="h-3.5 w-3.5" /> Publish
                    </button>
                  )}
                  {statusTab === "PUBLISHED" && (
                    <button
                      type="button"
                      onClick={() => void changeStatus(item.id, "ARCHIVED")}
                      className="inline-flex h-9 items-center gap-1 rounded-xl border border-[#E2E8F0] bg-white px-3.5 text-xs font-semibold text-[#0F172A] hover:bg-[#F8FAFC]"
                    >
                      <Archive className="h-3.5 w-3.5" /> Archive
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => void deleteItem(item.id)}
                    className="inline-flex h-9 items-center gap-1 rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-3.5 text-xs font-semibold text-[#DC2626] hover:bg-[#FEE2E2]"
                  >
                    <Trash2 className="h-3.5 w-3.5" /> Delete
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}

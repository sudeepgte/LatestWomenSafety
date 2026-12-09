"use client";

import { useCallback, useEffect, useState } from "react";
import { Bookmark, Clapperboard, FolderPlus, Grid3X3, Heart, Pencil, Trash2 } from "lucide-react";
import { api } from "@/lib/api-client";
import { useToasts } from "@/components/ui/toast";
import { CommentsDrawer } from "@/components/creator-hub/comments-drawer";
import type { CreatorPost } from "@/components/creator-hub/types";

type SavedResponse = {
  collections: Array<{ id: string; name: string; itemCount: number }>;
  items: Array<{
    savedId: string;
    collectionId: string | null;
    savedAt: string;
    post: CreatorPost;
  }>;
};

export default function CreatorHubSavedPage() {
  const push = useToasts((s) => s.push);
  const [typeFilter, setTypeFilter] = useState<"ALL" | "POSTS" | "REELS">("ALL");
  const [collectionId, setCollectionId] = useState<string>("");
  const [newColName, setNewColName] = useState("");
  const [data, setData] = useState<SavedResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedPost, setSelectedPost] = useState<CreatorPost | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (typeFilter !== "ALL") params.set("type", typeFilter);
      if (collectionId) params.set("collectionId", collectionId);
      const res = await api<SavedResponse>(`/api/creator-hub/saved?${params.toString()}`);
      setData(res);
    } catch (err) {
      push(err instanceof Error ? err.message : "Failed to load saved content.", "err");
    } finally {
      setLoading(false);
    }
  }, [typeFilter, collectionId, push]);

  useEffect(() => {
    void load();
  }, [load]);

  const createCollection = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newColName.trim()) return;
    try {
      await api("/api/creator-hub/collections", {
        method: "POST",
        body: JSON.stringify({ name: newColName.trim() }),
      });
      setNewColName("");
      push("Collection created.");
      await load();
    } catch (err) {
      push(err instanceof Error ? err.message : "Could not create collection.", "err");
    }
  };

  const renameCollection = async (id: string, currentName: string) => {
    const next = window.prompt("Rename collection:", currentName);
    if (!next || !next.trim() || next.trim() === currentName) return;
    try {
      await api(`/api/creator-hub/collections/${id}`, {
        method: "PATCH",
        body: JSON.stringify({ name: next.trim() }),
      });
      push("Collection renamed.");
      await load();
    } catch (err) {
      push(err instanceof Error ? err.message : "Failed to rename collection.", "err");
    }
  };

  const deleteCollection = async (id: string) => {
    if (!window.confirm("Delete this collection? Saved posts will remain in All Saved.")) return;
    try {
      await api(`/api/creator-hub/collections/${id}`, { method: "DELETE" });
      if (collectionId === id) setCollectionId("");
      push("Collection deleted.");
      await load();
    } catch (err) {
      push(err instanceof Error ? err.message : "Failed to delete collection.", "err");
    }
  };

  const moveItem = async (savedId: string, nextColId: string) => {
    try {
      await api(`/api/creator-hub/saved/${savedId}/move`, {
        method: "PATCH",
        body: JSON.stringify({ collectionId: nextColId || null }),
      });
      push("Moved item.");
      await load();
    } catch (err) {
      push(err instanceof Error ? err.message : "Failed to move item.", "err");
    }
  };

  const unsave = async (postId: string) => {
    try {
      await api(`/api/creator-hub/posts/${postId}/save`, { method: "POST", body: JSON.stringify({}) });
      push("Removed from saved content.");
      await load();
    } catch (err) {
      push(err instanceof Error ? err.message : "Failed to unsave.", "err");
    }
  };

  return (
    <div className="mx-auto w-full max-w-5xl space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-[#0F172A]">Saved</h1>
          <p className="text-xs text-[#64748B]">
            Only you can see what you&apos;ve saved. Organize posts and reels into private collections.
          </p>
        </div>
      </div>

      {/* Collections Bar */}
      <div className="rounded-2xl border border-[#E2E8F0] bg-white p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setCollectionId("")}
              className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold transition ${
                collectionId === ""
                  ? "bg-[#F43F5E] text-white"
                  : "border border-[#E2E8F0] bg-[#F8FAFC] text-[#334155] hover:bg-[#FFF1F2]"
              }`}
            >
              All Saved
            </button>
            {(data?.collections || []).map((col) => (
              <div key={col.id} className="inline-flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setCollectionId(col.id)}
                  className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold transition ${
                    collectionId === col.id
                      ? "bg-[#F43F5E] text-white"
                      : "border border-[#E2E8F0] bg-[#F8FAFC] text-[#334155] hover:bg-[#FFF1F2]"
                  }`}
                >
                  {col.name} ({col.itemCount})
                </button>
                <button
                  type="button"
                  onClick={() => void renameCollection(col.id, col.name)}
                  aria-label="Rename collection"
                  className="rounded-lg p-1 text-[#64748B] hover:text-[#0F172A]"
                >
                  <Pencil className="h-3 w-3" />
                </button>
                <button
                  type="button"
                  onClick={() => void deleteCollection(col.id)}
                  aria-label="Delete collection"
                  className="rounded-lg p-1 text-[#64748B] hover:text-red-600"
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              </div>
            ))}
          </div>

          <form onSubmit={createCollection} className="flex gap-2">
            <input
              type="text"
              value={newColName}
              onChange={(e) => setNewColName(e.target.value)}
              placeholder="New collection..."
              className="h-9 min-h-[36px] !w-44 py-1 text-xs"
            />
            <button
              type="submit"
              className="inline-flex h-9 shrink-0 items-center gap-1 rounded-xl bg-[#0F172A] px-3.5 text-xs font-semibold text-white hover:bg-[#1E293B]"
            >
              <FolderPlus className="h-3.5 w-3.5" /> Create
            </button>
          </form>
        </div>

        {/* Type Filter */}
        <div className="flex gap-1 border-t border-[#F1F5F9] pt-2.5">
          {(["ALL", "POSTS", "REELS"] as const).map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setTypeFilter(f)}
              className={`rounded-lg px-3 py-1 text-xs font-semibold transition ${
                typeFilter === f ? "bg-[#FFF1F2] text-[#E11D48]" : "text-[#64748B] hover:text-[#0F172A]"
              }`}
            >
              {f === "ALL" ? "All" : f === "POSTS" ? "Posts" : "Reels"}
            </button>
          ))}
        </div>
      </div>

      {/* Saved Items Grid */}
      {loading ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          {[1, 2, 3].map((n) => (
            <div key={n} className="aspect-square animate-pulse rounded-xl bg-white border border-[#E2E8F0]" />
          ))}
        </div>
      ) : !data || data.items.length === 0 ? (
        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-12 text-center space-y-2">
          <Bookmark className="mx-auto h-9 w-9 text-[#F43F5E]" />
          <p className="text-sm font-bold text-[#0F172A]">No saved items yet</p>
          <p className="text-xs text-[#64748B]">
            Bookmark posts or reels from the feed to revisit them privately anytime.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          {data.items.map((item) => {
            const p = item.post;
            const first = p.media[0];
            const isReel = p.kind === "REEL";
            return (
              <div
                key={item.savedId}
                className="overflow-hidden rounded-xl border border-[#E2E8F0] bg-white flex flex-col"
              >
                <button
                  type="button"
                  onClick={() => setSelectedPost(p)}
                  className="group relative aspect-square w-full overflow-hidden bg-[#F8FAFC] text-left"
                >
                  {first ? (
                    first.mediaType === "VIDEO" ? (
                      <video src={first.url} muted preload="metadata" className="h-full w-full object-cover" />
                    ) : (
                      <img
                        src={first.url}
                        alt={p.caption || "Saved post"}
                        className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                      />
                    )
                  ) : (
                    <div className="flex h-full w-full flex-col justify-between p-3.5">
                      <span className="text-[10px] font-semibold text-[#E11D48]">{p.category}</span>
                      <p className="text-xs text-[#0F172A] line-clamp-4">{p.caption}</p>
                      <span className="text-[11px] text-[#64748B]">@{p.author.username}</span>
                    </div>
                  )}

                  <span className="absolute left-2 top-2 rounded-md bg-black/55 p-1 text-white">
                    {isReel ? <Clapperboard className="h-3.5 w-3.5" /> : <Grid3X3 className="h-3.5 w-3.5" />}
                  </span>

                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 to-transparent p-2.5 flex items-center justify-between text-white text-[11px]">
                    <span className="font-semibold truncate">@{p.author.username}</span>
                    <span className="inline-flex items-center gap-1 shrink-0">
                      <Heart className="h-3 w-3 fill-white" /> {p.likeCount}
                    </span>
                  </div>
                </button>

                <div className="flex items-center justify-between gap-2 p-2.5 border-t border-[#F1F5F9]">
                  <select
                    value={item.collectionId || ""}
                    onChange={(e) => void moveItem(item.savedId, e.target.value)}
                    aria-label="Move to collection"
                    className="min-h-[30px] h-7 flex-1 py-0 text-[11px]"
                  >
                    <option value="">All Saved</option>
                    {data.collections.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => void unsave(p.id)}
                    aria-label="Unsave item"
                    className="rounded-lg p-1.5 text-[#E11D48] hover:bg-[#FFF1F2]"
                  >
                    <Bookmark className="h-3.5 w-3.5 fill-[#F43F5E]" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <CommentsDrawer
        open={Boolean(selectedPost)}
        onClose={() => setSelectedPost(null)}
        postId={selectedPost?.id ?? null}
        post={selectedPost}
      />
    </div>
  );
}

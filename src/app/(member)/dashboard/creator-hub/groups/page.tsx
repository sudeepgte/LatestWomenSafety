"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Check, Loader2, Plus, Search, Users, X } from "lucide-react";
import { api } from "@/lib/api-client";
import { useToasts } from "@/components/ui/toast";
import { COMMUNITY_GROUP_CATEGORIES } from "@/validations/creator-hub";

type GroupSummary = {
  id: string;
  name: string;
  slug: string;
  description: string;
  category: string;
  privacy: "COMMUNITY" | "PRIVATE" | "INVITE_ONLY";
  memberCount: number;
  myRole: string | null;
  isMember: boolean;
  hasPendingRequest: boolean;
};

type GroupInvitation = {
  id: string;
  group: { id: string; name: string; category: string; privacy: string; memberCount: number };
  inviterName: string;
  createdAt: string;
};

export default function CreatorHubGroupsPage() {
  const push = useToasts((s) => s.push);
  const [tab, setTab] = useState<"my" | "discover">("my");
  const [q, setQ] = useState("");
  const [category, setCategory] = useState("ALL");
  const [loading, setLoading] = useState(true);
  const [groups, setGroups] = useState<GroupSummary[]>([]);
  const [invitations, setInvitations] = useState<GroupInvitation[]>([]);

  // Create Group Modal
  const [createOpen, setCreateOpen] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [newCategory, setNewCategory] = useState<string>(COMMUNITY_GROUP_CATEGORIES[0]);
  const [privacy, setPrivacy] = useState<"COMMUNITY" | "PRIVATE" | "INVITE_ONLY">("COMMUNITY");
  const [guidelines, setGuidelines] = useState("");
  const [creating, setCreating] = useState(false);

  const loadGroups = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (tab === "my") params.set("filter", "my");
      if (q.trim()) params.set("q", q.trim());
      if (category !== "ALL") params.set("category", category);
      const res = await api<{ groups: GroupSummary[]; invitations: GroupInvitation[] }>(
        `/api/creator-hub/groups?${params.toString()}`,
      );
      setGroups(res.groups);
      setInvitations(res.invitations);
    } catch (err) {
      push(err instanceof Error ? err.message : "Failed to load groups.", "err");
    } finally {
      setLoading(false);
    }
  }, [tab, q, category, push]);

  useEffect(() => {
    void loadGroups();
  }, [loadGroups]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    try {
      await api("/api/creator-hub/groups", {
        method: "POST",
        body: JSON.stringify({
          name: name.trim(),
          description: description.trim(),
          category: newCategory,
          privacy,
          guidelines: guidelines.trim() || null,
        }),
      });
      push("Community group created!");
      setCreateOpen(false);
      setName("");
      setDescription("");
      setGuidelines("");
      setTab("my");
      await loadGroups();
    } catch (err) {
      push(err instanceof Error ? err.message : "Could not create group.", "err");
    } finally {
      setCreating(false);
    }
  };

  const joinGroup = async (groupId: string) => {
    try {
      const res = await api<{ joined: boolean; status: string }>(
        `/api/creator-hub/groups/${groupId}/join`,
        { method: "POST", body: JSON.stringify({}) },
      );
      push(res.joined ? "Joined community group!" : "Join request sent for approval.");
      await loadGroups();
    } catch (err) {
      push(err instanceof Error ? err.message : "Failed to join group.", "err");
    }
  };

  const respondInvite = async (inviteId: string, decision: "ACCEPT" | "REJECT") => {
    try {
      await api(`/api/creator-hub/group-invites/${inviteId}/respond`, {
        method: "POST",
        body: JSON.stringify({ decision }),
      });
      push(decision === "ACCEPT" ? "Invitation accepted!" : "Invitation declined.");
      await loadGroups();
    } catch (err) {
      push(err instanceof Error ? err.message : "Failed to respond to invitation.", "err");
    }
  };

  return (
    <div className="mx-auto w-full max-w-5xl space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-[#0F172A]">Communities</h1>
          <p className="text-xs text-[#64748B]">
            Join women-led support circles, safety networks, and interest communities.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setCreateOpen(true)}
          className="inline-flex h-11 items-center gap-1.5 rounded-xl bg-[#F43F5E] px-4 text-xs font-semibold text-white hover:bg-[#E11D48]"
        >
          <Plus className="h-4 w-4" /> Create Group
        </button>
      </div>

      {/* Pending Invitations */}
      {invitations.length > 0 && (
        <section className="rounded-2xl border border-[#FECDD3] bg-[#FFF1F2]/60 p-4 space-y-3">
          <h2 className="text-sm font-bold text-[#0F172A]">
            Pending Group Invitations ({invitations.length})
          </h2>
          <div className="grid gap-3 sm:grid-cols-2">
            {invitations.map((inv) => (
              <div
                key={inv.id}
                className="flex items-center justify-between gap-3 rounded-xl border border-[#FECDD3] bg-white p-3"
              >
                <div className="min-w-0">
                  <p className="text-sm font-bold text-[#0F172A] truncate">{inv.group.name}</p>
                  <p className="text-xs text-[#64748B] truncate">
                    Invited by {inv.inviterName} · {inv.group.category}
                  </p>
                </div>
                <div className="flex shrink-0 gap-1.5">
                  <button
                    type="button"
                    onClick={() => void respondInvite(inv.id, "ACCEPT")}
                    className="inline-flex h-8 items-center gap-1 rounded-lg bg-[#16A34A] px-2.5 text-xs font-semibold text-white"
                  >
                    <Check className="h-3.5 w-3.5" /> Accept
                  </button>
                  <button
                    type="button"
                    onClick={() => void respondInvite(inv.id, "REJECT")}
                    className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#E2E8F0] bg-white px-2.5 text-xs font-semibold text-[#334155]"
                  >
                    Decline
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Tabs & Filters */}
      <div className="flex flex-col gap-3 rounded-2xl border border-[#E2E8F0] bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setTab("my")}
            className={`rounded-xl px-4 py-2 text-xs font-semibold ${
              tab === "my" ? "bg-[#F43F5E] text-white" : "text-[#64748B] hover:bg-[#F8FAFC]"
            }`}
          >
            My Groups
          </button>
          <button
            type="button"
            onClick={() => setTab("discover")}
            className={`rounded-xl px-4 py-2 text-xs font-semibold ${
              tab === "discover" ? "bg-[#F43F5E] text-white" : "text-[#64748B] hover:bg-[#F8FAFC]"
            }`}
          >
            Discover Communities
          </button>
        </div>

        <div className="flex flex-col sm:flex-row gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#94A3B8]" />
            <input
              type="search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search groups..."
              className="has-left-icon min-h-[38px] py-1.5 text-xs"
            />
          </div>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="min-h-[38px] py-1.5 text-xs !w-full sm:!w-48 shrink-0"
          >
            <option value="ALL">All Categories</option>
            {COMMUNITY_GROUP_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>
      </div>

      {loading ? (
        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-10 text-center text-sm text-[#64748B]">
          Loading community groups...
        </div>
      ) : groups.length === 0 ? (
        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-10 text-center space-y-2">
          <Users className="mx-auto h-9 w-9 text-[#F43F5E]" />
          <p className="text-sm font-bold text-[#0F172A]">
            {tab === "my" ? "You haven't joined any groups yet" : "No communities match your search"}
          </p>
          <p className="text-xs text-[#64748B]">
            Switch to Discover Communities or create your own group to connect with members.
          </p>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {groups.map((g) => (
            <article
              key={g.id}
              className="flex flex-col justify-between rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-2xs space-y-4"
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded-full bg-[#FFF1F2] border border-[#FECDD3] px-2.5 py-0.5 text-[11px] font-semibold text-[#E11D48]">
                    {g.category}
                  </span>
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-[#334155]">
                    {g.privacy.replaceAll("_", " ")}
                  </span>
                </div>
                <Link
                  href={`/dashboard/creator-hub/groups/${g.id}`}
                  className="block text-base font-bold text-[#0F172A] hover:text-[#E11D48]"
                >
                  {g.name}
                </Link>
                <p className="text-xs text-[#334155] line-clamp-2">{g.description}</p>
              </div>

              <div className="flex items-center justify-between border-t border-[#F1F5F9] pt-3">
                <span className="text-xs font-semibold text-[#64748B]">
                  {g.memberCount} {g.memberCount === 1 ? "member" : "members"}
                </span>
                {g.isMember ? (
                  <Link
                    href={`/dashboard/creator-hub/groups/${g.id}`}
                    className="inline-flex h-9 items-center rounded-xl bg-[#0F172A] px-3.5 text-xs font-semibold text-white hover:opacity-90"
                  >
                    Open Group
                  </Link>
                ) : g.hasPendingRequest ? (
                  <span className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-700">
                    Requested
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => void joinGroup(g.id)}
                    className="inline-flex h-9 items-center rounded-xl bg-[#F43F5E] px-3.5 text-xs font-semibold text-white hover:bg-[#E11D48]"
                  >
                    {g.privacy === "COMMUNITY" ? "Join Group" : "Request to Join"}
                  </button>
                )}
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Create Group Modal */}
      {createOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#0F172A]/50 p-0 sm:p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label="Create Community Group"
        >
          <div className="w-full sm:max-w-lg rounded-t-2xl sm:rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-xl space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-[#F1F5F9] pb-3">
              <h2 className="text-base font-bold text-[#0F172A]">Create Community Group</h2>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="rounded-lg p-1 text-[#64748B] hover:bg-[#F8FAFC]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleCreate} className="space-y-3">
              <div>
                <label className="text-xs font-semibold text-[#0F172A]">Group Name</label>
                <input
                  type="text"
                  required
                  minLength={3}
                  maxLength={80}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g., Bangalore Women Safety Network"
                  className="mt-1 text-sm"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-[#0F172A]">Description</label>
                <textarea
                  required
                  minLength={10}
                  maxLength={1000}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Describe the purpose and topics of this community..."
                  rows={3}
                  className="mt-1 text-sm"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-[#0F172A]">Category</label>
                  <select
                    value={newCategory}
                    onChange={(e) => setNewCategory(e.target.value)}
                    className="mt-1 text-xs"
                  >
                    {COMMUNITY_GROUP_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-xs font-semibold text-[#0F172A]">Privacy Type</label>
                  <select
                    value={privacy}
                    onChange={(e) =>
                      setPrivacy(e.target.value as "COMMUNITY" | "PRIVATE" | "INVITE_ONLY")
                    }
                    className="mt-1 text-xs"
                  >
                    <option value="COMMUNITY">Community-visible (Instant Join)</option>
                    <option value="PRIVATE">Private (Approval Required)</option>
                    <option value="INVITE_ONLY">Invite-only</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-[#0F172A]">
                  Community Guidelines (optional)
                </label>
                <textarea
                  value={guidelines}
                  onChange={(e) => setGuidelines(e.target.value)}
                  placeholder="Respectful dialogue, no spam, protect member privacy..."
                  rows={2}
                  className="mt-1 text-xs"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setCreateOpen(false)}
                  className="h-10 rounded-xl border border-[#E2E8F0] px-4 text-xs font-semibold text-[#334155]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#F43F5E] px-5 text-xs font-semibold text-white hover:bg-[#E11D48] disabled:opacity-50"
                >
                  {creating ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
                  Create Group
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

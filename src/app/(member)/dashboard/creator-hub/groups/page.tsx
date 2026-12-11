"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  Check,
  Compass,
  Globe,
  Lock,
  LogOut,
  MessageSquare,
  MoreHorizontal,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  UserCheck,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import { api } from "@/lib/api-client";
import { useToasts } from "@/components/ui/toast";
import { ConfirmDialog } from "@/components/creator-hub/confirm-dialog";
import { GroupFormModal, type GroupFormInitialData } from "@/components/creator-hub/group-form-modal";
import { COMMUNITY_GROUP_CATEGORIES } from "@/validations/creator-hub";

type GroupSummary = {
  id: string;
  name: string;
  slug: string;
  description: string;
  category: string;
  privacy: "COMMUNITY" | "PRIVATE" | "INVITE_ONLY";
  memberCount: number;
  avatarUrl: string | null;
  coverUrl: string | null;
  myRole: "OWNER" | "ADMIN" | "MODERATOR" | "MEMBER" | null;
  isMember: boolean;
  hasPendingRequest: boolean;
};

type GroupInvitation = {
  id: string;
  group: { id: string; name: string; category: string; privacy: string; memberCount: number };
  inviterName: string;
  createdAt: string;
};

const PRIVACY_META: Record<
  GroupSummary["privacy"],
  { label: string; Icon: typeof Globe }
> = {
  COMMUNITY: { label: "Public", Icon: Globe },
  PRIVATE: { label: "Private", Icon: Lock },
  INVITE_ONLY: { label: "Invite Only", Icon: UserCheck },
};

const ROLE_LABELS: Record<string, string> = {
  OWNER: "Owner",
  ADMIN: "Admin",
  MODERATOR: "Moderator",
  MEMBER: "Member",
};

export default function CreatorHubGroupsPage() {
  const push = useToasts((s) => s.push);
  const [tab, setTab] = useState<"my" | "discover">("my");
  const [q, setQ] = useState("");
  const [category, setCategory] = useState("ALL");
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [groups, setGroups] = useState<GroupSummary[]>([]);
  const [invitations, setInvitations] = useState<GroupInvitation[]>([]);
  const [counts, setCounts] = useState<{ my: number; discover: number } | null>(null);

  // Modals & Menus
  const [formOpen, setFormOpen] = useState(false);
  const [formMode, setFormMode] = useState<"create" | "edit">("create");
  const [editTarget, setEditTarget] = useState<GroupFormInitialData | null>(null);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [confirmState, setConfirmState] = useState<{
    type: "leave" | "delete";
    group: GroupSummary;
  } | null>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);
  const [joiningId, setJoiningId] = useState<string | null>(null);

  const loadGroups = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const params = new URLSearchParams();
      if (tab === "my") params.set("filter", "my");
      if (q.trim()) params.set("q", q.trim());
      if (category !== "ALL") params.set("category", category);
      const res = await api<{
        counts?: { my: number; discover: number };
        groups: GroupSummary[];
        invitations: GroupInvitation[];
      }>(`/api/creator-hub/groups?${params.toString()}`);
      setGroups(res.groups);
      setInvitations(res.invitations);
      if (res.counts) setCounts(res.counts);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to load communities.";
      setLoadError(msg);
      push(msg, "err");
    } finally {
      setLoading(false);
    }
  }, [tab, q, category, push]);

  useEffect(() => {
    void loadGroups();
  }, [loadGroups]);

  // Close open card menu when clicking outside
  useEffect(() => {
    if (!openMenuId) return;
    const close = () => setOpenMenuId(null);
    window.addEventListener("click", close);
    return () => window.removeEventListener("click", close);
  }, [openMenuId]);

  const joinGroup = async (groupId: string) => {
    setJoiningId(groupId);
    try {
      const res = await api<{ joined: boolean; status: string }>(
        `/api/creator-hub/groups/${groupId}/join`,
        { method: "POST", body: JSON.stringify({}) },
      );
      push(res.joined ? "Joined community group!" : "Join request sent for approval.", "ok");
      await loadGroups();
    } catch (err) {
      push(err instanceof Error ? err.message : "Failed to join group.", "err");
    } finally {
      setJoiningId(null);
    }
  };

  const respondInvite = async (inviteId: string, decision: "ACCEPT" | "REJECT") => {
    try {
      await api(`/api/creator-hub/group-invites/${inviteId}/respond`, {
        method: "POST",
        body: JSON.stringify({ decision }),
      });
      push(decision === "ACCEPT" ? "Invitation accepted!" : "Invitation declined.", "ok");
      await loadGroups();
    } catch (err) {
      push(err instanceof Error ? err.message : "Failed to respond to invitation.", "err");
    }
  };

  const executeConfirm = async () => {
    if (!confirmState) return;
    setConfirmBusy(true);
    try {
      if (confirmState.type === "leave") {
        await api(`/api/creator-hub/groups/${confirmState.group.id}/leave`, { method: "POST" });
        push(`Left "${confirmState.group.name}".`, "ok");
      } else {
        await api(`/api/creator-hub/groups/${confirmState.group.id}`, { method: "DELETE" });
        push(`Deleted "${confirmState.group.name}".`, "ok");
      }
      setConfirmState(null);
      await loadGroups();
    } catch (err) {
      push(err instanceof Error ? err.message : "Action failed.", "err");
    } finally {
      setConfirmBusy(false);
    }
  };

  const hasActiveFilters = Boolean(q.trim()) || category !== "ALL";

  const clearFilters = () => {
    setQ("");
    setCategory("ALL");
  };

  const openCreateModal = () => {
    setFormMode("create");
    setEditTarget(null);
    setFormOpen(true);
  };

  const openEditModal = (g: GroupSummary) => {
    setFormMode("edit");
    setEditTarget({
      id: g.id,
      name: g.name,
      description: g.description,
      category: g.category,
      privacy: g.privacy,
      avatarUrl: g.avatarUrl,
    });
    setFormOpen(true);
  };

  return (
    <div className="w-full space-y-5">
      {/* Compact Premium Communities Header */}
      <div className="flex flex-col gap-3.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FFF1F2] text-[#F43F5E] border border-[#FECDD3]">
            <Users className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-[26px] sm:text-[30px] font-bold tracking-tight text-[#0F172A] leading-tight">
              Communities
            </h1>
            <p className="mt-0.5 text-sm text-[#64748B]">
              Connect with like-minded women, share experiences and grow together.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex h-11 shrink-0 items-center justify-center gap-1.5 rounded-xl bg-[#F43F5E] px-4 text-xs sm:text-sm font-semibold text-white hover:bg-[#E11D48] active:scale-[0.99] transition shadow-xs"
        >
          <Plus className="h-4 w-4" /> Create Group
        </button>
      </div>

      {/* Pending Group Invitations */}
      {invitations.length > 0 && (
        <section className="rounded-2xl border border-[#FECDD3] bg-[#FFF1F2]/70 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-[#0F172A]">
              Pending Group Invitations ({invitations.length})
            </h2>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {invitations.map((inv) => (
              <div
                key={inv.id}
                className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-3 rounded-xl border border-[#FECDD3] bg-white p-3.5"
              >
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-[#0F172A] truncate">{inv.group.name}</p>
                  <p className="text-xs text-[#64748B] truncate">
                    Invited by {inv.inviterName} · {inv.group.category}
                  </p>
                </div>
                <div className="flex shrink-0 gap-2">
                  <button
                    type="button"
                    onClick={() => void respondInvite(inv.id, "ACCEPT")}
                    className="inline-flex h-9 items-center gap-1 rounded-xl bg-[#F43F5E] px-3 text-xs font-semibold text-white hover:bg-[#E11D48] transition"
                  >
                    <Check className="h-3.5 w-3.5" /> Accept
                  </button>
                  <button
                    type="button"
                    onClick={() => void respondInvite(inv.id, "REJECT")}
                    className="inline-flex h-9 items-center rounded-xl border border-[#E2E8F0] bg-white px-3 text-xs font-semibold text-[#334155] hover:bg-[#F8FAFC] transition"
                  >
                    Decline
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Compact Toolbar: Segmented Tabs + Search + Category Dropdown */}
      <div className="space-y-3">
        <div className="flex flex-col gap-3 rounded-2xl border border-[#E2E8F0] bg-white p-3 lg:flex-row lg:items-center lg:justify-between shadow-2xs">
          {/* Tabs */}
          <div className="inline-flex rounded-xl bg-[#F8FAFC] p-1 border border-[#E2E8F0] self-start">
            <button
              type="button"
              onClick={() => setTab("my")}
              className={`inline-flex h-9 items-center gap-1.5 rounded-lg px-3.5 text-xs font-semibold transition ${
                tab === "my"
                  ? "bg-[#FFF1F2] text-[#E11D48] border border-[#FECDD3] shadow-2xs"
                  : "text-[#64748B] hover:text-[#0F172A]"
              }`}
            >
              <Users className="h-3.5 w-3.5" />
              <span>My Groups{counts ? ` (${counts.my})` : ""}</span>
            </button>
            <button
              type="button"
              onClick={() => setTab("discover")}
              className={`inline-flex h-9 items-center gap-1.5 rounded-lg px-3.5 text-xs font-semibold transition ${
                tab === "discover"
                  ? "bg-[#FFF1F2] text-[#E11D48] border border-[#FECDD3] shadow-2xs"
                  : "text-[#64748B] hover:text-[#0F172A]"
              }`}
            >
              <Compass className="h-3.5 w-3.5" />
              <span>Discover Communities{counts ? ` (${counts.discover})` : ""}</span>
            </button>
          </div>

          {/* Search & Category */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 lg:flex-1 lg:max-w-xl lg:justify-end">
            <div className="relative flex-1 min-w-0">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#94A3B8]" />
              <input
                type="search"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Search communities..."
                aria-label="Search communities"
                className="has-left-icon has-right-icon !min-h-[42px] py-1.5 text-xs sm:text-sm"
              />
              {q && (
                <button
                  type="button"
                  onClick={() => setQ("")}
                  aria-label="Clear search"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-[#64748B] hover:bg-[#F1F5F9]"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              aria-label="Filter by category"
              className="!min-h-[42px] py-1.5 text-xs font-medium !w-full sm:!w-52 shrink-0"
            >
              <option value="ALL">All Categories</option>
              {COMMUNITY_GROUP_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={clearFilters}
                className="inline-flex h-[42px] shrink-0 items-center justify-center rounded-xl border border-[#FECDD3] bg-[#FFF1F2] px-3 text-xs font-semibold text-[#E11D48] hover:bg-[#FFE4E6] transition"
              >
                Clear
              </button>
            )}
          </div>
        </div>

        {/* Compact Category Discovery Chips */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
          <button
            type="button"
            onClick={() => setCategory("ALL")}
            className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold border transition ${
              category === "ALL"
                ? "bg-[#FFF1F2] border-[#FECDD3] text-[#E11D48]"
                : "bg-white border-[#E2E8F0] text-[#64748B] hover:border-[#FECDD3] hover:text-[#0F172A]"
            }`}
          >
            All Communities
          </button>
          {COMMUNITY_GROUP_CATEGORIES.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setCategory(c)}
              className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold border transition ${
                category === c
                  ? "bg-[#FFF1F2] border-[#FECDD3] text-[#E11D48]"
                  : "bg-white border-[#E2E8F0] text-[#64748B] hover:border-[#FECDD3] hover:text-[#0F172A]"
              }`}
            >
              {c}
            </button>
          ))}
        </div>
      </div>

      {/* Content Area: Loading / Error / Empty / Grid */}
      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div
              key={i}
              className="h-52 animate-pulse rounded-2xl border border-[#E2E8F0] bg-white p-5"
            />
          ))}
        </div>
      ) : loadError ? (
        <div className="rounded-2xl border border-[#FECDD3] bg-white p-8 text-center space-y-3">
          <AlertCircle className="mx-auto h-8 w-8 text-[#E11D48]" />
          <div className="space-y-1">
            <p className="text-sm font-bold text-[#0F172A]">Unable to load communities</p>
            <p className="text-xs text-[#64748B]">{loadError}</p>
          </div>
          <button
            type="button"
            onClick={() => void loadGroups()}
            className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#F43F5E] px-4 text-xs font-semibold text-white hover:bg-[#E11D48]"
          >
            <RefreshCw className="h-3.5 w-3.5" /> Retry
          </button>
        </div>
      ) : groups.length === 0 ? (
        hasActiveFilters ? (
          <div className="rounded-2xl border border-[#E2E8F0] bg-white p-9 text-center space-y-3 shadow-2xs">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#FFF1F2] text-[#F43F5E] border border-[#FECDD3]">
              <Search className="h-5 w-5" />
            </div>
            <div className="space-y-1">
              <p className="text-base font-bold text-[#0F172A]">No communities found</p>
              <p className="text-xs text-[#64748B]">
                Try a different name or adjust your selected category.
              </p>
            </div>
            <button
              type="button"
              onClick={clearFilters}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[#FECDD3] bg-[#FFF1F2] px-4 text-xs font-semibold text-[#E11D48] hover:bg-[#FFE4E6] transition"
            >
              Clear Filters
            </button>
          </div>
        ) : tab === "my" ? (
          <div className="rounded-2xl border border-[#E2E8F0] bg-white p-9 text-center space-y-4 shadow-2xs">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#FFF1F2] text-[#F43F5E] border border-[#FECDD3]">
              <Users className="h-6 w-6" />
            </div>
            <div className="space-y-1 max-w-md mx-auto">
              <h2 className="text-base font-bold text-[#0F172A]">
                Find your people. Build your community.
              </h2>
              <p className="text-xs leading-relaxed text-[#64748B]">
                Discover communities that share your interests, or create your own space to connect with others.
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={() => setTab("discover")}
                className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#F43F5E] px-4 text-xs font-semibold text-white hover:bg-[#E11D48] transition shadow-xs"
              >
                <Compass className="h-4 w-4" /> Discover Communities
              </button>
              <button
                type="button"
                onClick={openCreateModal}
                className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[#FECDD3] bg-white px-4 text-xs font-semibold text-[#E11D48] hover:bg-[#FFF1F2] transition"
              >
                <Plus className="h-4 w-4" /> Create a Group
              </button>
            </div>
          </div>
        ) : (
          <div className="rounded-2xl border border-[#E2E8F0] bg-white p-9 text-center space-y-3 shadow-2xs">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#FFF1F2] text-[#F43F5E] border border-[#FECDD3]">
              <Compass className="h-6 w-6" />
            </div>
            <div className="space-y-1">
              <p className="text-base font-bold text-[#0F172A]">No communities to discover yet</p>
              <p className="text-xs text-[#64748B]">
                Be the first to start a supportive women-led community group.
              </p>
            </div>
            <button
              type="button"
              onClick={openCreateModal}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#F43F5E] px-4 text-xs font-semibold text-white hover:bg-[#E11D48] transition"
            >
              <Plus className="h-4 w-4" /> Create a Group
            </button>
          </div>
        )
      ) : (
        <div
          className={`grid gap-4 ${
            tab === "discover"
              ? "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
              : "grid-cols-1 md:grid-cols-2 xl:grid-cols-3"
          }`}
        >
          {groups.map((g) => {
            const priv = PRIVACY_META[g.privacy] ?? PRIVACY_META.COMMUNITY;
            const PrivIcon = priv.Icon;
            const isOwner = g.myRole === "OWNER";
            const isAdmin = isOwner || g.myRole === "ADMIN";
            const isMod = isAdmin || g.myRole === "MODERATOR";

            return (
              <article
                key={g.id}
                className="relative flex flex-col justify-between rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-2xs transition hover:border-[#FECDD3] hover:shadow-sm space-y-4"
              >
                {/* Top: Group Avatar + Title + Badges + More Menu */}
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-full border border-[#FECDD3] bg-[#FFF1F2]">
                        {g.avatarUrl ? (
                          <img
                            src={g.avatarUrl}
                            alt={g.name}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <Users className="h-5 w-5 text-[#F43F5E]" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <Link
                          href={`/dashboard/creator-hub/groups/${g.id}`}
                          className="block truncate text-base font-semibold text-[#0F172A] hover:text-[#E11D48] transition"
                        >
                          {g.name}
                        </Link>
                        <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-[#64748B]">
                          <span className="inline-flex items-center gap-1">
                            <PrivIcon className="h-3 w-3" /> {priv.label}
                          </span>
                          <span>·</span>
                          <span>
                            {g.memberCount} {g.memberCount === 1 ? "member" : "members"}
                          </span>
                        </div>
                      </div>
                    </div>

                    {g.isMember && (
                      <div className="relative shrink-0">
                        <button
                          type="button"
                          aria-label={`More options for ${g.name}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            setOpenMenuId((cur) => (cur === g.id ? null : g.id));
                          }}
                          className="flex h-8 w-8 items-center justify-center rounded-lg text-[#64748B] hover:bg-[#F8FAFC] hover:text-[#0F172A] transition"
                        >
                          <MoreHorizontal className="h-4 w-4" />
                        </button>

                        {openMenuId === g.id && (
                          <div
                            onClick={(e) => e.stopPropagation()}
                            className="absolute right-0 top-9 z-20 w-44 rounded-xl border border-[#E2E8F0] bg-white p-1.5 shadow-lg text-xs"
                          >
                            {isAdmin && (
                              <button
                                type="button"
                                onClick={() => {
                                  setOpenMenuId(null);
                                  openEditModal(g);
                                }}
                                className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left font-medium text-[#334155] hover:bg-[#FFF1F2] hover:text-[#E11D48]"
                              >
                                <Pencil className="h-3.5 w-3.5" /> Edit Group
                              </button>
                            )}
                            {isMod && (
                              <Link
                                href={`/dashboard/creator-hub/groups/${g.id}?tab=manage`}
                                onClick={() => setOpenMenuId(null)}
                                className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left font-medium text-[#334155] hover:bg-[#FFF1F2] hover:text-[#E11D48]"
                              >
                                <UserPlus className="h-3.5 w-3.5" /> Invite &amp; Manage
                              </Link>
                            )}
                            {!isOwner && (
                              <button
                                type="button"
                                onClick={() => {
                                  setOpenMenuId(null);
                                  setConfirmState({ type: "leave", group: g });
                                }}
                                className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left font-medium text-[#334155] hover:bg-[#FFF1F2] hover:text-[#E11D48]"
                              >
                                <LogOut className="h-3.5 w-3.5" /> Leave Group
                              </button>
                            )}
                            {isOwner && (
                              <button
                                type="button"
                                onClick={() => {
                                  setOpenMenuId(null);
                                  setConfirmState({ type: "delete", group: g });
                                }}
                                className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left font-medium text-[#DC2626] hover:bg-red-50"
                              >
                                <Trash2 className="h-3.5 w-3.5" /> Delete Group
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Category & Membership Role Badges */}
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="rounded-full bg-[#FFF1F2] border border-[#FECDD3] px-2.5 py-0.5 text-[11px] font-semibold text-[#E11D48]">
                      {g.category}
                    </span>
                    {g.myRole && (
                      <span className="rounded-full bg-[#F8FAFC] border border-[#E2E8F0] px-2.5 py-0.5 text-[11px] font-semibold text-[#334155]">
                        {ROLE_LABELS[g.myRole] ?? g.myRole}
                      </span>
                    )}
                    {!g.isMember && g.hasPendingRequest && (
                      <span className="rounded-full bg-amber-50 border border-amber-200 px-2.5 py-0.5 text-[11px] font-semibold text-amber-700">
                        Request Pending
                      </span>
                    )}
                  </div>

                  <p className="text-xs leading-relaxed text-[#334155] line-clamp-2">
                    {g.description}
                  </p>
                </div>

                {/* Footer Actions */}
                <div className="flex items-center justify-between gap-2 border-t border-[#F1F5F9] pt-3">
                  {g.isMember ? (
                    <>
                      <Link
                        href={`/dashboard/creator-hub/groups/${g.id}`}
                        className="inline-flex h-9 flex-1 items-center justify-center rounded-xl border border-[#E2E8F0] bg-white px-3 text-xs font-semibold text-[#0F172A] hover:border-[#FECDD3] hover:text-[#E11D48] transition"
                      >
                        View Group
                      </Link>
                      <Link
                        href={`/dashboard/creator-hub/groups/${g.id}?tab=chat`}
                        className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#F43F5E] px-3 text-xs font-semibold text-white hover:bg-[#E11D48] transition"
                      >
                        <MessageSquare className="h-3.5 w-3.5" /> Open Chat
                      </Link>
                    </>
                  ) : g.hasPendingRequest ? (
                    <>
                      <Link
                        href={`/dashboard/creator-hub/groups/${g.id}`}
                        className="inline-flex h-9 flex-1 items-center justify-center rounded-xl border border-[#E2E8F0] bg-white px-3 text-xs font-semibold text-[#334155] hover:border-[#FECDD3] transition"
                      >
                        View Community
                      </Link>
                      <span className="inline-flex h-9 items-center justify-center rounded-xl border border-amber-200 bg-amber-50 px-3 text-xs font-semibold text-amber-700">
                        Requested
                      </span>
                    </>
                  ) : (
                    <>
                      <Link
                        href={`/dashboard/creator-hub/groups/${g.id}`}
                        className="inline-flex h-9 flex-1 items-center justify-center rounded-xl border border-[#E2E8F0] bg-white px-3 text-xs font-semibold text-[#334155] hover:border-[#FECDD3] hover:text-[#E11D48] transition"
                      >
                        View Community
                      </Link>
                      <button
                        type="button"
                        disabled={joiningId === g.id}
                        onClick={() => void joinGroup(g.id)}
                        className="inline-flex h-9 flex-1 items-center justify-center rounded-xl bg-[#F43F5E] px-3 text-xs font-semibold text-white hover:bg-[#E11D48] disabled:opacity-50 transition"
                      >
                        {g.privacy === "COMMUNITY" ? "Join Group" : "Request to Join"}
                      </button>
                    </>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Create / Edit Group Modal */}
      <GroupFormModal
        open={formOpen}
        mode={formMode}
        initialData={editTarget}
        onClose={() => setFormOpen(false)}
        onSaved={() => void loadGroups()}
      />

      {/* Leave / Delete Confirmation Dialog */}
      <ConfirmDialog
        open={Boolean(confirmState)}
        title={
          confirmState?.type === "delete"
            ? `Delete "${confirmState.group.name}"?`
            : `Leave "${confirmState?.group.name}"?`
        }
        description={
          confirmState?.type === "delete"
            ? "This will permanently archive the group and remove access to its discussions and chat."
            : "You will no longer receive group updates or access its private discussions unless you rejoin."
        }
        confirmLabel={confirmState?.type === "delete" ? "Delete Group" : "Leave Group"}
        destructive={confirmState?.type === "delete"}
        loading={confirmBusy}
        onConfirm={() => void executeConfirm()}
        onCancel={() => setConfirmState(null)}
      />
    </div>
  );
}

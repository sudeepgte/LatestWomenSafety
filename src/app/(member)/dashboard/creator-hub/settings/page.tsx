"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  AtSign,
  Ban,
  Check,
  ChevronRight,
  CircleDot,
  FileText,
  Film,
  Heart,
  HelpCircle,
  Loader2,
  Lock,
  MessageCircle,
  MessageSquare,
  RefreshCw,
  Search,
  Shield,
  ShieldCheck,
  UserPlus,
  Users,
  VolumeX,
  X,
} from "lucide-react";
import { api } from "@/lib/api-client";
import { useToasts } from "@/components/ui/toast";
import { CreatorAvatar } from "@/components/creator-hub/avatar";
import { ConfirmDialog } from "@/components/creator-hub/confirm-dialog";

type AudienceOption = "FOLLOWERS" | "COMMUNITY" | "ONLY_ME" | "GROUP";
type MessageReqOption = "MUTUALS" | "FOLLOWERS" | "COMMUNITY" | "NONE";
type CommentOption = "FOLLOWERS" | "EVERYONE" | "NONE";
type InteractionOption = "FOLLOWERS" | "COMMUNITY" | "NONE";

type PrivacySettings = {
  accountPrivacy: "PRIVATE" | "COMMUNITY";
  defaultPostAudience: AudienceOption;
  defaultReelAudience: AudienceOption;
  defaultStoryAudience: AudienceOption;
  allowMessageRequests: MessageReqOption;
  allowComments: CommentOption;
  allowGroupInvites: InteractionOption;
  allowMentions: InteractionOption;
  allowStoryReplies: InteractionOption;
  allowStoryReactions: InteractionOption;
  allowCalls?: "MUTUALS" | "FOLLOWERS" | "COMMUNITY" | "NONE";
  showActivityStatus?: boolean;
  showReadReceipts?: boolean;
};

type SafetyMember = {
  userId: string;
  displayName: string;
  username: string;
  avatarUrl?: string | null;
};

type SafetyLists = {
  blocked: SafetyMember[];
  muted: SafetyMember[];
};

type ChoiceDef = {
  value: string;
  label: string;
  description: string;
};

type SelectionModalConfig = {
  key: keyof PrivacySettings;
  title: string;
  subtitle: string;
  choices: ChoiceDef[];
};

const AUDIENCE_CHOICES: ChoiceDef[] = [
  {
    value: "FOLLOWERS",
    label: "Approved Followers Only",
    description: "Only members you have approved to follow you can see this content.",
  },
  {
    value: "COMMUNITY",
    label: "Community Members",
    description: "Eligible active Creator Hub members can discover and view this content.",
  },
  {
    value: "ONLY_ME",
    label: "Only Me",
    description: "Private to you only. Hidden from feeds, explore, and other members.",
  },
];

const MESSAGE_REQ_CHOICES: ChoiceDef[] = [
  {
    value: "MUTUALS",
    label: "Mutual Followers Only",
    description: "Only members who follow you and whom you follow back can message you directly.",
  },
  {
    value: "FOLLOWERS",
    label: "Approved Followers",
    description: "Members you have approved to follow you can send message requests.",
  },
  {
    value: "COMMUNITY",
    label: "Community Members (Request)",
    description: "Any active Creator Hub member can send a message request for your approval.",
  },
  {
    value: "NONE",
    label: "No Message Requests",
    description: "Block new direct-message requests. Existing active conversations are preserved.",
  },
];

const COMMENT_CHOICES: ChoiceDef[] = [
  {
    value: "FOLLOWERS",
    label: "Approved Followers Only",
    description: "Only your approved followers can comment on your posts and reels.",
  },
  {
    value: "EVERYONE",
    label: "Community Members",
    description: "Any eligible member who can view your post or reel can leave a comment.",
  },
  {
    value: "NONE",
    label: "Turn Off Comments",
    description: "Disable comments on your posts and reels.",
  },
];

const MENTION_CHOICES: ChoiceDef[] = [
  {
    value: "FOLLOWERS",
    label: "Connections Only",
    description: "Only members connected with you can @mention you in posts and stories.",
  },
  {
    value: "COMMUNITY",
    label: "Community Members",
    description: "Any eligible Creator Hub member can @mention you.",
  },
  {
    value: "NONE",
    label: "No One",
    description: "Prevent other members from @mentioning you.",
  },
];

const STORY_REPLY_CHOICES: ChoiceDef[] = [
  {
    value: "FOLLOWERS",
    label: "Approved Followers Only",
    description: "Only your approved followers can reply to your 24-hour stories.",
  },
  {
    value: "COMMUNITY",
    label: "Community Members",
    description: "Any eligible viewer of your story can send a reply.",
  },
  {
    value: "NONE",
    label: "Turn Off Story Replies",
    description: "Hide the reply box on all your stories.",
  },
];

const STORY_REACTION_CHOICES: ChoiceDef[] = [
  {
    value: "FOLLOWERS",
    label: "Approved Followers Only",
    description: "Only your approved followers can react with emojis to your stories.",
  },
  {
    value: "COMMUNITY",
    label: "Community Members",
    description: "Any eligible viewer of your story can react with emojis.",
  },
  {
    value: "NONE",
    label: "Turn Off Story Reactions",
    description: "Disable emoji reactions on all your stories.",
  },
];

const GROUP_INVITE_CHOICES: ChoiceDef[] = [
  {
    value: "FOLLOWERS",
    label: "People I Follow",
    description: "Only members you follow can send you community group invitations.",
  },
  {
    value: "COMMUNITY",
    label: "Community Members",
    description: "Any eligible group admin or moderator can invite you to a community.",
  },
  {
    value: "NONE",
    label: "No Group Invites",
    description: "Block all incoming community group invitations.",
  },
];

const VALUE_LABELS: Record<string, string> = {
  PRIVATE: "Private",
  COMMUNITY: "Community Members",
  FOLLOWERS: "Approved Followers Only",
  ONLY_ME: "Only Me",
  MUTUALS: "Mutual Followers Only",
  EVERYONE: "Community Members",
  NONE: "Turned Off",
};

export default function CreatorHubSettingsPage() {
  const push = useToasts((s) => s.push);
  const [settings, setSettings] = useState<PrivacySettings | null>(null);
  const [safety, setSafety] = useState<SafetyLists>({ blocked: [], muted: [] });
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [savingKey, setSavingKey] = useState<string | null>(null);

  // Modals
  const [activeModal, setActiveModal] = useState<SelectionModalConfig | null>(null);
  const [pendingModalVal, setPendingModalVal] = useState<string>("");
  const [connectionsModal, setConnectionsModal] = useState<"blocked" | "muted" | null>(null);
  const [connectionsQuery, setConnectionsQuery] = useState("");
  const [guidelinesOpen, setGuidelinesOpen] = useState(false);

  // Confirmations for broadening privacy or unblocking
  const [confirmState, setConfirmState] = useState<
    | { type: "broaden-account" }
    | { type: "broaden-messages" }
    | { type: "unblock"; member: SafetyMember }
    | null
  >(null);
  const [confirmBusy, setConfirmBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const [priv, lists] = await Promise.all([
        api<PrivacySettings>("/api/creator-hub/privacy"),
        api<SafetyLists>("/api/creator-hub/safety/blocked-muted"),
      ]);
      setSettings({
        ...priv,
        allowStoryReplies: priv.allowStoryReplies ?? "FOLLOWERS",
        allowStoryReactions: priv.allowStoryReactions ?? "FOLLOWERS",
      });
      setSafety(lists);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to load privacy settings.";
      setLoadError(msg);
      push(msg, "err");
    } finally {
      setLoading(false);
    }
  }, [push]);

  useEffect(() => {
    void load();
  }, [load]);

  const persistPatch = async (patch: Partial<PrivacySettings>, label: string) => {
    if (!settings) return;
    const prev = settings;
    const next = { ...settings, ...patch };
    setSettings(next);
    setSavingKey(Object.keys(patch)[0] ?? "saving");
    try {
      const updated = await api<PrivacySettings>("/api/creator-hub/privacy", {
        method: "PATCH",
        body: JSON.stringify(next),
      });
      setSettings({
        ...updated,
        allowStoryReplies: updated.allowStoryReplies ?? next.allowStoryReplies,
        allowStoryReactions: updated.allowStoryReactions ?? next.allowStoryReactions,
      });
      push(`${label} updated.`, "ok");
    } catch (err) {
      setSettings(prev);
      push(err instanceof Error ? err.message : "Failed to update privacy setting.", "err");
    } finally {
      setSavingKey(null);
    }
  };

  const handleToggleAccountPrivacy = () => {
    if (!settings || savingKey) return;
    if (settings.accountPrivacy === "PRIVATE") {
      setConfirmState({ type: "broaden-account" });
    } else {
      void persistPatch({ accountPrivacy: "PRIVATE" }, "Account Privacy");
    }
  };

  const openSelectionModal = (cfg: SelectionModalConfig) => {
    if (!settings) return;
    setPendingModalVal(String(settings[cfg.key] ?? ""));
    setActiveModal(cfg);
  };

  const applySelectionModal = async () => {
    if (!activeModal || !settings) return;
    if (
      activeModal.key === "allowMessageRequests" &&
      pendingModalVal === "COMMUNITY" &&
      settings.allowMessageRequests !== "COMMUNITY"
    ) {
      setActiveModal(null);
      setConfirmState({ type: "broaden-messages" });
      return;
    }
    const key = activeModal.key;
    const title = activeModal.title;
    setActiveModal(null);
    await persistPatch({ [key]: pendingModalVal } as Partial<PrivacySettings>, title);
  };

  const unmute = async (userId: string) => {
    try {
      await api(`/api/creator-hub/safety/mute/${userId}`, { method: "DELETE" });
      push("Member unmuted.", "ok");
      await load();
    } catch (err) {
      push(err instanceof Error ? err.message : "Failed to unmute member.", "err");
    }
  };

  const executeConfirm = async () => {
    if (!confirmState) return;
    setConfirmBusy(true);
    try {
      if (confirmState.type === "broaden-account") {
        await persistPatch({ accountPrivacy: "COMMUNITY" }, "Account Privacy");
      } else if (confirmState.type === "broaden-messages") {
        await persistPatch({ allowMessageRequests: "COMMUNITY" }, "Message Requests");
      } else if (confirmState.type === "unblock") {
        await api(`/api/creator-hub/safety/block/${confirmState.member.userId}`, {
          method: "DELETE",
        });
        push(`Unblocked ${confirmState.member.displayName}.`, "ok");
        await load();
      }
      setConfirmState(null);
    } catch (err) {
      push(err instanceof Error ? err.message : "Action failed.", "err");
    } finally {
      setConfirmBusy(false);
    }
  };

  if (loading) {
    return (
      <div className="w-full space-y-5">
        <div className="h-16 animate-pulse rounded-2xl border border-[#E2E8F0] bg-white" />
        <div className="h-24 animate-pulse rounded-2xl border border-[#E2E8F0] bg-white" />
        <div className="h-72 animate-pulse rounded-2xl border border-[#E2E8F0] bg-white" />
      </div>
    );
  }

  if (loadError || !settings) {
    return (
      <div className="w-full rounded-2xl border border-[#FECDD3] bg-white p-10 text-center space-y-3">
        <AlertCircle className="mx-auto h-8 w-8 text-[#E11D48]" />
        <p className="text-sm font-bold text-[#0F172A]">Unable to load Privacy &amp; Safety Centre</p>
        <p className="text-xs text-[#64748B]">{loadError || "Please try again."}</p>
        <button
          type="button"
          onClick={() => void load()}
          className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#F43F5E] px-4 text-xs font-semibold text-white hover:bg-[#E11D48]"
        >
          <RefreshCw className="h-3.5 w-3.5" /> Retry
        </button>
      </div>
    );
  }

  const isPrivate = settings.accountPrivacy === "PRIVATE";
  const connectionList = connectionsModal === "blocked" ? safety.blocked : safety.muted;
  const filteredConnections = connectionList.filter((m) => {
    const q = connectionsQuery.trim().toLowerCase();
    if (!q) return true;
    return m.displayName.toLowerCase().includes(q) || m.username.toLowerCase().includes(q);
  });

  return (
    <div className="w-full space-y-6">
      {/* Compact Header */}
      <div className="flex items-start gap-3.5">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#FFF1F2] text-[#F43F5E] border border-[#FECDD3]">
          <ShieldCheck className="h-5 w-5" />
        </div>
        <div>
          <h1 className="text-[26px] sm:text-[30px] font-bold tracking-tight text-[#0F172A] leading-tight">
            Privacy &amp; Safety
          </h1>
          <p className="mt-0.5 text-sm font-medium text-[#334155]">
            Your privacy. Your boundaries. Your choices.
          </p>
          <p className="text-xs text-[#64748B]">
            Manage who can see your content, connect with you and interact with your Creator Hub profile.
          </p>
        </div>
      </div>

      {/* Compact Privacy Overview */}
      <section
        aria-label="Privacy overview"
        className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3"
      >
        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-3.5 shadow-2xs">
          <p className="text-[11px] font-medium text-[#64748B]">Account Visibility</p>
          <p className="mt-1 text-sm font-bold text-[#0F172A]">
            {isPrivate ? "Private" : "Community"}
          </p>
        </div>
        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-3.5 shadow-2xs">
          <p className="text-[11px] font-medium text-[#64748B]">Message Requests</p>
          <p className="mt-1 text-sm font-bold text-[#0F172A] truncate">
            {VALUE_LABELS[settings.allowMessageRequests] ?? settings.allowMessageRequests}
          </p>
        </div>
        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-3.5 shadow-2xs">
          <p className="text-[11px] font-medium text-[#64748B]">Default Post Audience</p>
          <p className="mt-1 text-sm font-bold text-[#0F172A] truncate">
            {VALUE_LABELS[settings.defaultPostAudience] ?? settings.defaultPostAudience}
          </p>
        </div>
        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-3.5 shadow-2xs">
          <p className="text-[11px] font-medium text-[#64748B]">Blocked Members</p>
          <p className="mt-1 text-sm font-bold text-[#0F172A]">{safety.blocked.length}</p>
        </div>
        <div className="col-span-2 sm:col-span-1 rounded-2xl border border-[#E2E8F0] bg-white p-3.5 shadow-2xs">
          <p className="text-[11px] font-medium text-[#64748B]">Muted Members</p>
          <p className="mt-1 text-sm font-bold text-[#0F172A]">{safety.muted.length}</p>
        </div>
      </section>

      {/* Main Categorized Settings Grid */}
      <div className="grid gap-5 lg:grid-cols-2 items-start">
        {/* 1. WHO CAN SEE YOUR CONTENT */}
        <section className="overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white shadow-2xs">
          <div className="border-b border-[#F1F5F9] px-5 py-3.5">
            <h2 className="text-sm font-bold text-[#0F172A]">Who Can See Your Content</h2>
            <p className="text-[11px] text-[#64748B]">
              Control your account visibility and default audiences for new posts, reels, and stories.
            </p>
          </div>

          <div className="divide-y divide-[#F1F5F9]">
            {/* Account Privacy Toggle */}
            <div className="flex items-center justify-between gap-4 px-5 py-4">
              <div className="flex items-start gap-3 min-w-0">
                <Lock className="mt-0.5 h-4 w-4 shrink-0 text-[#F43F5E]" />
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[#0F172A]">Private Account</p>
                  <p className="text-xs text-[#64748B] leading-relaxed">
                    {isPrivate
                      ? "Only approved followers can view your follower-only content and follow you."
                      : "Community-visible: members can follow immediately without approval."}
                  </p>
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={isPrivate}
                aria-label="Private Account"
                disabled={savingKey === "accountPrivacy"}
                onClick={handleToggleAccountPrivacy}
                className={`relative inline-flex h-7 w-12 shrink-0 cursor-pointer items-center rounded-full transition-colors duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F43F5E] focus-visible:ring-offset-2 ${
                  isPrivate ? "bg-[#F43F5E]" : "bg-[#CBD5E1]"
                }`}
              >
                <span
                  className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-sm transition-transform duration-200 ${
                    isPrivate ? "translate-x-6" : "translate-x-1"
                  }`}
                />
              </button>
            </div>

            {/* Default Post Audience */}
            <SettingNavRow
              Icon={FileText}
              title="Posts"
              description="Choose who can see your new posts by default."
              value={VALUE_LABELS[settings.defaultPostAudience] ?? settings.defaultPostAudience}
              onClick={() =>
                openSelectionModal({
                  key: "defaultPostAudience",
                  title: "Default Post Audience",
                  subtitle: "Applies automatically to new posts you create.",
                  choices: AUDIENCE_CHOICES,
                })
              }
            />

            {/* Default Reel Audience */}
            <SettingNavRow
              Icon={Film}
              title="Reels"
              description="Choose who can see your new reels by default."
              value={VALUE_LABELS[settings.defaultReelAudience] ?? settings.defaultReelAudience}
              onClick={() =>
                openSelectionModal({
                  key: "defaultReelAudience",
                  title: "Default Reel Audience",
                  subtitle: "Applies automatically to new reels you publish.",
                  choices: AUDIENCE_CHOICES,
                })
              }
            />

            {/* Default Story Audience */}
            <SettingNavRow
              Icon={CircleDot}
              title="Stories"
              description="Choose who can see your 24-hour stories by default."
              value={VALUE_LABELS[settings.defaultStoryAudience] ?? settings.defaultStoryAudience}
              onClick={() =>
                openSelectionModal({
                  key: "defaultStoryAudience",
                  title: "Default Story Audience",
                  subtitle: "Applies automatically when creating a new story.",
                  choices: AUDIENCE_CHOICES,
                })
              }
            />
          </div>
        </section>

        {/* 2. HOW OTHERS CAN INTERACT WITH YOU */}
        <section className="overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white shadow-2xs">
          <div className="border-b border-[#F1F5F9] px-5 py-3.5">
            <h2 className="text-sm font-bold text-[#0F172A]">How Others Can Interact With You</h2>
            <p className="text-[11px] text-[#64748B]">
              Set boundaries for messages, comments, mentions, story interactions, and group invites.
            </p>
          </div>

          <div className="divide-y divide-[#F1F5F9]">
            <SettingNavRow
              Icon={MessageSquare}
              title="Message Requests"
              description="Decide who can start a direct conversation with you."
              value={VALUE_LABELS[settings.allowMessageRequests] ?? settings.allowMessageRequests}
              onClick={() =>
                openSelectionModal({
                  key: "allowMessageRequests",
                  title: "Message Requests",
                  subtitle: "Controls who can initiate new direct-message requests.",
                  choices: MESSAGE_REQ_CHOICES,
                })
              }
            />

            <SettingNavRow
              Icon={MessageSquare}
              title="Who Can Call You"
              description="Choose who can start a voice or video call with you."
              value={VALUE_LABELS[settings.allowCalls ?? "FOLLOWERS"] ?? settings.allowCalls ?? "FOLLOWERS"}
              onClick={() =>
                openSelectionModal({
                  key: "allowCalls",
                  title: "Who Can Call You",
                  subtitle: "Applies to Creator Hub voice and video calls.",
                  choices: MESSAGE_REQ_CHOICES,
                })
              }
            />

            <SettingNavRow
              Icon={MessageCircle}
              title="Comments"
              description="Control who can comment on your posts and reels."
              value={VALUE_LABELS[settings.allowComments] ?? settings.allowComments}
              onClick={() =>
                openSelectionModal({
                  key: "allowComments",
                  title: "Who Can Comment",
                  subtitle: "Applies to comments across your posts and reels.",
                  choices: COMMENT_CHOICES,
                })
              }
            />

            <SettingNavRow
              Icon={AtSign}
              title="Mentions"
              description="Choose who can @mention you in posts, reels, and stories."
              value={
                settings.allowMentions === "FOLLOWERS"
                  ? "Connections Only"
                  : (VALUE_LABELS[settings.allowMentions] ?? settings.allowMentions)
              }
              onClick={() =>
                openSelectionModal({
                  key: "allowMentions",
                  title: "Mentions",
                  subtitle: "Controls who can @mention your username.",
                  choices: MENTION_CHOICES,
                })
              }
            />

            <SettingNavRow
              Icon={MessageSquare}
              title="Story Replies"
              description="Control who can reply to your 24-hour stories."
              value={VALUE_LABELS[settings.allowStoryReplies] ?? settings.allowStoryReplies}
              onClick={() =>
                openSelectionModal({
                  key: "allowStoryReplies",
                  title: "Story Replies",
                  subtitle: "Controls who sees the reply input on your stories.",
                  choices: STORY_REPLY_CHOICES,
                })
              }
            />

            <SettingNavRow
              Icon={Heart}
              title="Story Reactions"
              description="Control who can send emoji reactions to your stories."
              value={VALUE_LABELS[settings.allowStoryReactions] ?? settings.allowStoryReactions}
              onClick={() =>
                openSelectionModal({
                  key: "allowStoryReactions",
                  title: "Story Reactions",
                  subtitle: "Controls who can react with emojis on your stories.",
                  choices: STORY_REACTION_CHOICES,
                })
              }
            />

            <SettingNavRow
              Icon={MessageSquare}
              title="Activity Status"
              description="Allow other members to see when you are online."
              value={settings.showActivityStatus === false ? "Hidden" : "Visible"}
              onClick={() =>
                void persistPatch({ showActivityStatus: settings.showActivityStatus === false }, "Activity Status")
              }
            />

            <SettingNavRow
              Icon={MessageCircle}
              title="Read Receipts"
              description="Show when you have seen a message. Turning this off also hides receipts from others."
              value={settings.showReadReceipts === false ? "Off" : "On"}
              onClick={() =>
                void persistPatch({ showReadReceipts: settings.showReadReceipts === false }, "Read Receipts")
              }
            />

            <SettingNavRow
              Icon={Users}
              title="Group Invitations"
              description="Choose who can invite you to join community groups."
              value={
                settings.allowGroupInvites === "FOLLOWERS"
                  ? "People I Follow"
                  : (VALUE_LABELS[settings.allowGroupInvites] ?? settings.allowGroupInvites)
              }
              onClick={() =>
                openSelectionModal({
                  key: "allowGroupInvites",
                  title: "Group Invitations",
                  subtitle: "Controls who can send you community group invitations.",
                  choices: GROUP_INVITE_CHOICES,
                })
              }
            />
          </div>
        </section>

        {/* 3. MANAGE YOUR CONNECTIONS */}
        <section className="overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white shadow-2xs">
          <div className="border-b border-[#F1F5F9] px-5 py-3.5">
            <h2 className="text-sm font-bold text-[#0F172A]">Manage Your Connections</h2>
            <p className="text-[11px] text-[#64748B]">
              Review blocked or muted accounts and manage pending follow requests.
            </p>
          </div>

          <div className="divide-y divide-[#F1F5F9]">
            <SettingNavRow
              Icon={Ban}
              iconColor="text-[#DC2626]"
              title="Blocked Members"
              description="Manage accounts you have blocked across Creator Hub."
              value={`${safety.blocked.length} blocked`}
              onClick={() => {
                setConnectionsQuery("");
                setConnectionsModal("blocked");
              }}
            />

            <SettingNavRow
              Icon={VolumeX}
              title="Muted Members"
              description="Hide posts, reels, and stories from muted accounts without unfollowing."
              value={`${safety.muted.length} muted`}
              onClick={() => {
                setConnectionsQuery("");
                setConnectionsModal("muted");
              }}
            />

            <Link
              href="/dashboard/creator-hub/requests"
              className="flex min-h-[64px] w-full items-center justify-between gap-3 px-5 py-3.5 text-left hover:bg-[#F8FAFC] transition"
            >
              <div className="flex items-start gap-3 min-w-0">
                <UserPlus className="mt-0.5 h-4 w-4 shrink-0 text-[#F43F5E]" />
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[#0F172A]">Follow Requests</p>
                  <p className="text-xs text-[#64748B]">
                    Review incoming and sent connection requests.
                  </p>
                </div>
              </div>
              <ChevronRight className="h-4 w-4 shrink-0 text-[#94A3B8]" />
            </Link>
          </div>
        </section>

        {/* 4. SAFETY & REPORTING */}
        <section className="overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white shadow-2xs">
          <div className="border-b border-[#F1F5F9] px-5 py-3.5">
            <h2 className="text-sm font-bold text-[#0F172A]">Safety &amp; Reporting</h2>
            <p className="text-[11px] text-[#64748B]">
              Community standards, reporting tools, and privacy documentation.
            </p>
          </div>

          <div className="divide-y divide-[#F1F5F9]">
            <SettingNavRow
              Icon={Shield}
              title="Community Guidelines"
              description="Read our standards for respectful, safe women-led communities."
              value="View"
              onClick={() => setGuidelinesOpen(true)}
            />

            <Link
              href="/privacy"
              className="flex min-h-[64px] w-full items-center justify-between gap-3 px-5 py-3.5 text-left hover:bg-[#F8FAFC] transition"
            >
              <div className="flex items-start gap-3 min-w-0">
                <FileText className="mt-0.5 h-4 w-4 shrink-0 text-[#F43F5E]" />
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[#0F172A]">Privacy Policy</p>
                  <p className="text-xs text-[#64748B]">
                    Learn how Fight D Fear handles and protects your account data.
                  </p>
                </div>
              </div>
              <ChevronRight className="h-4 w-4 shrink-0 text-[#94A3B8]" />
            </Link>

            <Link
              href="/support"
              className="flex min-h-[64px] w-full items-center justify-between gap-3 px-5 py-3.5 text-left hover:bg-[#F8FAFC] transition"
            >
              <div className="flex items-start gap-3 min-w-0">
                <HelpCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#F43F5E]" />
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[#0F172A]">Help &amp; Safety Support</p>
                  <p className="text-xs text-[#64748B]">
                    Contact support or report account safety concerns.
                  </p>
                </div>
              </div>
              <ChevronRight className="h-4 w-4 shrink-0 text-[#94A3B8]" />
            </Link>
          </div>
        </section>
      </div>

      {/* Audience / Interaction Selection Modal (Desktop Centered, Mobile Bottom Sheet) */}
      {activeModal && (
        <div
          className="fixed inset-0 z-[80] flex items-end sm:items-center justify-center bg-[#0F172A]/60 p-0 sm:p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label={activeModal.title}
        >
          <div className="w-full sm:max-w-md rounded-t-2xl sm:rounded-2xl border border-[#E2E8F0] bg-white shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between border-b border-[#E2E8F0] px-5 py-4">
              <div>
                <h3 className="text-sm font-bold text-[#0F172A]">{activeModal.title}</h3>
                <p className="text-[11px] text-[#64748B]">{activeModal.subtitle}</p>
              </div>
              <button
                type="button"
                onClick={() => setActiveModal(null)}
                aria-label="Close selection modal"
                className="rounded-lg p-1.5 text-[#64748B] hover:bg-[#F8FAFC]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="p-4 space-y-2.5 max-h-[65vh] overflow-y-auto">
              {activeModal.choices.map((c) => {
                const selected = pendingModalVal === c.value;
                return (
                  <button
                    key={c.value}
                    type="button"
                    onClick={() => setPendingModalVal(c.value)}
                    className={`flex w-full items-start justify-between gap-3 rounded-xl border p-3.5 text-left transition ${
                      selected
                        ? "border-[#F43F5E] bg-[#FFF1F2]/70 ring-1 ring-[#F43F5E]"
                        : "border-[#E2E8F0] bg-white hover:border-[#FECDD3]"
                    }`}
                  >
                    <div className="min-w-0">
                      <p
                        className={`text-xs font-bold ${
                          selected ? "text-[#E11D48]" : "text-[#0F172A]"
                        }`}
                      >
                        {c.label}
                      </p>
                      <p className="mt-0.5 text-[11px] leading-relaxed text-[#64748B]">
                        {c.description}
                      </p>
                    </div>
                    <span
                      className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${
                        selected
                          ? "border-[#F43F5E] bg-[#F43F5E] text-white"
                          : "border-[#CBD5E1] bg-white"
                      }`}
                    >
                      {selected && <Check className="h-3 w-3" />}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="flex items-center justify-end gap-2 border-t border-[#E2E8F0] bg-[#F8FAFC] px-5 py-3.5 pb-[max(0.875rem,env(safe-area-inset-bottom))]">
              <button
                type="button"
                onClick={() => setActiveModal(null)}
                className="inline-flex h-10 items-center rounded-xl border border-[#E2E8F0] bg-white px-4 text-xs font-semibold text-[#334155] hover:bg-[#F1F5F9]"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={Boolean(savingKey)}
                onClick={() => void applySelectionModal()}
                className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#F43F5E] px-5 text-xs font-semibold text-white hover:bg-[#E11D48] disabled:opacity-50"
              >
                {savingKey ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
                Save Setting
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Blocked / Muted Members Management Modal */}
      {connectionsModal && (
        <div
          className="fixed inset-0 z-[80] flex items-end sm:items-center justify-center bg-[#0F172A]/60 p-0 sm:p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label={connectionsModal === "blocked" ? "Blocked Members" : "Muted Members"}
        >
          <div className="flex max-h-[85vh] w-full sm:max-w-lg flex-col overflow-hidden rounded-t-2xl sm:rounded-2xl border border-[#E2E8F0] bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#E2E8F0] px-5 py-4 shrink-0">
              <div className="flex items-center gap-2.5">
                {connectionsModal === "blocked" ? (
                  <Ban className="h-4 w-4 text-[#DC2626]" />
                ) : (
                  <VolumeX className="h-4 w-4 text-[#F43F5E]" />
                )}
                <div>
                  <h3 className="text-sm font-bold text-[#0F172A]">
                    {connectionsModal === "blocked"
                      ? `Blocked Members (${safety.blocked.length})`
                      : `Muted Members (${safety.muted.length})`}
                  </h3>
                  <p className="text-[11px] text-[#64748B]">
                    {connectionsModal === "blocked"
                      ? "Blocked members cannot view your profile, posts, stories, or message you."
                      : "Muted members' posts, reels, and stories are hidden from your feed."}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setConnectionsModal(null)}
                aria-label="Close member list"
                className="rounded-lg p-1.5 text-[#64748B] hover:bg-[#F8FAFC]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {connectionList.length > 0 && (
              <div className="border-b border-[#F1F5F9] px-5 py-3 shrink-0">
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#94A3B8]" />
                  <input
                    type="search"
                    value={connectionsQuery}
                    onChange={(e) => setConnectionsQuery(e.target.value)}
                    placeholder={`Search ${connectionsModal} members...`}
                    className="has-left-icon !min-h-[38px] text-xs"
                  />
                </div>
              </div>
            )}

            <div className="flex-1 overflow-y-auto p-5">
              {filteredConnections.length === 0 ? (
                <div className="py-10 text-center space-y-2">
                  <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-2xl bg-[#FFF1F2] text-[#F43F5E] border border-[#FECDD3]">
                    {connectionsModal === "blocked" ? (
                      <Ban className="h-5 w-5" />
                    ) : (
                      <VolumeX className="h-5 w-5" />
                    )}
                  </div>
                  <p className="text-sm font-bold text-[#0F172A]">
                    {connectionsQuery.trim()
                      ? "No matching members"
                      : connectionsModal === "blocked"
                        ? "No blocked members"
                        : "No muted members"}
                  </p>
                  <p className="text-xs text-[#64748B]">
                    {connectionsModal === "blocked"
                      ? "Accounts you block from profiles or posts will appear here."
                      : "Accounts you mute will appear here without notifying them."}
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-[#F1F5F9]">
                  {filteredConnections.map((m) => (
                    <div
                      key={m.userId}
                      className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <CreatorAvatar src={m.avatarUrl} name={m.displayName} size="sm" />
                        <div className="min-w-0">
                          <p className="truncate text-xs font-bold text-[#0F172A]">
                            {m.displayName}
                          </p>
                          <p className="truncate text-[11px] text-[#64748B]">@{m.username}</p>
                        </div>
                      </div>

                      {connectionsModal === "blocked" ? (
                        <button
                          type="button"
                          onClick={() => setConfirmState({ type: "unblock", member: m })}
                          className="inline-flex h-9 shrink-0 items-center rounded-xl border border-[#FECDD3] bg-white px-3.5 text-xs font-semibold text-[#E11D48] hover:bg-[#FFF1F2] transition"
                        >
                          Unblock
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => void unmute(m.userId)}
                          className="inline-flex h-9 shrink-0 items-center rounded-xl border border-[#E2E8F0] bg-white px-3.5 text-xs font-semibold text-[#334155] hover:border-[#FECDD3] hover:text-[#E11D48] transition"
                        >
                          Unmute
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Community Guidelines Modal */}
      {guidelinesOpen && (
        <div
          className="fixed inset-0 z-[80] flex items-center justify-center bg-[#0F172A]/60 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label="Community Guidelines"
        >
          <div className="w-full max-w-md rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-[#F1F5F9] pb-3">
              <div className="flex items-center gap-2">
                <Shield className="h-4 w-4 text-[#F43F5E]" />
                <h3 className="text-sm font-bold text-[#0F172A]">Fight D Fear Community Guidelines</h3>
              </div>
              <button
                type="button"
                onClick={() => setGuidelinesOpen(false)}
                className="rounded-lg p-1 text-[#64748B] hover:bg-[#F8FAFC]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <ul className="space-y-2 text-xs leading-relaxed text-[#334155] list-disc pl-4">
              <li>Respect every member&apos;s privacy, boundaries, and personal stories.</li>
              <li>Zero tolerance for harassment, bullying, hate speech, or non-consensual sharing.</li>
              <li>Use the Report option on any post, reel, story, group, or profile to flag concerns.</li>
              <li>For urgent physical emergencies, use the dedicated Fight D Fear SOS feature.</li>
            </ul>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setGuidelinesOpen(false)}
                className="h-9 rounded-xl bg-[#F43F5E] px-4 text-xs font-semibold text-white hover:bg-[#E11D48]"
              >
                Got it
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirm Broadening Visibility or Unblocking */}
      <ConfirmDialog
        open={Boolean(confirmState)}
        title={
          confirmState?.type === "broaden-account"
            ? "Switch to Community Visible account?"
            : confirmState?.type === "broaden-messages"
              ? "Allow message requests from Community Members?"
              : confirmState?.type === "unblock"
                ? `Unblock ${confirmState.member.displayName}?`
                : ""
        }
        description={
          confirmState?.type === "broaden-account"
            ? "New followers will be able to follow you immediately without approval. Existing follower-only posts, reels, and stories will keep their individual audience restrictions."
            : confirmState?.type === "broaden-messages"
              ? "Any active Creator Hub member will be able to send you a direct message request for your approval."
              : confirmState?.type === "unblock"
                ? "Unblocking allows this member to discover your public profile again, but does not automatically restore any previous follow relationship."
                : ""
        }
        confirmLabel={
          confirmState?.type === "unblock"
            ? "Unblock Member"
            : "Confirm Change"
        }
        loading={confirmBusy}
        onConfirm={() => void executeConfirm()}
        onCancel={() => setConfirmState(null)}
      />
    </div>
  );
}

function SettingNavRow({
  Icon,
  iconColor = "text-[#F43F5E]",
  title,
  description,
  value,
  onClick,
}: {
  Icon: typeof Lock;
  iconColor?: string;
  title: string;
  description: string;
  value: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex min-h-[64px] w-full items-center justify-between gap-3 px-5 py-3.5 text-left hover:bg-[#F8FAFC] transition duration-150"
    >
      <div className="flex items-start gap-3 min-w-0 flex-1">
        <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${iconColor}`} />
        <div className="min-w-0">
          <p className="text-sm font-semibold text-[#0F172A]">{title}</p>
          <p className="text-xs text-[#64748B] line-clamp-1">{description}</p>
        </div>
      </div>
      <div className="flex items-center gap-1.5 shrink-0">
        <span className="max-w-[140px] truncate text-xs font-medium text-[#64748B]">
          {value}
        </span>
        <ChevronRight className="h-4 w-4 text-[#94A3B8]" />
      </div>
    </button>
  );
}

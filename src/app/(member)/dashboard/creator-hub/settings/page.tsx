"use client";

import { useCallback, useEffect, useState } from "react";
import { Ban, Loader2, ShieldCheck, VolumeX } from "lucide-react";
import { api } from "@/lib/api-client";
import { useToasts } from "@/components/ui/toast";

type PrivacySettings = {
  accountPrivacy: "PRIVATE" | "COMMUNITY";
  defaultPostAudience: "COMMUNITY" | "FOLLOWERS" | "ONLY_ME" | "GROUP";
  defaultReelAudience: "COMMUNITY" | "FOLLOWERS" | "ONLY_ME" | "GROUP";
  defaultStoryAudience: "COMMUNITY" | "FOLLOWERS" | "ONLY_ME" | "GROUP";
  allowMessageRequests: "MUTUALS" | "FOLLOWERS" | "COMMUNITY";
  allowComments: "EVERYONE" | "FOLLOWERS" | "NONE";
  allowGroupInvites: "FOLLOWERS" | "COMMUNITY" | "NONE";
  allowMentions: "FOLLOWERS" | "COMMUNITY" | "NONE";
};

type SafetyLists = {
  blocked: Array<{ userId: string; displayName: string; username: string }>;
  muted: Array<{ userId: string; displayName: string; username: string }>;
};

export default function CreatorHubSettingsPage() {
  const push = useToasts((s) => s.push);
  const [settings, setSettings] = useState<PrivacySettings | null>(null);
  const [safety, setSafety] = useState<SafetyLists>({ blocked: [], muted: [] });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [priv, lists] = await Promise.all([
        api<PrivacySettings>("/api/creator-hub/privacy"),
        api<SafetyLists>("/api/creator-hub/safety/blocked-muted"),
      ]);
      setSettings(priv);
      setSafety(lists);
    } catch (err) {
      push(err instanceof Error ? err.message : "Failed to load privacy settings.", "err");
    } finally {
      setLoading(false);
    }
  }, [push]);

  useEffect(() => {
    void load();
  }, [load]);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settings) return;
    setSaving(true);
    try {
      const updated = await api<PrivacySettings>("/api/creator-hub/privacy", {
        method: "PATCH",
        body: JSON.stringify(settings),
      });
      setSettings(updated);
      push("Privacy and safety settings saved.");
    } catch (err) {
      push(err instanceof Error ? err.message : "Failed to save settings.", "err");
    } finally {
      setSaving(false);
    }
  };

  const unblock = async (userId: string) => {
    try {
      await api(`/api/creator-hub/safety/block/${userId}`, { method: "DELETE" });
      push("Member unblocked.");
      await load();
    } catch (err) {
      push(err instanceof Error ? err.message : "Failed to unblock.", "err");
    }
  };

  const unmute = async (userId: string) => {
    try {
      await api(`/api/creator-hub/safety/mute/${userId}`, { method: "DELETE" });
      push("Member unmuted.");
      await load();
    } catch (err) {
      push(err instanceof Error ? err.message : "Failed to unmute.", "err");
    }
  };

  if (loading || !settings) {
    return (
      <div className="mx-auto w-full max-w-4xl">
        <div className="h-64 animate-pulse rounded-2xl border border-[#E2E8F0] bg-white" />
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-4xl space-y-5">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold text-[#0F172A]">Privacy &amp; Safety</h1>
        <p className="text-xs text-[#64748B]">
          Control who can follow you, view your content, send message requests, and interact with you.
        </p>
      </div>

      <div className="grid gap-5 lg:grid-cols-[1.45fr_1fr]">
        <form onSubmit={save} className="rounded-2xl border border-[#E2E8F0] bg-white p-5 space-y-4">
          <div className="flex items-center gap-2 border-b border-[#F1F5F9] pb-3">
            <ShieldCheck className="h-4 w-4 text-[#F43F5E]" />
            <h2 className="text-sm font-bold text-[#0F172A]">Audience &amp; Interaction Rules</h2>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="text-xs font-semibold text-[#0F172A]">Account Privacy</label>
              <select
                value={settings.accountPrivacy}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    accountPrivacy: e.target.value as "PRIVATE" | "COMMUNITY",
                  })
                }
                className="mt-1 min-h-[40px] text-xs"
              >
                <option value="PRIVATE">Private (Approved Followers Only)</option>
                <option value="COMMUNITY">Community Visible</option>
              </select>
            </div>

            <div>
              <label className="text-xs font-semibold text-[#0F172A]">Message Requests</label>
              <select
                value={settings.allowMessageRequests}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    allowMessageRequests: e.target.value as "MUTUALS" | "FOLLOWERS" | "COMMUNITY",
                  })
                }
                className="mt-1 min-h-[40px] text-xs"
              >
                <option value="MUTUALS">Mutual Followers Only</option>
                <option value="FOLLOWERS">My Approved Followers</option>
                <option value="COMMUNITY">Any Community Member (Request)</option>
              </select>
            </div>

            <div>
              <label className="text-xs font-semibold text-[#0F172A]">Default Post Audience</label>
              <select
                value={settings.defaultPostAudience}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    defaultPostAudience: e.target.value as "FOLLOWERS" | "COMMUNITY" | "ONLY_ME",
                  })
                }
                className="mt-1 min-h-[40px] text-xs"
              >
                <option value="FOLLOWERS">Approved Followers Only</option>
                <option value="COMMUNITY">Community Members</option>
                <option value="ONLY_ME">Only Me</option>
              </select>
            </div>

            <div>
              <label className="text-xs font-semibold text-[#0F172A]">Default Reel Audience</label>
              <select
                value={settings.defaultReelAudience}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    defaultReelAudience: e.target.value as "FOLLOWERS" | "COMMUNITY" | "ONLY_ME",
                  })
                }
                className="mt-1 min-h-[40px] text-xs"
              >
                <option value="FOLLOWERS">Approved Followers Only</option>
                <option value="COMMUNITY">Community Members</option>
                <option value="ONLY_ME">Only Me</option>
              </select>
            </div>

            <div>
              <label className="text-xs font-semibold text-[#0F172A]">Who Can Comment</label>
              <select
                value={settings.allowComments}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    allowComments: e.target.value as "EVERYONE" | "FOLLOWERS" | "NONE",
                  })
                }
                className="mt-1 min-h-[40px] text-xs"
              >
                <option value="FOLLOWERS">Approved Followers Only</option>
                <option value="EVERYONE">Community Members</option>
                <option value="NONE">Turn Off Comments</option>
              </select>
            </div>

            <div>
              <label className="text-xs font-semibold text-[#0F172A]">Group Invitations</label>
              <select
                value={settings.allowGroupInvites}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    allowGroupInvites: e.target.value as "FOLLOWERS" | "COMMUNITY" | "NONE",
                  })
                }
                className="mt-1 min-h-[40px] text-xs"
              >
                <option value="FOLLOWERS">People I Follow</option>
                <option value="COMMUNITY">Community Members</option>
                <option value="NONE">No Group Invites</option>
              </select>
            </div>
          </div>

          <div className="pt-2">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#F43F5E] px-5 text-xs font-semibold text-white hover:bg-[#E11D48] disabled:opacity-50"
            >
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              Save Privacy Settings
            </button>
          </div>
        </form>

        {/* Blocked & Muted Lists */}
        <div className="space-y-4">
          <section className="rounded-2xl border border-[#E2E8F0] bg-white p-5 space-y-3">
            <h2 className="flex items-center gap-2 text-sm font-bold text-[#0F172A]">
              <Ban className="h-4 w-4 text-red-600" /> Blocked Members ({safety.blocked.length})
            </h2>
            {safety.blocked.length === 0 ? (
              <p className="text-xs text-[#64748B]">You haven&apos;t blocked any members.</p>
            ) : (
              <div className="space-y-2">
                {safety.blocked.map((b) => (
                  <div
                    key={b.userId}
                    className="flex items-center justify-between rounded-xl border border-[#F1F5F9] px-3 py-2 text-xs"
                  >
                    <span>
                      <strong>{b.displayName}</strong> <span className="text-[#64748B]">@{b.username}</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => void unblock(b.userId)}
                      className="rounded-lg border border-[#E2E8F0] px-2.5 py-1 font-semibold text-[#0F172A] hover:bg-[#F8FAFC]"
                    >
                      Unblock
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="rounded-2xl border border-[#E2E8F0] bg-white p-5 space-y-3">
            <h2 className="flex items-center gap-2 text-sm font-bold text-[#0F172A]">
              <VolumeX className="h-4 w-4 text-[#64748B]" /> Muted Members ({safety.muted.length})
            </h2>
            {safety.muted.length === 0 ? (
              <p className="text-xs text-[#64748B]">You haven&apos;t muted any members.</p>
            ) : (
              <div className="space-y-2">
                {safety.muted.map((m) => (
                  <div
                    key={m.userId}
                    className="flex items-center justify-between rounded-xl border border-[#F1F5F9] px-3 py-2 text-xs"
                  >
                    <span>
                      <strong>{m.displayName}</strong> <span className="text-[#64748B]">@{m.username}</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => void unmute(m.userId)}
                      className="rounded-lg border border-[#E2E8F0] px-2.5 py-1 font-semibold text-[#0F172A] hover:bg-[#F8FAFC]"
                    >
                      Unmute
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}

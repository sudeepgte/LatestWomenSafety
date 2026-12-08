"use client";

import { useCallback, useEffect, useState } from "react";
import { Image as ImageIcon, Loader2, Save, Trash2, Upload } from "lucide-react";
import { api } from "@/lib/api-client";
import { useToasts } from "@/components/ui/toast";

type BannerConfig = {
  badge: string;
  heading: string;
  highlightedHeading: string;
  description: string;
  imageUrl: string;
  imageFileId?: string | null;
  primaryButtonText: string;
  secondaryButtonText: string;
  published: boolean;
};

const DEFAULT_FALLBACK_IMG = "/images/lawyer-hero-banner.svg";

export function LawyerBannerAdminCard() {
  const push = useToasts((s) => s.push);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [cfg, setCfg] = useState<BannerConfig>({
    badge: "Trusted Legal Support for Women",
    heading: "Expert Legal Guidance.",
    highlightedHeading: "Empowering Women. Protecting Rights.",
    description:
      "Connect with verified legal professionals for confidential consultations, family matters, domestic violence support, workplace rights and other legal concerns.",
    imageUrl: DEFAULT_FALLBACK_IMG,
    imageFileId: null,
    primaryButtonText: "Find a Lawyer",
    secondaryButtonText: "Explore Practice Areas",
    published: true,
  });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await api<BannerConfig>("/api/admin/lawyers/banner");
      setCfg(data);
    } catch {
      // Keep default values on initial load error
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function handleImageUpload(file: File) {
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      push("Upload a JPG, PNG, or WebP image.", "err");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      push("Banner image must be 5 MB or smaller.", "err");
      return;
    }
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("purpose", "lawyer_gallery");
      fd.append("visibility", "PUBLIC");
      const res = await api<{ id: string }>("/api/uploads", { method: "POST", body: fd });
      setCfg((prev) => ({ ...prev, imageFileId: res.id, imageUrl: `/api/files/${res.id}` }));
      push("Banner image uploaded. Click Save Banner to publish.", "ok");
    } catch (error) {
      push(error instanceof Error ? error.message : "Could not upload banner image.", "err");
    } finally {
      setUploading(false);
    }
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const updated = await api<BannerConfig>("/api/admin/lawyers/banner", {
        method: "PUT",
        body: JSON.stringify(cfg),
      });
      setCfg(updated);
      push("Lawyer hero banner updated successfully.", "ok");
    } catch (error) {
      push(error instanceof Error ? error.message : "Could not save banner.", "err");
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <div className="rounded-2xl border border-[#E2E8F0] bg-white p-6 flex items-center gap-2 text-xs text-[#64748B]">
        <Loader2 className="h-4 w-4 animate-spin text-[#F43F5E]" />
        <span>Loading Lawyer Hero Banner settings…</span>
      </div>
    );
  }

  return (
    <form onSubmit={(e) => void handleSave(e)} className="rounded-2xl border border-[#E2E8F0] bg-white p-5 sm:p-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2E8F0] pb-3">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-wider text-[#F43F5E]">Public Marketplace CMS</p>
          <h2 className="text-base font-extrabold text-[#0F172A]">Lawyer Module Hero Banner</h2>
        </div>
        <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#0F172A] cursor-pointer">
          <input
            type="checkbox"
            checked={cfg.published}
            onChange={(e) => setCfg((prev) => ({ ...prev, published: e.target.checked }))}
            className="h-4 w-4 accent-[#F43F5E]"
          />
          <span>Published on Public Marketplace</span>
        </label>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1fr_280px]">
        <div className="grid gap-3 sm:grid-cols-2 text-xs">
          <label className="grid gap-1 font-semibold text-[#0F172A]">
            Badge Text
            <input
              value={cfg.badge}
              onChange={(e) => setCfg((prev) => ({ ...prev, badge: e.target.value }))}
              className="h-10 rounded-xl border border-[#E2E8F0] px-3"
              required
            />
          </label>
          <label className="grid gap-1 font-semibold text-[#0F172A]">
            Primary Heading
            <input
              value={cfg.heading}
              onChange={(e) => setCfg((prev) => ({ ...prev, heading: e.target.value }))}
              className="h-10 rounded-xl border border-[#E2E8F0] px-3"
              required
            />
          </label>
          <label className="grid gap-1 font-semibold text-[#0F172A] sm:col-span-2">
            Highlighted Heading
            <input
              value={cfg.highlightedHeading}
              onChange={(e) => setCfg((prev) => ({ ...prev, highlightedHeading: e.target.value }))}
              className="h-10 rounded-xl border border-[#E2E8F0] px-3"
              required
            />
          </label>
          <label className="grid gap-1 font-semibold text-[#0F172A] sm:col-span-2">
            Supporting Description
            <textarea
              rows={2}
              value={cfg.description}
              onChange={(e) => setCfg((prev) => ({ ...prev, description: e.target.value }))}
              className="rounded-xl border border-[#E2E8F0] p-3"
              required
            />
          </label>
          <label className="grid gap-1 font-semibold text-[#0F172A]">
            Primary Button Text
            <input
              value={cfg.primaryButtonText}
              onChange={(e) => setCfg((prev) => ({ ...prev, primaryButtonText: e.target.value }))}
              className="h-10 rounded-xl border border-[#E2E8F0] px-3"
              required
            />
          </label>
          <label className="grid gap-1 font-semibold text-[#0F172A]">
            Secondary Button Text
            <input
              value={cfg.secondaryButtonText}
              onChange={(e) => setCfg((prev) => ({ ...prev, secondaryButtonText: e.target.value }))}
              className="h-10 rounded-xl border border-[#E2E8F0] px-3"
              required
            />
          </label>
        </div>

        <div className="space-y-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 text-xs">
          <p className="font-bold text-[#0F172A] inline-flex items-center gap-1.5">
            <ImageIcon className="h-4 w-4 text-[#F43F5E]" />
            <span>Banner Image Preview</span>
          </p>
          <div className="aspect-[4/3] overflow-hidden rounded-xl border border-[#E2E8F0] bg-white">
            <img
              src={cfg.imageUrl || DEFAULT_FALLBACK_IMG}
              alt="Lawyer Hero Banner Preview"
              className="h-full w-full object-cover"
            />
          </div>
          <div className="flex flex-wrap gap-2">
            <label className="inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 font-semibold text-[#0F172A] hover:bg-slate-50">
              {uploading ? <Loader2 className="h-3.5 w-3.5 animate-spin text-[#F43F5E]" /> : <Upload className="h-3.5 w-3.5" />}
              <span>{uploading ? "Uploading…" : "Replace Image"}</span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="sr-only"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void handleImageUpload(f);
                  e.currentTarget.value = "";
                }}
              />
            </label>
            {cfg.imageUrl !== DEFAULT_FALLBACK_IMG ? (
              <button
                type="button"
                onClick={() => setCfg((prev) => ({ ...prev, imageFileId: null, imageUrl: DEFAULT_FALLBACK_IMG }))}
                className="inline-flex items-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 font-semibold text-rose-700 hover:bg-rose-100"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Reset</span>
              </button>
            ) : null}
          </div>
        </div>
      </div>

      <div className="flex justify-end">
        <button
          type="submit"
          disabled={saving}
          className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#F43F5E] px-5 text-xs font-bold text-white shadow-xs hover:bg-[#E11D48] disabled:opacity-60"
        >
          {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
          <span>{saving ? "Saving…" : "Save Banner"}</span>
        </button>
      </div>
    </form>
  );
}

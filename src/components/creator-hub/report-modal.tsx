"use client";

import { useState } from "react";
import { Flag, Loader2, X } from "lucide-react";
import { api } from "@/lib/api-client";
import { useToasts } from "@/components/ui/toast";
import { REPORT_CATEGORIES } from "@/validations/creator-hub";

const CATEGORY_LABELS: Record<string, string> = {
  HARASSMENT: "Harassment",
  BULLYING: "Bullying",
  HATE_SPEECH: "Hate Speech",
  INAPPROPRIATE_CONTENT: "Inappropriate Content",
  SPAM: "Spam or Misleading",
  IMPERSONATION: "Impersonation",
  THREATENING_BEHAVIOR: "Threatening Behavior",
  PRIVACY_VIOLATION: "Privacy Violation",
  OTHER: "Other",
};

export function ReportModal({
  open,
  onClose,
  targetType,
  targetId,
  title = "Report Content",
}: {
  open: boolean;
  onClose: () => void;
  targetType: "POST" | "REEL" | "STORY" | "COMMENT" | "MESSAGE" | "GROUP" | "MEMBER";
  targetId: string;
  title?: string;
}) {
  const push = useToasts((s) => s.push);
  const [category, setCategory] = useState<string>(REPORT_CATEGORIES[0]);
  const [explanation, setExplanation] = useState("");
  const [submitting, setSubmitting] = useState(false);

  if (!open) return null;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await api("/api/creator-hub/reports", {
        method: "POST",
        body: JSON.stringify({
          targetType,
          targetId,
          category,
          explanation: explanation.trim() || null,
        }),
      });
      push("Report submitted for safety review. Thank you for keeping Fight D Fear safe.");
      setExplanation("");
      onClose();
    } catch (err) {
      push(err instanceof Error ? err.message : "Failed to submit report.", "err");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#0F172A]/50 p-0 sm:p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div className="w-full sm:max-w-md rounded-t-2xl sm:rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-xl space-y-4">
        <div className="flex items-center justify-between border-b border-[#F1F5F9] pb-3">
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#FFF1F2] text-[#E11D48]">
              <Flag className="h-4 w-4" />
            </span>
            <h3 className="text-base font-bold text-[#0F172A]">{title}</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close report dialog"
            className="rounded-lg p-1.5 text-[#64748B] hover:bg-[#F8FAFC]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={submit} className="space-y-4">
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-[#0F172A]">Reason for reporting</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="text-sm"
            >
              {REPORT_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {CATEGORY_LABELS[cat] || cat}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-[#0F172A]">Additional context (optional)</label>
            <textarea
              value={explanation}
              onChange={(e) => setExplanation(e.target.value)}
              placeholder="Describe what happened so our safety team can review..."
              maxLength={1000}
              className="text-sm"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="h-10 rounded-xl border border-[#E2E8F0] bg-white px-4 text-xs font-semibold text-[#334155] hover:bg-[#F8FAFC]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#F43F5E] px-4 text-xs font-semibold text-white hover:bg-[#E11D48] disabled:opacity-50"
            >
              {submitting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
              Submit Report
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

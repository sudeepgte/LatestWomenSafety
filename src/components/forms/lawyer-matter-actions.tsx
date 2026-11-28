"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/lib/api-client";
import { useToasts } from "@/components/ui/toast";
import { ShieldCheck, AlertTriangle, Save, Upload, Loader2 } from "lucide-react";

interface LawyerMatterActionsProps {
  matterId: string;
  initialStatus: string;
  initialConflictStatus: string;
  initialConflictNotes: string | null;
  initialNotes: string | null;
  initialSharedUpdates: string | null;
}

export function LawyerMatterActions({
  matterId,
  initialStatus,
  initialConflictStatus,
  initialConflictNotes,
  initialNotes,
  initialSharedUpdates,
}: LawyerMatterActionsProps) {
  const router = useRouter();
  const push = useToasts((state) => state.push);

  const [status, setStatus] = useState(initialStatus);
  const [conflictStatus, setConflictStatus] = useState(initialConflictStatus);
  const [conflictNotes, setConflictNotes] = useState(initialConflictNotes || "");
  const [notes, setNotes] = useState(initialNotes || "");
  const [sharedUpdates, setSharedUpdates] = useState(initialSharedUpdates || "");
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);

  async function handleSave() {
    setSaving(true);
    try {
      await api(`/api/lawyer/matters/${matterId}`, {
        method: "PATCH",
        body: JSON.stringify({
          status,
          conflictStatus,
          conflictNotes,
          notes,
          sharedUpdates,
        }),
      });
      push("Case dossier updated successfully.", "ok");
      router.refresh();
    } catch (err: unknown) {
      push(err instanceof Error ? err.message : "Failed to update legal matter.", "err");
    } finally {
      setSaving(false);
    }
  }

  async function handleFileUpload(file: File) {
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("purpose", "LEGAL_MATTER_DOCUMENT");

      const res = await fetch("/api/files/upload", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Failed to upload file");

      await api(`/api/lawyer/matters/${matterId}/documents`, {
        method: "POST",
        body: JSON.stringify({
          fileId: data.file.id,
          category: "LEGAL_PLEADINGS",
          description: file.name,
        }),
      });

      push("Confidential case document attached.", "ok");
      router.refresh();
    } catch (err: unknown) {
      push(err instanceof Error ? err.message : "Could not attach document.", "err");
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* 1. CONFLICT OF INTEREST & MATTER STATUS MANAGEMENT */}
      <article className="surface rounded-2xl border border-line p-5 space-y-4 text-xs">
        <h3 className="font-bold text-sm text-[var(--navy)] uppercase tracking-wider">
          Practice Governance & Conflict Screening
        </h3>

        <div className="space-y-3">
          <div>
            <label className="font-semibold text-slate-700 block mb-1">Matter Lifecycle Status</label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              className="w-full rounded-xl border border-line bg-white px-3 py-2 text-xs font-semibold text-[var(--navy)]"
            >
              <option value="INTAKE">INTAKE (Initial Consultation Request)</option>
              <option value="CONFLICT_REVIEW">CONFLICT_REVIEW (Under Adverse Party Screening)</option>
              <option value="ACTIVE">ACTIVE (Accepted for Legal Counsel)</option>
              <option value="AWAITING_CLIENT">AWAITING_CLIENT (Pending Client Documents)</option>
              <option value="ON_HOLD">ON_HOLD (Stay / Court Recess)</option>
              <option value="COMPLETED">COMPLETED (Counsel Concluded)</option>
              <option value="CLOSED">CLOSED (Matter Dossier Archived)</option>
              <option value="WITHDRAWN">WITHDRAWN (Conflict / Client Opted Out)</option>
            </select>
          </div>

          <div>
            <label className="font-semibold text-slate-700 block mb-1">Conflict Clearance Decision</label>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => setConflictStatus("CLEARED")}
                className={`py-2 px-2.5 rounded-xl border text-center font-bold transition flex items-center justify-center gap-1.5 ${
                  conflictStatus === "CLEARED"
                    ? "bg-emerald-50 border-emerald-500 text-emerald-800"
                    : "border-line bg-white text-slate-600 hover:bg-slate-50"
                }`}
              >
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" /> Cleared
              </button>
              <button
                type="button"
                onClick={() => setConflictStatus("POTENTIAL_CONFLICT")}
                className={`py-2 px-2.5 rounded-xl border text-center font-bold transition flex items-center justify-center gap-1.5 ${
                  conflictStatus === "POTENTIAL_CONFLICT"
                    ? "bg-amber-50 border-amber-500 text-amber-800"
                    : "border-line bg-white text-slate-600 hover:bg-slate-50"
                }`}
              >
                <AlertTriangle className="h-3.5 w-3.5 text-amber-600" /> Review
              </button>
              <button
                type="button"
                onClick={() => setConflictStatus("FLAGGED")}
                className={`py-2 px-2.5 rounded-xl border text-center font-bold transition flex items-center justify-center gap-1.5 ${
                  conflictStatus === "FLAGGED"
                    ? "bg-rose-50 border-rose-500 text-rose-800"
                    : "border-line bg-white text-slate-600 hover:bg-slate-50"
                }`}
              >
                <AlertTriangle className="h-3.5 w-3.5 text-rose-600" /> Conflict
              </button>
            </div>
          </div>

          <div>
            <label className="font-semibold text-slate-700 block mb-1">Conflict Screening & Clearance Notes</label>
            <textarea
              rows={2}
              value={conflictNotes}
              onChange={(e) => setConflictNotes(e.target.value)}
              placeholder="Record conflict clearance rationale or adverse party screening notes..."
              className="w-full rounded-xl border border-line p-2.5 text-xs text-[var(--navy)] placeholder:text-muted"
            />
          </div>
        </div>
      </article>

      {/* 2. CASE UPDATES PUBLISHING (VISIBLE TO CLIENT) */}
      <article className="surface rounded-2xl border border-line p-5 space-y-3 text-xs">
        <h3 className="font-bold text-sm text-[var(--navy)] uppercase tracking-wider">
          Publish Case Updates (Client Visible)
        </h3>
        <p className="text-muted text-[11px]">
          Updates posted here will appear directly on the Member’s Case Dossier.
        </p>
        <textarea
          rows={3}
          value={sharedUpdates}
          onChange={(e) => setSharedUpdates(e.target.value)}
          placeholder="E.g., Initial protection petition drafted. Scheduled for hearing on Tuesday..."
          className="w-full rounded-xl border border-line p-2.5 text-xs text-[var(--navy)] placeholder:text-muted"
        />
      </article>

      {/* 3. CONFIDENTIAL ADVOCATE-ONLY WORK NOTES */}
      <article className="surface rounded-2xl border border-line p-5 space-y-3 text-xs">
        <div className="flex items-center justify-between">
          <h3 className="font-bold text-sm text-[var(--navy)] uppercase tracking-wider">
            Confidential Work Notes (Privileged)
          </h3>
          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-600">
            Lawyer Eyes Only
          </span>
        </div>
        <p className="text-muted text-[11px]">
          These notes are strictly private to your chambers and protected from Member and Admin view.
        </p>
        <textarea
          rows={3}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Private case research, witness impressions, litigation strategy..."
          className="w-full rounded-xl border border-line p-2.5 text-xs text-[var(--navy)] placeholder:text-muted"
        />

        <div className="pt-2">
          <button
            type="button"
            disabled={saving}
            onClick={handleSave}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--primary-button)] py-2.5 font-bold text-white shadow-xs hover:bg-[var(--primary-hover)] transition disabled:opacity-50"
          >
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            Save Dossier & Updates
          </button>
        </div>
      </article>

      {/* 4. ATTACH CONFIDENTIAL CASE DOCUMENT */}
      <article className="surface rounded-2xl border border-line p-5 space-y-3 text-xs">
        <h3 className="font-bold text-sm text-[var(--navy)] uppercase tracking-wider">
          Upload Confidential Case Document
        </h3>
        <p className="text-muted text-[11px]">
          Attach petitions, court orders, or affidavits. Visible only to authorized matter participants.
        </p>
        <label className="block w-full cursor-pointer rounded-xl border-2 border-dashed border-line p-4 text-center hover:bg-slate-50 transition">
          {uploading ? (
            <div className="flex items-center justify-center gap-2 text-muted">
              <Loader2 className="h-4 w-4 animate-spin text-[var(--primary-button)]" />
              <span>Attaching file...</span>
            </div>
          ) : (
            <div className="space-y-1">
              <Upload className="mx-auto h-5 w-5 text-muted" />
              <p className="font-bold text-[var(--primary-button)]">Click to Upload Document</p>
              <p className="text-[10px] text-muted">PDF, PNG, JPEG up to 8MB</p>
            </div>
          )}
          <input
            type="file"
            className="hidden"
            accept=".pdf,.png,.jpg,.jpeg"
            disabled={uploading}
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void handleFileUpload(file);
            }}
          />
        </label>
      </article>
    </div>
  );
}

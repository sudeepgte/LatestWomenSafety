"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Activity, CheckCircle2, Loader2, Save } from "lucide-react";
import type { MemberFitnessDashboardPayload } from "@/lib/fitness-member-dashboard";
import { api } from "@/lib/api-client";
import { useToasts } from "@/components/ui/toast";
import { formatWhen } from "@/lib/time";

export function ProgressTab({
  data,
  trainerUserId,
}: {
  data: MemberFitnessDashboardPayload;
  trainerUserId?: string;
}) {
  const router = useRouter();
  const push = useToasts((s) => s.push);
  const [isPending, startTransition] = useTransition();

  const [weightKg, setWeightKg] = useState("");
  const [heightCm, setHeightCm] = useState("");
  const [bodyFatPercent, setBodyFatPercent] = useState("");
  const [muscleMassKg, setMuscleMassKg] = useState("");
  const [chestCm, setChestCm] = useState("");
  const [waistCm, setWaistCm] = useState("");
  const [hipCm, setHipCm] = useState("");
  const [notes, setNotes] = useState("");

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const toNum = (v: string) => {
      const n = Number(v);
      return v.trim() !== "" && Number.isFinite(n) && n > 0 ? n : undefined;
    };

    const payload = {
      trainerUserId: trainerUserId || data.memberships[0]?.trainerUserId || undefined,
      weightKg: toNum(weightKg),
      heightCm: toNum(heightCm),
      bodyFatPercent: toNum(bodyFatPercent),
      muscleMassKg: toNum(muscleMassKg),
      chestCm: toNum(chestCm),
      waistCm: toNum(waistCm),
      hipCm: toNum(hipCm),
      notes: notes.trim() || undefined,
    };

    if (
      !payload.weightKg &&
      !payload.heightCm &&
      !payload.bodyFatPercent &&
      !payload.muscleMassKg &&
      !payload.chestCm &&
      !payload.waistCm &&
      !payload.hipCm &&
      !payload.notes
    ) {
      push("Please enter at least one measurement or description.", "err");
      return;
    }

    startTransition(async () => {
      try {
        await api("/api/fitness/member/metrics", {
          method: "POST",
          body: JSON.stringify(payload),
        });
        setWeightKg("");
        setHeightCm("");
        setBodyFatPercent("");
        setMuscleMassKg("");
        setChestCm("");
        setWaistCm("");
        setHipCm("");
        setNotes("");
        push("Body progress submitted to your trainer!", "ok");
        router.refresh();
      } catch (err) {
        push(err instanceof Error ? err.message : "Failed to save body progress.", "err");
      }
    });
  }

  return (
    <div id="my-progress" className="space-y-6">
      <section className="rounded-2xl border border-slate-200/90 bg-white p-5 sm:p-6 shadow-xs">
        <div className="border-b border-slate-100 pb-4">
          <h2 className="flex items-center gap-2 text-base font-extrabold text-[#0F172A]">
            <Activity className="h-4 w-4 text-[#F43F5E]" />
            <span>Submit Body Progress &amp; Measurements</span>
          </h2>
          <p className="mt-1 text-xs text-[#64748B]">
            Fill in your latest body measurements and notes. Your submission is sent directly to your fitness trainer&apos;s progress dashboard.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4 text-xs">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label className="mb-1 block font-bold text-[#0F172A]">Weight (kg)</label>
              <input
                type="number"
                step="0.1"
                min="1"
                value={weightKg}
                onChange={(e) => setWeightKg(e.target.value)}
                placeholder="e.g. 62.5"
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-medium text-[#0F172A] focus:border-[#F43F5E] focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block font-bold text-[#0F172A]">Height (cm)</label>
              <input
                type="number"
                step="0.1"
                min="1"
                value={heightCm}
                onChange={(e) => setHeightCm(e.target.value)}
                placeholder="e.g. 165"
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-medium text-[#0F172A] focus:border-[#F43F5E] focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block font-bold text-[#0F172A]">Body Fat (%)</label>
              <input
                type="number"
                step="0.1"
                min="1"
                max="80"
                value={bodyFatPercent}
                onChange={(e) => setBodyFatPercent(e.target.value)}
                placeholder="e.g. 22.4"
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-medium text-[#0F172A] focus:border-[#F43F5E] focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block font-bold text-[#0F172A]">Muscle Mass (kg)</label>
              <input
                type="number"
                step="0.1"
                min="1"
                value={muscleMassKg}
                onChange={(e) => setMuscleMassKg(e.target.value)}
                placeholder="e.g. 28.0"
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-medium text-[#0F172A] focus:border-[#F43F5E] focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block font-bold text-[#0F172A]">Chest (cm)</label>
              <input
                type="number"
                step="0.1"
                min="1"
                value={chestCm}
                onChange={(e) => setChestCm(e.target.value)}
                placeholder="e.g. 90"
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-medium text-[#0F172A] focus:border-[#F43F5E] focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block font-bold text-[#0F172A]">Waist (cm)</label>
              <input
                type="number"
                step="0.1"
                min="1"
                value={waistCm}
                onChange={(e) => setWaistCm(e.target.value)}
                placeholder="e.g. 72"
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-medium text-[#0F172A] focus:border-[#F43F5E] focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block font-bold text-[#0F172A]">Hip (cm)</label>
              <input
                type="number"
                step="0.1"
                min="1"
                value={hipCm}
                onChange={(e) => setHipCm(e.target.value)}
                placeholder="e.g. 95"
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-medium text-[#0F172A] focus:border-[#F43F5E] focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block font-bold text-[#0F172A]">Description / Notes</label>
            <textarea
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Share how you're feeling, energy levels, workout milestones, or notes for your trainer..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs font-medium text-[#0F172A] focus:border-[#F43F5E] focus:bg-white focus:outline-none"
            />
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="submit"
              disabled={isPending}
              className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#F43F5E] px-5 text-xs font-bold text-white shadow-xs transition hover:bg-[#E11D48] disabled:opacity-60"
            >
              {isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              <span>{isPending ? "Submitting..." : "Submit Body Progress"}</span>
            </button>
          </div>
        </form>
      </section>

      {data.metrics.length > 0 ? (
        <section className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs space-y-3">
          <h3 className="flex items-center gap-2 text-sm font-extrabold text-[#0F172A]">
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            <span>Submitted Progress History ({data.metrics.length})</span>
          </h3>
          <div className="divide-y divide-slate-100">
            {data.metrics.map((m) => (
              <div key={m.id} className="py-3 text-xs space-y-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-bold text-[#0F172A]">{formatWhen(m.assessedAt)}</span>
                  <span className="text-[11px] text-[#64748B]">Coach {m.trainerName}</span>
                </div>
                <div className="flex flex-wrap gap-3 text-[11px] text-slate-700">
                  {m.weightKg != null ? <span>Weight: <strong>{m.weightKg} kg</strong></span> : null}
                  {m.bodyFatPercent != null ? <span>Body Fat: <strong>{m.bodyFatPercent}%</strong></span> : null}
                  {m.muscleMassKg != null ? <span>Muscle: <strong>{m.muscleMassKg} kg</strong></span> : null}
                  {m.chestCm != null ? <span>Chest: <strong>{m.chestCm} cm</strong></span> : null}
                  {m.waistCm != null ? <span>Waist: <strong>{m.waistCm} cm</strong></span> : null}
                  {m.hipCm != null ? <span>Hip: <strong>{m.hipCm} cm</strong></span> : null}
                </div>
                {m.notes ? <p className="text-[#64748B]">{m.notes}</p> : null}
              </div>
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}

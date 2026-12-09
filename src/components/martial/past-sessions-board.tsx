"use client";

import Link from "next/link";
import { Archive } from "lucide-react";
import { formatPaise } from "@/lib/money";

export type PastSessionsData = {
  todayDate: string;
  today: Array<{
    id: string;
    name: string;
    discipline: string;
    instructorName: string;
    startTime: string;
    endTime: string;
    held: number;
    capacity: number;
    status: string;
    trainingMode: string;
    recordedCount: number;
    presentCount: number;
    qrActive: boolean;
  }>;
  upcoming: Array<{
    key: string;
    occurrenceDate: string;
    weekday: string;
    batchId: string;
    batchName: string;
    discipline: string;
    instructorName: string;
    timeRange: string;
    trainingMode: string;
    heldSeats: number;
    capacity: number;
    status: string;
  }>;
  completed: Array<{
    key: string;
    occurrenceDate: string;
    batchId: string;
    batchName: string;
    discipline: string;
    instructorName: string;
    timeRange: string;
    presentCount: number;
    lateCount: number;
    absentCount: number;
    excusedCount: number;
    recordedCount: number;
    qrUsed: boolean;
    manualUsed: boolean;
    qrClosedCount: number;
  }>;
  cancelledDates: Array<{
    date: string;
    weekday: string;
    reason: string;
    affectedBatches: string[];
  }>;
  closed: Array<{
    id: string;
    name: string;
    discipline: string;
    instructorName: string;
    days: string[];
    monthlyFeeMinor: number;
    closedAt: string | Date | null;
  }>;
};

export function PastSessionsBoard({ data }: { data: PastSessionsData }) {
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-[#e2e8f0] bg-white p-6">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#e11d48]">Past Sessions</p>
          <h1 className="mt-1 text-2xl font-black text-[#0f172a]">Closed Batches</h1>
          <p className="mt-1 text-sm text-[#64748b]">
            All batches closed by your centre appear here.
          </p>
        </div>
        <Link href="/centres/batches" className="rounded-xl border border-[#e2e8f0] px-4 py-2 text-xs font-bold text-[#0f172a] hover:bg-[#f8fafc]">
          Manage Batches
        </Link>
      </div>

      {data.closed.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-[#e2e8f0] bg-white p-10 text-center">
          <Archive className="mx-auto h-8 w-8 text-[#94a3b8]" />
          <p className="mt-3 text-sm font-bold text-[#0f172a]">No closed batches yet</p>
          <p className="mt-1 text-xs text-[#64748b]">When you close a batch from Programs &amp; Batches, it will appear here.</p>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {data.closed.map((batch) => (
            <article key={batch.id} className="flex flex-col justify-between rounded-2xl border border-[#e2e8f0] bg-white p-5 shadow-xs">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded-full bg-[#fff1f2] px-2.5 py-0.5 text-[11px] font-bold text-[#e11d48]">
                    {batch.discipline}
                  </span>
                  <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-bold text-slate-600">
                    Closed
                  </span>
                </div>
                <h2 className="mt-3 text-base font-black text-[#0f172a]">{batch.name}</h2>
                <p className="mt-1 text-xs font-medium text-[#64748b]">
                  Instructor: {batch.instructorName}
                </p>
                <p className="mt-1 text-xs text-[#334155]">
                  Schedule: {batch.days.length ? batch.days.join(", ") : "—"}
                </p>
                <p className="mt-2 text-sm font-extrabold text-[#0f172a]">
                  {formatPaise(batch.monthlyFeeMinor)} / month
                </p>
              </div>
              <div className="mt-4 border-t border-[#f1f5f9] pt-3">
                <Link className="text-xs font-bold text-[#e11d48] hover:underline" href="/centres/batches">
                  Review or Reopen in Batches →
                </Link>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

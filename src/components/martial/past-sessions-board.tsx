"use client";

import Link from "next/link";
import { useState } from "react";
import { Calendar, CheckCircle2, Clock, QrCode, XCircle } from "lucide-react";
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

const TABS = [
  { id: "today", label: "Today's Sessions", icon: Clock },
  { id: "upcoming", label: "Upcoming (7 Days)", icon: Calendar },
  { id: "completed", label: "Completed Sessions", icon: CheckCircle2 },
  { id: "cancelled", label: "Blocked Dates & Closed", icon: XCircle },
] as const;

export function PastSessionsBoard({ data }: { data: PastSessionsData }) {
  const [tab, setTab] = useState<(typeof TABS)[number]["id"]>("completed");

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4 rounded-3xl border border-[#e2e8f0] bg-white p-6">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#e11d48]">Academy Schedule & History</p>
          <h1 className="mt-1 text-2xl font-black text-[#0f172a]">Sessions, Upcoming & Past History</h1>
          <p className="mt-1 max-w-2xl text-sm text-[#64748b]">
            Completed sessions reflect actual recorded attendance rosters or closed QR check-in windows. Classes are never auto-marked as completed purely by clock time.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/centres/attendance" className="rounded-xl bg-[#f43f5e] px-4 py-2 text-xs font-bold text-white">Open Attendance</Link>
          <Link href="/centres/batches" className="rounded-xl border border-[#e2e8f0] px-4 py-2 text-xs font-bold text-[#0f172a]">Manage Batches</Link>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <SummaryCard label={`Today (${data.todayDate})`} value={String(data.today.length)} />
        <SummaryCard label="Upcoming (Next 7d)" value={String(data.upcoming.length)} />
        <SummaryCard label="Completed Recorded" value={String(data.completed.length)} />
        <SummaryCard label="Blocked Dates / Closed" value={`${data.cancelledDates.length} / ${data.closed.length}`} />
      </div>

      <div className="flex flex-wrap gap-2">
        {TABS.map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-bold transition ${
                active ? "bg-[#0f172a] text-white" : "border border-[#e2e8f0] bg-white text-[#334155] hover:bg-[#f8fafc]"
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      {tab === "today" ? (
        <section className="space-y-3">
          {data.today.length === 0 ? (
            <EmptyBox message="No batches are scheduled for today or today is marked as a blocked holiday date." />
          ) : (
            data.today.map((item) => (
              <article key={item.id} className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#e2e8f0] bg-white p-4">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="rounded-full bg-[#fff1f2] px-2.5 py-0.5 text-[11px] font-bold text-[#e11d48]">{item.discipline}</span>
                    {item.qrActive ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700">
                        <QrCode className="h-3 w-3" /> QR Open
                      </span>
                    ) : null}
                  </div>
                  <h2 className="mt-1 font-bold text-[#0f172a]">{item.name}</h2>
                  <p className="text-sm text-[#64748b]">{item.instructorName} · {item.startTime}–{item.endTime} · {item.trainingMode === "ONLINE" ? "Live Virtual" : "Offline Studio"}</p>
                  <p className="mt-1 text-xs text-[#334155]">
                    Seats filled: {item.held}/{item.capacity} · Attendance marked today: <strong>{item.presentCount}</strong> present / {item.recordedCount} recorded
                  </p>
                </div>
                <Link href="/centres/attendance" className="rounded-xl bg-[#f43f5e] px-3.5 py-2 text-xs font-bold text-white">Mark Attendance / QR</Link>
              </article>
            ))
          )}
        </section>
      ) : null}

      {tab === "upcoming" ? (
        <section className="overflow-x-auto rounded-2xl border border-[#e2e8f0] bg-white">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-[#e2e8f0] bg-[#f8fafc] text-xs uppercase text-[#64748b]">
                <th className="p-3">Date & Day</th>
                <th className="p-3">Batch</th>
                <th className="p-3">Instructor</th>
                <th className="p-3">Time</th>
                <th className="p-3">Seats</th>
                <th className="p-3">Mode</th>
              </tr>
            </thead>
            <tbody>
              {data.upcoming.length === 0 ? (
                <tr><td className="p-6 text-[#64748b]" colSpan={6}>No upcoming scheduled sessions found in the next 7 days.</td></tr>
              ) : (
                data.upcoming.map((row) => (
                  <tr key={row.key} className="border-t border-[#e2e8f0]">
                    <td className="p-3 font-semibold">{row.occurrenceDate} <span className="text-xs text-[#64748b]">({row.weekday})</span></td>
                    <td className="p-3"><p className="font-bold text-[#0f172a]">{row.batchName}</p><p className="text-xs text-[#e11d48]">{row.discipline}</p></td>
                    <td className="p-3">{row.instructorName}</td>
                    <td className="p-3">{row.timeRange}</td>
                    <td className="p-3">{row.heldSeats}/{row.capacity}</td>
                    <td className="p-3">{row.trainingMode === "ONLINE" ? "Live Virtual" : "Offline Studio"}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </section>
      ) : null}

      {tab === "completed" ? (
        <section className="overflow-x-auto rounded-2xl border border-[#e2e8f0] bg-white">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-[#e2e8f0] bg-[#f8fafc] text-xs uppercase text-[#64748b]">
                <th className="p-3">Session Date</th>
                <th className="p-3">Batch & Instructor</th>
                <th className="p-3">Present / Late</th>
                <th className="p-3">Absent / Excused</th>
                <th className="p-3">Total Recorded</th>
                <th className="p-3">Method</th>
              </tr>
            </thead>
            <tbody>
              {data.completed.length === 0 ? (
                <tr><td className="p-6 text-[#64748b]" colSpan={6}>No completed sessions recorded yet. Save an attendance roster or run a QR check-in session to record history.</td></tr>
              ) : (
                data.completed.map((row) => (
                  <tr key={row.key} className="border-t border-[#e2e8f0]">
                    <td className="p-3 font-semibold">{row.occurrenceDate}<br /><span className="text-xs text-[#64748b]">{row.timeRange}</span></td>
                    <td className="p-3"><p className="font-bold text-[#0f172a]">{row.batchName}</p><p className="text-xs text-[#64748b]">{row.discipline} · {row.instructorName}</p></td>
                    <td className="p-3 font-semibold text-emerald-700">{row.presentCount} Present · {row.lateCount} Late</td>
                    <td className="p-3 text-[#64748b]">{row.absentCount} Absent · {row.excusedCount} Excused</td>
                    <td className="p-3 font-bold">{row.recordedCount} marks</td>
                    <td className="p-3">
                      <div className="flex flex-wrap gap-1">
                        {row.manualUsed ? <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold">Manual</span> : null}
                        {row.qrUsed ? <span className="rounded-full bg-[#fff1f2] px-2 py-0.5 text-[11px] font-semibold text-[#e11d48]">QR Check-In</span> : null}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </section>
      ) : null}

      {tab === "cancelled" ? (
        <div className="grid gap-4 lg:grid-cols-2">
          <section className="rounded-2xl border border-[#e2e8f0] bg-white p-5">
            <h2 className="font-bold text-[#0f172a]">Blocked Holiday / Cancelled Dates</h2>
            {data.cancelledDates.length === 0 ? (
              <p className="mt-3 text-sm text-[#64748b]">No blocked dates configured.</p>
            ) : (
              <div className="mt-3 space-y-2">
                {data.cancelledDates.map((d) => (
                  <div key={d.date} className="rounded-xl border border-[#e2e8f0] p-3">
                    <p className="font-semibold text-[#0f172a]">{d.date} ({d.weekday})</p>
                    <p className="text-xs text-[#64748b]">{d.reason}</p>
                    {d.affectedBatches.length ? <p className="mt-1 text-xs text-[#e11d48]">Affected schedules: {d.affectedBatches.join(", ")}</p> : null}
                  </div>
                ))}
              </div>
            )}
          </section>
          <section className="rounded-2xl border border-[#e2e8f0] bg-white p-5">
            <h2 className="font-bold text-[#0f172a]">Closed Batches</h2>
            {data.closed.length === 0 ? (
              <p className="mt-3 text-sm text-[#64748b]">No closed batches yet.</p>
            ) : (
              <div className="mt-3 space-y-2">
                {data.closed.map((batch) => (
                  <article key={batch.id} className="rounded-xl border border-[#e2e8f0] p-3">
                    <h3 className="font-bold text-[#0f172a]">{batch.name}</h3>
                    <p className="text-xs text-[#64748b]">{batch.discipline} · {batch.instructorName} · {batch.days.join(", ")} · {formatPaise(batch.monthlyFeeMinor)}</p>
                    <Link className="mt-2 inline-block text-xs font-bold text-[#e11d48]" href="/centres/batches">Review or Reopen in Batches →</Link>
                  </article>
                ))}
              </div>
            )}
          </section>
        </div>
      ) : null}
    </div>
  );
}

function SummaryCard({ label, value }: { label: string; value: string }) {
  return (
    <article className="rounded-2xl border border-[#e2e8f0] bg-white p-4">
      <p className="text-xs font-bold uppercase text-[#64748b]">{label}</p>
      <p className="mt-1 text-2xl font-black text-[#0f172a]">{value}</p>
    </article>
  );
}

function EmptyBox({ message }: { message: string }) {
  return <div className="rounded-2xl border border-[#e2e8f0] bg-white p-6 text-sm text-[#64748b]">{message}</div>;
}

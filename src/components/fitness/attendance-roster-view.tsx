"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import {
  QrCode as QrIcon,
  Search,
  Filter,
  Users,
  Calendar,
  Clock,
  CheckCircle2,
  XCircle,
  Copy,
  Check,
  RefreshCw,
  Download,
  AlertCircle,
  CheckSquare,
} from "lucide-react";
import { api } from "@/lib/api-client";
import { useToasts } from "@/components/ui/toast";

interface OptionItem {
  id: string;
  label: string;
  type: string;
}

interface TraineeItem {
  id: string;
  name: string;
  mark: { status: string } | null;
  memberships: {
    id: string;
    name: string;
    remaining: number;
    total: number;
    used: number;
    status: string;
  }[];
}

interface RosterData {
  occurrenceKey: string;
  trainees: TraineeItem[];
}

interface AttendanceRosterViewProps {
  options: OptionItem[];
}

export function AttendanceRosterView({ options }: AttendanceRosterViewProps) {
  const push = useToasts((state) => state.push);
  const [isPending, startTransition] = useTransition();

  const [selectedOption, setSelectedOption] = useState<OptionItem | null>(options[0] || null);
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [roster, setRoster] = useState<RosterData | null>(null);
  const [statuses, setStatuses] = useState<Record<string, string>>({});
  const [remarks, setRemarks] = useState<Record<string, string>>({});
  const [searchQuery, setSearchQuery] = useState("");
  const [qrWindow, setQrWindow] = useState<{ qrDataUrl: string; token: string; expiresAt: string; occurrenceKey: string } | null>(null);
  const [copiedToken, setCopiedToken] = useState(false);

  // Load roster
  const loadRoster = async () => {
    if (!selectedOption) return;
    try {
      const res = await api<RosterData>(
        `/api/fitness/trainer/roster?resourceType=${selectedOption.type}&resourceId=${selectedOption.id}&date=${date}`
      );
      setRoster(res);
      const initialMap: Record<string, string> = {};
      res.trainees.forEach((t) => {
        initialMap[t.id] = t.mark?.status || "ABSENT";
      });
      setStatuses(initialMap);
    } catch (err: unknown) {
      push((err instanceof Error ? err.message : null) || "Failed to load roster.", "err");
    }
  };

  // Open dynamic QR window
  const handleOpenQr = async () => {
    if (!selectedOption) return;
    startTransition(async () => {
      try {
        const res = await api<{ qrDataUrl: string; token: string; expiresAt: string; occurrenceKey: string }>(
          "/api/fitness/trainer/qr",
          {
            method: "POST",
            body: JSON.stringify({
              resourceType: selectedOption.type,
              resourceId: selectedOption.id,
              date,
            }),
          }
        );
        setQrWindow(res);
        push("Dynamic attendance QR window opened!", "ok");
      } catch (err: unknown) {
        push((err instanceof Error ? err.message : null) || "Failed to open QR attendance window.", "err");
      }
    });
  };

  // Close QR window
  const handleCloseQr = async () => {
    if (!qrWindow) return;
    try {
      await api("/api/fitness/trainer/qr/close", {
        method: "POST",
        body: JSON.stringify({ occurrenceKey: qrWindow.occurrenceKey }),
      });
      setQrWindow(null);
      push("Attendance QR window closed.", "ok");
    } catch (err: unknown) {
      push((err instanceof Error ? err.message : null) || "Failed to close QR window.", "err");
    }
  };

  // Save manual roster
  const handleSaveRoster = async () => {
    if (!roster || !selectedOption) return;
    startTransition(async () => {
      try {
        await api("/api/fitness/trainer/attendance", {
          method: "POST",
          body: JSON.stringify({
            occurrenceKey: roster.occurrenceKey,
            resourceType: selectedOption.type,
            resourceId: selectedOption.id,
            rows: roster.trainees.map((t) => ({
              memberId: t.id,
              status: statuses[t.id] || "ABSENT",
              purchaseId: t.memberships[0]?.id,
              remarks: remarks[t.id],
            })),
          }),
        });
        push("Attendance roster and credits updated successfully!", "ok");
        loadRoster();
      } catch (err: unknown) {
        push((err instanceof Error ? err.message : null) || "Failed to save attendance.", "err");
      }
    });
  };

  const filteredTrainees = (roster?.trainees || []).filter((t) => {
    if (searchQuery.trim()) {
      return t.name.toLowerCase().includes(searchQuery.toLowerCase());
    }
    return true;
  });

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-500 mb-1">
            <span>Trainer Studio</span>
            <span>/</span>
            <span className="text-[var(--primary-button)] font-bold">Attendance & Roster</span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Attendance Verification & Desk Roster
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Verify member arrivals via scannable QR passes, manual package codes, and atomic credit deductions.
          </p>
        </div>

        {selectedOption && (
          <button
            onClick={handleOpenQr}
            className="inline-flex items-center gap-1.5 self-start sm:self-auto rounded-xl bg-[var(--primary-button)] px-4 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-[var(--primary-button-hover)] transition"
          >
            <QrIcon className="h-4 w-4" />
            Open Attendance QR Window
          </button>
        )}
      </div>

      {/* Target Selector Bar */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs flex flex-col md:flex-row items-center gap-3">
        <div className="w-full md:flex-1">
          <label className="text-[10px] font-bold uppercase text-slate-400 block mb-1">Select Event / Package</label>
          <select
            value={selectedOption?.id || ""}
            onChange={(e) => {
              const opt = options.find((o) => o.id === e.target.value);
              setSelectedOption(opt || null);
            }}
            className="w-full rounded-xl border border-slate-200 bg-white p-2 text-xs font-semibold text-slate-800 focus:border-[var(--primary-button)] focus:outline-none"
          >
            {options.map((opt) => (
              <option key={opt.id} value={opt.id}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        <div className="w-full md:w-48">
          <label className="text-[10px] font-bold uppercase text-slate-400 block mb-1">Attendance Date</label>
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="w-full rounded-xl border border-slate-200 p-2 text-xs font-medium focus:border-[var(--primary-button)] focus:outline-none"
          />
        </div>

        <button
          onClick={loadRoster}
          className="w-full md:w-auto mt-auto rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-100 transition shadow-2xs"
        >
          Load Enrolled Roster
        </button>
      </div>

      {/* Active Dynamic QR Window Banner */}
      {qrWindow && (
        <div className="rounded-3xl border border-rose-200 bg-rose-50/50 p-6 text-center shadow-xs">
          <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--primary-button)] block">
            Live Dynamic Screen QR Window Active
          </span>
          <h3 className="text-base font-bold text-slate-900 mt-1">
            Display this QR to members checking in
          </h3>

          <div className="mx-auto my-4 flex w-fit items-center justify-center rounded-2xl border border-slate-200 bg-white p-4 shadow-inner">
            <img src={qrWindow.qrDataUrl} alt="Attendance QR" className="h-56 w-56 object-contain" />
          </div>

          <p className="text-xs text-slate-500 max-w-sm mx-auto">
            Expires at {new Date(qrWindow.expiresAt).toLocaleTimeString("en-IN")}. Eligible enrolled members who scan this code will be marked Present automatically with 1 credit deducted.
          </p>

          <div className="mt-4 flex items-center justify-center gap-3">
            <button
              onClick={() => {
                navigator.clipboard.writeText(qrWindow.token);
                setCopiedToken(true);
                setTimeout(() => setCopiedToken(false), 2000);
                push("Token copied!", "ok");
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700"
            >
              {copiedToken ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
              {copiedToken ? "Copied" : "Copy Token"}
            </button>

            <button
              onClick={handleCloseQr}
              className="rounded-xl border border-slate-300 bg-white px-4 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-50"
            >
              Close Window
            </button>
          </div>
        </div>
      )}

      {/* Roster Table Section */}
      {roster ? (
        <div className="rounded-3xl border border-slate-200 bg-white shadow-xs overflow-hidden">
          <div className="p-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-bold text-slate-900">Enrolled Trainee Roster</h3>
              <p className="text-xs text-slate-500">Occurrence: {roster.occurrenceKey}</p>
            </div>

            <div className="flex items-center gap-2">
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search member name..."
                className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-medium focus:border-[var(--primary-button)] focus:outline-none"
              />
              <button
                onClick={handleSaveRoster}
                disabled={isPending}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--primary-button)] px-4 py-1.5 text-xs font-bold text-white shadow-sm hover:bg-[var(--primary-button-hover)] transition"
              >
                <CheckSquare className="h-3.5 w-3.5" />
                Save Roster Changes
              </button>
            </div>
          </div>

          {filteredTrainees.length === 0 ? (
            <div className="p-12 text-center text-xs text-slate-400">
              No enrolled members found for this session occurrence.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-500 uppercase tracking-wider font-bold border-b border-slate-200/80">
                  <tr>
                    <th className="py-3 px-4">Trainee</th>
                    <th className="py-3 px-4">Active Membership</th>
                    <th className="py-3 px-4">Sessions Remaining</th>
                    <th className="py-3 px-4">Recorded Status</th>
                    <th className="py-3 px-4">Mark Attendance</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
                  {filteredTrainees.map((t) => {
                    const m = t.memberships[0];
                    return (
                      <tr key={t.id} className="hover:bg-slate-50/60 transition">
                        <td className="py-3.5 px-4 font-bold text-slate-900">{t.name}</td>
                        <td className="py-3.5 px-4 text-slate-600">{m ? m.name : "None recorded"}</td>
                        <td className="py-3.5 px-4 font-bold text-slate-900">
                          {m ? (m.total === 0 ? "Unlimited" : `${m.remaining} / ${m.total}`) : "—"}
                        </td>
                        <td className="py-3.5 px-4">
                          <span className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-bold ${
                            t.mark?.status === "PRESENT"
                              ? "bg-emerald-50 text-emerald-700"
                              : t.mark?.status === "LATE"
                              ? "bg-amber-50 text-amber-700"
                              : "bg-slate-100 text-slate-600"
                          }`}>
                            {t.mark?.status || "NOT MARKED"}
                          </span>
                        </td>
                        <td className="py-3.5 px-4">
                          <select
                            value={statuses[t.id] || "ABSENT"}
                            onChange={(e) => setStatuses({ ...statuses, [t.id]: e.target.value })}
                            className="rounded-xl border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold focus:border-[var(--primary-button)] focus:outline-none"
                          >
                            <option value="PRESENT">Present (Credit Deducted)</option>
                            <option value="LATE">Late (Credit Deducted)</option>
                            <option value="ABSENT">Absent (No Credit Deducted)</option>
                            <option value="EXCUSED">Excused</option>
                          </select>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : (
        <div className="rounded-3xl border border-dashed border-slate-200 bg-white p-12 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-50 text-[var(--primary-button)] mb-3">
            <Users className="h-6 w-6" />
          </div>
          <h3 className="text-sm font-bold text-slate-900">No Roster Selected</h3>
          <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
            Select a package, session, or class above and click &ldquo;Load Enrolled Roster&rdquo; to view enrolled participants.
          </p>
        </div>
      )}
    </div>
  );
}

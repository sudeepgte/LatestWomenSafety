"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import {
  Activity,
  Plus,
  Search,
  Filter,
  Users,
  Calendar,
  X,
  AlertCircle,
  TrendingUp,
  FileText,
  ChevronRight,
} from "lucide-react";
import { api } from "@/lib/api-client";
import { useToasts } from "@/components/ui/toast";

interface ClientOption {
  id: string;
  name: string;
}

interface MetricItem {
  id: string;
  member: {
    id: string;
    name: string;
  };
  assessedAt: string;
  weightGrams?: number | null;
  bodyFatBps?: number | null;
  chestMm?: number | null;
  waistMm?: number | null;
  hipMm?: number | null;
  muscleMassGrams?: number | null;
  notes?: string | null;
}

interface ClientProgressViewProps {
  initialMetrics: MetricItem[];
  clients: ClientOption[];
}

export function ClientProgressView({ initialMetrics, clients }: ClientProgressViewProps) {
  const push = useToasts((state) => state.push);
  const [metrics, setMetrics] = useState<MetricItem[]>(initialMetrics);
  const [isPending, startTransition] = useTransition();

  const [searchQuery, setSearchQuery] = useState("");
  const [clientFilter, setClientFilter] = useState("ALL");
  const [isModalOpen, setIsModalOpen] = useState(false);

  // Form state
  const [selectedClient, setSelectedClient] = useState(clients[0]?.id || "");
  const [assessedAt, setAssessedAt] = useState(() => new Date().toISOString().slice(0, 10));
  const [weightKg, setWeightKg] = useState("");
  const [bodyFatPercent, setBodyFatPercent] = useState("");
  const [chestCm, setChestCm] = useState("");
  const [waistCm, setWaistCm] = useState("");
  const [hipCm, setHipCm] = useState("");
  const [muscleMassKg, setMuscleMassKg] = useState("");
  const [notes, setNotes] = useState("");
  const [formError, setFormError] = useState("");

  const filteredMetrics = metrics.filter((m) => {
    if (clientFilter !== "ALL" && m.member.id !== clientFilter) return false;
    if (searchQuery.trim()) {
      return m.member.name.toLowerCase().includes(searchQuery.toLowerCase());
    }
    return true;
  });

  const handleLogMetric = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedClient) {
      setFormError("Select an enrolled client.");
      return;
    }
    setFormError("");

    startTransition(async () => {
      try {
        const res = await api<MetricItem>("/api/fitness/trainer/metrics", {
          method: "POST",
          body: JSON.stringify({
            memberId: selectedClient,
            assessedAt,
            weightKg: weightKg ? Number(weightKg) : undefined,
            bodyFatPercent: bodyFatPercent ? Number(bodyFatPercent) : undefined,
            chestCm: chestCm ? Number(chestCm) : undefined,
            waistCm: waistCm ? Number(waistCm) : undefined,
            hipCm: hipCm ? Number(hipCm) : undefined,
            muscleMassKg: muscleMassKg ? Number(muscleMassKg) : undefined,
            notes: notes.trim() || undefined,
          }),
        });

        const clientName = clients.find((c) => c.id === selectedClient)?.name || "Client";
        setMetrics((prev) => [{ ...res, member: { id: selectedClient, name: clientName } }, ...prev]);
        setIsModalOpen(false);
        push("Client physical metric logged successfully!", "ok");
      } catch (err: unknown) {
        setFormError((err instanceof Error ? err.message : null) || "Failed to log metrics.");
      }
    });
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-500 mb-1">
            <span>Trainer Studio</span>
            <span>/</span>
            <span className="text-[var(--primary-button)] font-bold">Client Progress</span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Client Progress & Fitness Assessments
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Track body metrics, capability logs, and milestones for enrolled clients. (Not medical diagnoses).
          </p>
        </div>

        {clients.length > 0 && (
          <button
            onClick={() => setIsModalOpen(true)}
            className="inline-flex items-center gap-1.5 self-start sm:self-auto rounded-xl bg-[var(--primary-button)] px-4 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-[var(--primary-button-hover)] transition"
          >
            <Plus className="h-4 w-4" />
            Log Client Metric
          </button>
        )}
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-3 gap-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <span className="text-[10px] uppercase font-bold text-slate-500 block">Enrolled Clients</span>
          <span className="text-2xl font-black text-slate-900 mt-1 block">{clients.length}</span>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <span className="text-[10px] uppercase font-bold text-rose-600 block">Logged Assessments</span>
          <span className="text-2xl font-black text-rose-700 mt-1 block">{metrics.length}</span>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <span className="text-[10px] uppercase font-bold text-emerald-700 block">Clients Tracked</span>
          <span className="text-2xl font-black text-emerald-800 mt-1 block">
            {new Set(metrics.map((m) => m.member.id)).size}
          </span>
        </div>
      </div>

      {/* Search and Client Filter */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs flex flex-col md:flex-row items-stretch md:items-center gap-3">
        <div className="relative flex-1 min-w-0">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by client name..."
            className="w-full rounded-xl border border-slate-200 pl-9 pr-3 py-2 text-xs font-medium focus:border-[var(--primary-button)] focus:outline-none"
          />
        </div>

        <select
          value={clientFilter}
          onChange={(e) => setClientFilter(e.target.value)}
          className="w-full md:w-auto shrink-0 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 focus:border-[var(--primary-button)] focus:outline-none"
        >
          <option value="ALL">All Clients ({clients.length})</option>
          {clients.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </div>

      {/* Metric Cards List */}
      {filteredMetrics.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-slate-200 bg-white p-12 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-50 text-[var(--primary-button)] mb-3">
            <Activity className="h-6 w-6" />
          </div>
          <h3 className="text-sm font-bold text-slate-900">No Assessment Records Found</h3>
          <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
            {metrics.length === 0
              ? clients.length === 0
                ? "You don't have any enrolled clients yet. As members purchase your packages, they will appear here."
                : "No assessments have been recorded yet. Click 'Log Client Metric' to track body metrics."
              : "No records match your search criteria."}
          </p>
          {metrics.length === 0 && clients.length > 0 && (
            <button
              onClick={() => setIsModalOpen(true)}
              className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-[var(--primary-button)] px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-[var(--primary-button-hover)] transition"
            >
              <Plus className="h-4 w-4" />
              Log First Assessment
            </button>
          )}
        </div>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-slate-200/90 bg-white shadow-xs">
          <table className="w-full min-w-[920px] text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                <th className="px-4 py-3">Client</th>
                <th className="px-3 py-3">Date</th>
                <th className="px-3 py-3">Weight</th>
                <th className="px-3 py-3">Height</th>
                <th className="px-3 py-3">Body Fat</th>
                <th className="px-3 py-3">Muscle</th>
                <th className="px-3 py-3">Chest</th>
                <th className="px-3 py-3">Waist</th>
                <th className="px-3 py-3">Hip</th>
                <th className="px-4 py-3">Description / Notes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredMetrics.map((m) => {
                const heightMatch = m.notes?.match(/Height:\s*([\d.]+)\s*cm/i);
                const heightText = heightMatch ? `${heightMatch[1]} cm` : "—";
                const cleanNotes = m.notes
                  ? m.notes.replace(/Height:\s*[\d.]+\s*cm\s*·?\s*/i, "").trim()
                  : "";
                return (
                  <tr key={m.id} className="hover:bg-slate-50/60 transition">
                    <td className="px-4 py-3 font-bold text-slate-900 whitespace-nowrap">{m.member.name}</td>
                    <td className="px-3 py-3 text-slate-500 whitespace-nowrap">
                      {new Date(m.assessedAt).toLocaleDateString()}
                    </td>
                    <td className="px-3 py-3 font-semibold text-slate-800 whitespace-nowrap">
                      {m.weightGrams ? `${(m.weightGrams / 1000).toFixed(1)} kg` : "—"}
                    </td>
                    <td className="px-3 py-3 font-semibold text-slate-800 whitespace-nowrap">{heightText}</td>
                    <td className="px-3 py-3 font-semibold text-slate-800 whitespace-nowrap">
                      {m.bodyFatBps ? `${(m.bodyFatBps / 100).toFixed(1)}%` : "—"}
                    </td>
                    <td className="px-3 py-3 font-semibold text-slate-800 whitespace-nowrap">
                      {m.muscleMassGrams ? `${(m.muscleMassGrams / 1000).toFixed(1)} kg` : "—"}
                    </td>
                    <td className="px-3 py-3 font-semibold text-slate-800 whitespace-nowrap">
                      {m.chestMm ? `${(m.chestMm / 10).toFixed(1)} cm` : "—"}
                    </td>
                    <td className="px-3 py-3 font-semibold text-slate-800 whitespace-nowrap">
                      {m.waistMm ? `${(m.waistMm / 10).toFixed(1)} cm` : "—"}
                    </td>
                    <td className="px-3 py-3 font-semibold text-slate-800 whitespace-nowrap">
                      {m.hipMm ? `${(m.hipMm / 10).toFixed(1)} cm` : "—"}
                    </td>
                    <td className="px-4 py-3 text-slate-600 max-w-[260px] truncate" title={cleanNotes || undefined}>
                      {cleanNotes || "—"}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Log Metric Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
          <div className="relative w-full max-w-lg rounded-3xl bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-base font-bold text-slate-900">Log Client Progress Assessment</h3>
                <p className="text-xs text-slate-500 mt-0.5">Record authentic body metric changes for enrolled clients.</p>
              </div>
              <button
                onClick={() => setIsModalOpen(false)}
                className="rounded-xl p-1.5 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleLogMetric} className="mt-4 space-y-3.5 text-xs">
              {formError && (
                <div className="rounded-xl bg-rose-50 border border-rose-200 p-2.5 text-rose-700 flex items-center gap-2">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  <span>{formError}</span>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Enrolled Trainee *</label>
                  <select
                    value={selectedClient}
                    onChange={(e) => setSelectedClient(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-white p-2.5 text-xs font-semibold focus:border-[var(--primary-button)] focus:outline-none"
                  >
                    {clients.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="font-bold text-slate-700 block mb-1">Assessment Date *</label>
                  <input
                    type="date"
                    value={assessedAt}
                    onChange={(e) => setAssessedAt(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 p-2 text-xs font-medium focus:border-[var(--primary-button)] focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Weight (kg)</label>
                  <input
                    type="number"
                    step="0.1"
                    placeholder="e.g. 68.5"
                    value={weightKg}
                    onChange={(e) => setWeightKg(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 p-2.5 text-xs font-medium focus:border-[var(--primary-button)] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Body Fat %</label>
                  <input
                    type="number"
                    step="0.1"
                    placeholder="e.g. 18.2"
                    value={bodyFatPercent}
                    onChange={(e) => setBodyFatPercent(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 p-2.5 text-xs font-medium focus:border-[var(--primary-button)] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Muscle Mass (kg)</label>
                  <input
                    type="number"
                    step="0.1"
                    placeholder="e.g. 32.0"
                    value={muscleMassKg}
                    onChange={(e) => setMuscleMassKg(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 p-2.5 text-xs font-medium focus:border-[var(--primary-button)] focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Chest (cm)</label>
                  <input
                    type="number"
                    step="0.1"
                    placeholder="e.g. 96"
                    value={chestCm}
                    onChange={(e) => setChestCm(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 p-2.5 text-xs font-medium focus:border-[var(--primary-button)] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Waist (cm)</label>
                  <input
                    type="number"
                    step="0.1"
                    placeholder="e.g. 78"
                    value={waistCm}
                    onChange={(e) => setWaistCm(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 p-2.5 text-xs font-medium focus:border-[var(--primary-button)] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Hip (cm)</label>
                  <input
                    type="number"
                    step="0.1"
                    placeholder="e.g. 94"
                    value={hipCm}
                    onChange={(e) => setHipCm(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 p-2.5 text-xs font-medium focus:border-[var(--primary-button)] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Trainer Observations & Milestones</label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="e.g. Improvement in core stability and stamina. Ready for advanced routine."
                  className="w-full rounded-xl border border-slate-200 p-2.5 text-xs font-medium focus:border-[var(--primary-button)] focus:outline-none"
                />
              </div>

              <div className="mt-5 pt-3 border-t border-slate-100 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isPending}
                  className="rounded-xl bg-[var(--primary-button)] px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-[var(--primary-button-hover)] transition disabled:opacity-50"
                >
                  {isPending ? "Logging..." : "Save Assessment"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

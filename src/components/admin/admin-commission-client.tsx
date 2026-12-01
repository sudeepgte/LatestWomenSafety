"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { ModuleKey } from "@prisma/client";
import {
  AlertTriangle,
  ArrowLeft,
  Calculator,
  CalendarClock,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  History,
  Lock,
  Percent,
  ShieldCheck,
  SlidersHorizontal,
  TrendingUp,
  Wallet,
} from "lucide-react";
import { ApiClientError, api } from "@/lib/api-client";
import { assertCommissionWorkspace } from "@/lib/admin-ops";
import { useToasts } from "@/components/ui/toast";
import { formatPaise } from "@/lib/money";
import { formatWhen } from "@/lib/time";
import {
  SERVICE_TYPE_LABELS,
  bpsToPercentLabel,
  bpsToPercentNumber,
  calculateCommissionBreakdown,
} from "@/lib/commission";
import type { getCommissionWorkspace } from "@/server/services/commission-service";
import {
  AdminDetailDrawer,
  AdminKpiCard,
  AdminOpsHeader,
  RefreshActionButton,
  StaleDataAlert,
  TonePill,
} from "@/components/admin/admin-ops-shared";

type WorkspaceData = Awaited<ReturnType<typeof getCommissionWorkspace>>;
type ModuleEntry = WorkspaceData["modules"][number];

function readinessBadge(readiness: ModuleEntry["readiness"]) {
  if (readiness === "ACTIVE") return <TonePill label="Live Operational" tone="success" />;
  if (readiness === "INTEGRATION_PENDING") return <TonePill label="Integration Pending" tone="warning" />;
  return <TonePill label="Non-Commissionable" tone="neutral" />;
}

export function AdminCommissionClient({
  initialData,
  initialModule,
}: {
  initialData: WorkspaceData;
  initialModule?: string;
}) {
  const [data, setData] = useState<WorkspaceData>(initialData);
  const [refreshing, setRefreshing] = useState(false);
  const [syncError, setSyncError] = useState<{ message: string; status?: number } | null>(null);

  const validInitialModule =
    initialData.modules.find((m) => m.module === initialModule)?.module ?? "DOCTORS";

  // Live financial preview calculator state
  const [calcModule, setCalcModule] = useState<ModuleKey>(validInitialModule);
  const [calcServiceType, setCalcServiceType] = useState<string>("ALL");
  const [calcSampleInr, setCalcSampleInr] = useState<string>("1500");

  // Edit + 2-Step Confirmation drawer state
  const [editingModule, setEditingModule] = useState<ModuleEntry | null>(null);
  const [editStep, setEditStep] = useState<"EDIT" | "CONFIRM">("EDIT");
  const [editServiceType, setEditServiceType] = useState<string>("ALL");
  const [editPercentStr, setEditPercentStr] = useState<string>("10");
  const [editTiming, setEditTiming] = useState<"IMMEDIATE" | "SCHEDULED">("IMMEDIATE");
  const [editEffectiveAt, setEditEffectiveAt] = useState<string>("");
  const [editReason, setEditReason] = useState<string>("");
  const [editNotes, setEditNotes] = useState<string>("");
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  // Version history drawer state + filter & pagination
  const [historyModule, setHistoryModule] = useState<ModuleEntry | null>(null);
  const [historyScopeFilter, setHistoryScopeFilter] = useState<string>("ALL");
  const [historyPage, setHistoryPage] = useState<number>(1);
  const historyPageSize = 8;

  const refreshSeqRef = useRef(0);
  const abortRef = useRef<AbortController | null>(null);
  const pushToast = useToasts((state) => state.push);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  async function refreshWorkspace(): Promise<WorkspaceData | null> {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    const seq = ++refreshSeqRef.current;

    setRefreshing(true);
    setSyncError(null);
    try {
      const raw = await api<WorkspaceData>("/api/admin/commissions", {
        cache: "no-store",
        signal: controller.signal,
      });
      if (seq !== refreshSeqRef.current) return null;
      const validated = assertCommissionWorkspace(raw);
      setData(validated);
      // Keep open history drawer synced if currently viewing a module
      setHistoryModule((prev) => (prev ? validated.modules.find((m) => m.module === prev.module) ?? prev : null));
      return validated;
    } catch (err) {
      if ((err as Error)?.name === "AbortError" || seq !== refreshSeqRef.current) return null;
      const msg = err instanceof Error ? err.message : "Failed to refresh commissions.";
      const status = err instanceof ApiClientError ? err.status : undefined;
      setSyncError({ message: msg, status });
      pushToast(msg, "err");
      return null;
    } finally {
      if (seq === refreshSeqRef.current) setRefreshing(false);
    }
  }

  function currentRateForScope(mod: ModuleEntry, serviceType: string): number {
    if (serviceType === "ALL") {
      return mod.activeDefaultRule?.commissionRateBps ?? mod.defaultRateBps;
    }
    return (
      mod.serviceOverrides.find((o) => o.serviceType === serviceType)?.activeRule?.commissionRateBps ??
      mod.activeDefaultRule?.commissionRateBps ??
      mod.defaultRateBps
    );
  }

  function openEditor(mod: ModuleEntry, initialServiceType = "ALL") {
    const currentBps = currentRateForScope(mod, initialServiceType);
    setEditingModule(mod);
    setEditStep("EDIT");
    setEditServiceType(initialServiceType);
    setEditPercentStr(String(bpsToPercentNumber(currentBps)));
    setEditTiming("IMMEDIATE");
    setEditEffectiveAt("");
    setEditReason("");
    setEditNotes("");
    setSaveError(null);
  }

  function handleSelectServiceInEditor(serviceType: string) {
    if (!editingModule) return;
    setEditServiceType(serviceType);
    setEditPercentStr(String(bpsToPercentNumber(currentRateForScope(editingModule, serviceType))));
  }

  function validateBeforeReview(): { rateBps: number; effectiveFromIso: string | null } | null {
    setSaveError(null);
    const parsedPct = Number(editPercentStr);
    if (!Number.isFinite(parsedPct) || parsedPct < 0 || parsedPct > 100) {
      setSaveError("Enter a valid commission percentage between 0% and 100%.");
      return null;
    }
    const rateBps = Math.round(parsedPct * 100);
    if (editReason.trim().length < 3) {
      setSaveError("Enter an administrative audit reason (at least 3 characters) describing why this rate changed.");
      return null;
    }
    let effectiveFromIso: string | null = null;
    if (editTiming === "SCHEDULED") {
      if (!editEffectiveAt) {
        setSaveError("Select a future effective date and time for a scheduled commission rule.");
        return null;
      }
      const parsedDate = new Date(editEffectiveAt);
      if (Number.isNaN(parsedDate.getTime()) || parsedDate.getTime() <= Date.now()) {
        setSaveError("Scheduled effective time must be in the future.");
        return null;
      }
      effectiveFromIso = parsedDate.toISOString();
    }
    return { rateBps, effectiveFromIso };
  }

  function handleReviewChanges() {
    if (!validateBeforeReview()) return;
    setEditStep("CONFIRM");
  }

  async function executeSaveRule() {
    if (!editingModule || saving) return;

    if (editStep !== "CONFIRM") {
      handleReviewChanges();
      return;
    }

    const validatedInput = validateBeforeReview();
    if (!validatedInput) {
      setEditStep("EDIT");
      return;
    }

    setSaving(true);
    try {
      await api("/api/admin/commissions", {
        method: "POST",
        body: JSON.stringify({
          module: editingModule.module,
          serviceType: editServiceType,
          rateBps: validatedInput.rateBps,
          effectiveFrom: validatedInput.effectiveFromIso,
          reason: editReason.trim(),
          notes: editNotes.trim() || undefined,
        }),
      });
      pushToast(
        `${editingModule.label} (${SERVICE_TYPE_LABELS[editServiceType] || editServiceType}) updated to ${bpsToPercentLabel(validatedInput.rateBps)}.`,
        "ok",
      );
      setEditingModule(null);
      await refreshWorkspace();
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : "Failed to save commission rule.");
    } finally {
      setSaving(false);
    }
  }

  function handleFormSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (editStep === "EDIT") {
      handleReviewChanges();
      return;
    }
    void executeSaveRule();
  }

  const calcModuleEntry = useMemo(
    () => data.modules.find((m) => m.module === calcModule) ?? data.modules[0],
    [data.modules, calcModule],
  );

  const calcEffectiveRateBps = useMemo(() => {
    if (!calcModuleEntry || !calcModuleEntry.isCommissionable) return 0;
    if (calcServiceType !== "ALL") {
      const override = calcModuleEntry.serviceOverrides.find((o) => o.serviceType === calcServiceType)?.activeRule;
      if (override) return override.commissionRateBps;
    }
    return calcModuleEntry.activeDefaultRule?.commissionRateBps ?? calcModuleEntry.defaultRateBps;
  }, [calcModuleEntry, calcServiceType]);

  const calcPreview = useMemo(() => {
    const inr = Number(calcSampleInr);
    const amountMinor = Number.isFinite(inr) && inr >= 0 ? Math.round(inr * 100) : 0;
    return calculateCommissionBreakdown(amountMinor, calcEffectiveRateBps, calcModuleEntry?.isCommissionable ?? false);
  }, [calcSampleInr, calcEffectiveRateBps, calcModuleEntry]);

  const editorParsedBps = useMemo(() => {
    const pct = Number(editPercentStr);
    if (!Number.isFinite(pct)) return 0;
    return Math.max(0, Math.min(10000, Math.round(pct * 100)));
  }, [editPercentStr]);

  const editorPreviousBps = useMemo(() => {
    if (!editingModule) return 0;
    return currentRateForScope(editingModule, editServiceType);
  }, [editingModule, editServiceType]);

  const editorSampleBreakdown = useMemo(
    () => calculateCommissionBreakdown(100000, editorParsedBps, true),
    [editorParsedBps],
  );

  const filteredHistory = useMemo(() => {
    if (!historyModule) return [];
    if (historyScopeFilter === "ALL") return historyModule.history;
    return historyModule.history.filter((r) => r.serviceType === historyScopeFilter);
  }, [historyModule, historyScopeFilter]);

  const historyPageCount = Math.max(1, Math.ceil(filteredHistory.length / historyPageSize));
  const pagedHistory = useMemo(
    () => filteredHistory.slice((historyPage - 1) * historyPageSize, historyPage * historyPageSize),
    [filteredHistory, historyPage],
  );

  return (
    <div className="space-y-6 pb-12">
      <AdminOpsHeader
        section="Finance"
        pageTitle="Commission Management"
        title="Centralized Commission Management"
        subtitle="Versioned, module-level commission governance across Fight D Fear verticals. Updates lock into new orders only — historical transactions and refunds remain immutable."
        actions={<RefreshActionButton loading={refreshing} onClick={() => void refreshWorkspace()} />}
      />

      <StaleDataAlert error={syncError} onRetry={() => void refreshWorkspace()} onDismiss={() => setSyncError(null)} />

      {/* Summary KPIs */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <AdminKpiCard
          label="Commissionable Modules"
          value={`${data.summary.activeModulesCount} / ${data.summary.totalModulesCount}`}
          subtext="6 service modules + 2 exempt venture flows"
          icon={SlidersHorizontal}
          accent="navy"
        />
        <AdminKpiCard
          label="Gross Settled Volume"
          value={formatPaise(data.summary.totalGrossMinor)}
          subtext="Across all settled platform orders"
          icon={TrendingUp}
          accent="emerald"
        />
        <AdminKpiCard
          label="Platform Commission Earned"
          value={formatPaise(data.summary.totalCommissionMinor)}
          subtext="Immutable ledger revenue collected"
          icon={Wallet}
          accent="rose"
        />
        <AdminKpiCard
          label="Baseline Default Rate"
          value={bpsToPercentLabel(data.legacyGlobalRateBps)}
          subtext={`${data.legacyGlobalRateBps} bps fallback benchmark`}
          icon={Percent}
          accent="amber"
        />
      </div>

      {/* Immutability Policy Notice */}
      <div className="rounded-2xl border border-slate-200 bg-slate-50/80 p-4 flex items-start gap-3">
        <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--navy)] text-white">
          <ShieldCheck className="h-4.5 w-4.5" />
        </span>
        <div className="text-xs text-slate-600 leading-relaxed">
          <p className="font-bold text-[var(--navy)]">Immutable Financial Snapshot Guarantee</p>
          <p className="mt-0.5">
            Every <code className="rounded bg-white px-1.5 py-0.5 font-mono text-[11px] border border-slate-200">PaymentOrder</code>{" "}
            snapshots the active commission rule version and basis points at checkout creation. Editing or scheduling a new rate creates a new audit-logged rule version and never alters completed payments, pending checkouts, or refund calculations.
          </p>
        </div>
      </div>

      {/* Interactive Live Preview Calculator */}
      <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[0_1px_3px_rgba(0,0,0,0.04)]">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <Calculator className="h-4 w-4 text-[var(--primary-button)]" />
              <h2 className="text-sm font-black uppercase tracking-wider text-[var(--navy)]">
                Live Commission Split Simulator
              </h2>
            </div>
            <p className="mt-0.5 text-xs text-slate-500">
              Simulate exact rupee splits (stored in integer paise) using current live PostgreSQL commission rules.
            </p>
          </div>
          <div className="grid gap-3 sm:grid-cols-3 lg:w-[60%]">
            <div>
              <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Module</label>
              <select
                aria-label="Simulator Module"
                value={calcModule}
                onChange={(e) => {
                  setCalcModule(e.target.value as ModuleKey);
                  setCalcServiceType("ALL");
                }}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-[var(--navy)]"
              >
                {data.modules.map((m) => (
                  <option key={m.module} value={m.module}>
                    {m.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Service Scope</label>
              <select
                aria-label="Simulator Service Scope"
                value={calcServiceType}
                onChange={(e) => setCalcServiceType(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-[var(--navy)]"
              >
                {(calcModuleEntry?.allowedServiceTypes ?? ["ALL"]).map((st) => (
                  <option key={st} value={st}>
                    {SERVICE_TYPE_LABELS[st] || st}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Booking Amount (INR)</label>
              <input
                type="number"
                aria-label="Simulator Booking Amount"
                min="0"
                step="1"
                value={calcSampleInr}
                onChange={(e) => setCalcSampleInr(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-[var(--navy)] tabular-nums"
              />
            </div>
          </div>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-4 border-t border-slate-100 pt-4">
          <div className="rounded-xl bg-slate-50 p-3">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Applied Rate</p>
            <p className="mt-1 text-lg font-black text-[var(--navy)] tabular-nums">
              {calcPreview.isCommissionable ? `${calcPreview.ratePercentLabel} (${calcPreview.rateBps} bps)` : "Exempt (0%)"}
            </p>
          </div>
          <div className="rounded-xl bg-slate-50 p-3">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Gross Customer Payment</p>
            <p className="mt-1 text-lg font-black text-[var(--navy)] tabular-nums">
              {formatPaise(calcPreview.grossMinor)}
            </p>
          </div>
          <div className="rounded-xl bg-[var(--rose-soft)] border border-[var(--rose-border)] p-3">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--primary-button)]">
              Platform Commission
            </p>
            <p className="mt-1 text-lg font-black text-[var(--primary-button)] tabular-nums">
              {formatPaise(calcPreview.commissionMinor)}
            </p>
          </div>
          <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3">
            <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">Provider Net Share</p>
            <p className="mt-1 text-lg font-black text-emerald-700 tabular-nums">
              {formatPaise(calcPreview.providerShareMinor)}
            </p>
          </div>
        </div>
      </div>

      {/* All 8 Platform Modules Governance Matrix */}
      <div className="rounded-2xl border border-slate-200/80 bg-white shadow-[0_1px_3px_rgba(0,0,0,0.04)] overflow-hidden">
        <div className="border-b border-slate-200/80 px-5 py-4 flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-black text-[var(--navy)]">Module Commission Rules Registry</h2>
            <p className="text-xs text-slate-500">
              Manage baseline rates, service-type overrides, and inspect version history per platform vertical.
            </p>
          </div>
          <span className="text-[11px] font-semibold text-slate-500">
            Last synced: {formatWhen(data.generatedAt)}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="data-table w-full min-w-[820px]">
            <thead>
              <tr>
                <th>Module & Scope</th>
                <th>Lifecycle Status</th>
                <th>Current Default Rate</th>
                <th>Service-Type Overrides</th>
                <th>Realized Volume</th>
                <th>Commission Earned</th>
                <th className="sticky right-0 z-10 bg-[#f8fafc] text-right shadow-[-6px_0_10px_-6px_rgba(15,23,42,0.08)] xl:static xl:shadow-none">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody>
              {data.modules.map((mod) => {
                const defaultRule = mod.activeDefaultRule;
                const scheduledRule = mod.scheduledDefaultRule;
                return (
                  <tr key={mod.module}>
                    <td>
                      <p className="font-bold text-[var(--navy)]">{mod.label}</p>
                      <p className="mt-0.5 text-xs text-slate-500 max-w-xs">{mod.description}</p>
                      <p className="mt-1 font-mono text-[10px] text-slate-400">{mod.module}</p>
                    </td>
                    <td>
                      <div className="space-y-1.5">
                        {readinessBadge(mod.readiness)}
                        {scheduledRule ? (
                          <div className="flex items-center gap-1 text-[11px] font-semibold text-amber-700">
                            <CalendarClock className="h-3.5 w-3.5" />
                            <span>
                              {scheduledRule.ratePercentLabel} starts {formatWhen(scheduledRule.effectiveFrom)}
                            </span>
                          </div>
                        ) : null}
                      </div>
                    </td>
                    <td>
                      {mod.isCommissionable ? (
                        <div>
                          <div className="flex items-baseline gap-1.5">
                            <span className="text-lg font-black text-[var(--navy)] tabular-nums">
                              {defaultRule ? defaultRule.ratePercentLabel : bpsToPercentLabel(mod.defaultRateBps)}
                            </span>
                            <span className="text-xs text-slate-500 tabular-nums">
                              ({defaultRule?.commissionRateBps ?? mod.defaultRateBps} bps)
                            </span>
                          </div>
                          {defaultRule ? (
                            <p className="mt-0.5 text-[11px] text-slate-500">
                              v{defaultRule.version} · active since {formatWhen(defaultRule.effectiveFrom)}
                            </p>
                          ) : null}
                        </div>
                      ) : (
                        <div className="inline-flex items-center gap-1.5 rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600">
                          <Lock className="h-3.5 w-3.5" /> Exempt (0%)
                        </div>
                      )}
                    </td>
                    <td>
                      {!mod.isCommissionable ? (
                        <span className="text-xs text-slate-400">Not applicable</span>
                      ) : mod.serviceOverrides.length === 0 ? (
                        <span className="text-xs text-slate-400">Default only</span>
                      ) : (
                        <div className="space-y-1">
                          {mod.serviceOverrides.map((ov) => (
                            <div
                              key={ov.serviceType}
                              className="flex items-center justify-between gap-2 rounded-lg border border-slate-200/80 bg-slate-50 px-2.5 py-1 text-xs"
                            >
                              <span className="font-medium text-slate-700">
                                {SERVICE_TYPE_LABELS[ov.serviceType] || ov.serviceType}
                              </span>
                              <span className="font-bold text-[var(--navy)] tabular-nums">
                                {ov.activeRule ? `${ov.activeRule.ratePercentLabel} (v${ov.activeRule.version})` : "Inherits"}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </td>
                    <td className="tabular-nums">
                      <p className="font-bold text-[var(--navy)]">{formatPaise(mod.metrics.grossMinor)}</p>
                      <p className="text-xs text-slate-500">{mod.metrics.orderCount} settled order(s)</p>
                    </td>
                    <td className="tabular-nums">
                      <p className="font-bold text-[var(--primary-button)]">
                        {formatPaise(mod.metrics.commissionMinor)}
                      </p>
                      {mod.metrics.refundedMinor > 0 ? (
                        <p className="text-xs text-amber-700">Refunds: {formatPaise(mod.metrics.refundedMinor)}</p>
                      ) : (
                        <p className="text-xs text-slate-400">No refunds</p>
                      )}
                    </td>
                    <td className="sticky right-0 z-10 bg-white text-right shadow-[-6px_0_10px_-6px_rgba(15,23,42,0.08)] xl:static xl:shadow-none xl:bg-transparent">
                      <div className="inline-flex items-center justify-end gap-2">
                        {mod.isCommissionable ? (
                          <button
                            type="button"
                            onClick={() => openEditor(mod, "ALL")}
                            className="rounded-xl bg-[var(--navy)] px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 transition-colors"
                          >
                            Configure
                          </button>
                        ) : (
                          <span className="text-[11px] font-semibold text-slate-400 px-2">Locked</span>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setHistoryModule(mod);
                            setHistoryScopeFilter("ALL");
                            setHistoryPage(1);
                          }}
                          className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-[var(--navy)] hover:bg-slate-50"
                        >
                          <History className="h-3.5 w-3.5" /> History ({mod.history.length})
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Configure Rate Drawer (2-Step Review -> Confirm Workflow) */}
      <AdminDetailDrawer
        open={Boolean(editingModule)}
        onClose={() => {
          if (!saving) setEditingModule(null);
        }}
        title={
          editingModule
            ? editStep === "CONFIRM"
              ? `Confirm Commission Update — ${editingModule.label}`
              : `Configure Commission — ${editingModule.label}`
            : "Configure Commission"
        }
        subtitle="Creates a new versioned CommissionRule and logs an immutable audit event."
      >
        {editingModule ? (
          <form onSubmit={handleFormSubmit} className="space-y-4">
            {editStep === "EDIT" ? (
              <>
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs text-slate-600">
                  <p className="font-bold text-[var(--navy)]">Prospective Effect Only</p>
                  <p className="mt-0.5">
                    Orders already created at the prior rate retain their saved commission snapshot forever. Only orders created after the effective timestamp will apply this new rate.
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-bold text-[var(--navy)]">Rule Scope (Service Type)</label>
                  <select
                    aria-label="Rule Scope"
                    value={editServiceType}
                    onChange={(e) => handleSelectServiceInEditor(e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-[var(--navy)]"
                  >
                    {editingModule.allowedServiceTypes.map((st) => (
                      <option key={st} value={st}>
                        {SERVICE_TYPE_LABELS[st] || st}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <div className="flex items-center justify-between">
                    <label className="block text-xs font-bold text-[var(--navy)]">Commission Percentage (%)</label>
                    <span className="font-mono text-xs font-semibold text-slate-500">{editorParsedBps} bps</span>
                  </div>
                  <input
                    type="number"
                    aria-label="Commission Percentage"
                    min="0"
                    max="100"
                    step="0.05"
                    required
                    value={editPercentStr}
                    onChange={(e) => setEditPercentStr(e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-bold text-[var(--navy)] tabular-nums"
                  />
                  {editorParsedBps > 3000 ? (
                    <p className="mt-1.5 flex items-center gap-1.5 text-xs font-semibold text-amber-700">
                      <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                      Rate exceeds 30%. Verify commercial policy compliance before publishing.
                    </p>
                  ) : null}
                </div>

                <div className="rounded-xl border border-slate-200 bg-white p-3.5">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    Sample Calculation on ₹1,000 Booking
                  </p>
                  <div className="mt-2 grid grid-cols-2 gap-3 text-xs">
                    <div className="rounded-lg bg-[var(--rose-soft)] p-2.5">
                      <span className="text-slate-600">Platform Commission</span>
                      <p className="mt-0.5 text-base font-black text-[var(--primary-button)] tabular-nums">
                        {formatPaise(editorSampleBreakdown.commissionMinor)}
                      </p>
                    </div>
                    <div className="rounded-lg bg-emerald-50 p-2.5">
                      <span className="text-slate-600">Provider Payout Share</span>
                      <p className="mt-0.5 text-base font-black text-emerald-700 tabular-nums">
                        {formatPaise(editorSampleBreakdown.providerShareMinor)}
                      </p>
                    </div>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-[var(--navy)]">Effective Timing</label>
                  <div className="mt-1.5 grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => setEditTiming("IMMEDIATE")}
                      className={`rounded-xl border px-3 py-2 text-xs font-semibold transition-colors ${
                        editTiming === "IMMEDIATE"
                          ? "border-[var(--primary-button)] bg-[var(--rose-soft)] text-[var(--primary-button)]"
                          : "border-slate-200 bg-white text-slate-600"
                      }`}
                    >
                      Effective Immediately
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditTiming("SCHEDULED")}
                      className={`rounded-xl border px-3 py-2 text-xs font-semibold transition-colors ${
                        editTiming === "SCHEDULED"
                          ? "border-[var(--primary-button)] bg-[var(--rose-soft)] text-[var(--primary-button)]"
                          : "border-slate-200 bg-white text-slate-600"
                      }`}
                    >
                      Schedule Future Date
                    </button>
                  </div>
                  {editTiming === "SCHEDULED" ? (
                    <input
                      type="datetime-local"
                      aria-label="Scheduled Effective Date"
                      value={editEffectiveAt}
                      onChange={(e) => setEditEffectiveAt(e.target.value)}
                      required
                      className="mt-2.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-[var(--navy)]"
                    />
                  ) : null}
                </div>

                <div>
                  <label className="block text-xs font-bold text-[var(--navy)]">Audit Reason (Required)</label>
                  <input
                    type="text"
                    aria-label="Audit Reason"
                    required
                    minLength={3}
                    maxLength={300}
                    placeholder="e.g., Q4 partner fee adjustment approved by Finance Lead"
                    value={editReason}
                    onChange={(e) => setEditReason(e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-[var(--navy)]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[var(--navy)]">Internal Notes (Optional)</label>
                  <textarea
                    rows={2}
                    maxLength={400}
                    placeholder="Optional internal reference or memo..."
                    value={editNotes}
                    onChange={(e) => setEditNotes(e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-[var(--navy)]"
                  />
                </div>
              </>
            ) : (
              <div className="space-y-4 text-xs">
                <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-amber-950 space-y-1">
                  <p className="font-bold">Confirm Versioned Commission Update</p>
                  <p>
                    Publishing creates an immutable new version and logs an administrative audit event. Historical orders and refunds remain untouched.
                  </p>
                </div>

                <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-2.5">
                  <div className="flex justify-between">
                    <span className="text-slate-500">Module / Scope</span>
                    <span className="font-bold text-[var(--navy)]">
                      {editingModule.label} · {SERVICE_TYPE_LABELS[editServiceType] || editServiceType}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Previous Rate</span>
                    <span className="font-mono font-bold text-slate-600">
                      {bpsToPercentLabel(editorPreviousBps)} ({editorPreviousBps} bps)
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Proposed Rate</span>
                    <span className="font-mono font-black text-[var(--primary-button)]">
                      {bpsToPercentLabel(editorParsedBps)} ({editorParsedBps} bps)
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Effective Timing</span>
                    <span className="font-bold text-[var(--navy)]">
                      {editTiming === "IMMEDIATE" ? "Effective Immediately" : formatWhen(editEffectiveAt)}
                    </span>
                  </div>
                  <div className="pt-2 border-t border-slate-100">
                    <span className="text-slate-500 block">Audit Reason</span>
                    <p className="mt-0.5 font-semibold text-[var(--navy)]">{editReason.trim()}</p>
                  </div>
                </div>
              </div>
            )}

            {saveError ? (
              <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-700">
                {saveError}
              </div>
            ) : null}

            <div className="flex items-center justify-between gap-2.5 pt-2 border-t border-slate-100">
              {editStep === "CONFIRM" ? (
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => {
                    setEditStep("EDIT");
                    setSaveError(null);
                  }}
                  className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-[var(--navy)] hover:bg-slate-50 disabled:opacity-60"
                >
                  <ArrowLeft className="h-3.5 w-3.5" /> Back to Edit
                </button>
              ) : (
                <span />
              )}

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => setEditingModule(null)}
                  className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-60"
                >
                  Cancel
                </button>
                {editStep === "EDIT" ? (
                  <button
                    key="commission-review-btn"
                    type="button"
                    onClick={handleReviewChanges}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--navy)] px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
                  >
                    Review Changes
                  </button>
                ) : (
                  <button
                    key="commission-confirm-btn"
                    type="button"
                    disabled={saving}
                    onClick={() => void executeSaveRule()}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--primary-button)] px-4 py-2 text-xs font-semibold text-white hover:bg-[var(--primary-button-hover)] disabled:opacity-60"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    {saving ? "Publishing..." : "Confirm & Save Rule"}
                  </button>
                )}
              </div>
            </div>
          </form>
        ) : null}
      </AdminDetailDrawer>

      {/* Version History Drawer with Filter & Pagination */}
      <AdminDetailDrawer
        open={Boolean(historyModule)}
        onClose={() => setHistoryModule(null)}
        title={historyModule ? `Rule History — ${historyModule.label}` : "Commission Rule History"}
        subtitle="Chronological log of all versioned commission rules for this module."
      >
        {historyModule ? (
          <div className="space-y-4 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3">
              <label className="inline-flex items-center gap-2 font-semibold text-[var(--navy)]">
                <span>Filter Scope:</span>
                <select
                  aria-label="Filter History Scope"
                  value={historyScopeFilter}
                  onChange={(e) => {
                    setHistoryScopeFilter(e.target.value);
                    setHistoryPage(1);
                  }}
                  className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-[var(--navy)]"
                >
                  <option value="ALL">All Scopes ({historyModule.history.length})</option>
                  {historyModule.allowedServiceTypes.map((st) => (
                    <option key={st} value={st}>
                      {SERVICE_TYPE_LABELS[st] || st}
                    </option>
                  ))}
                </select>
              </label>
              <span className="text-[11px] text-slate-500">
                {filteredHistory.length} version(s)
              </span>
            </div>

            {pagedHistory.length === 0 ? (
              <p className="py-6 text-center text-sm text-slate-500">
                No historical rules recorded for this filter scope.
              </p>
            ) : (
              <div className="space-y-3">
                {pagedHistory.map((rule) => (
                  <div key={rule.id} className="rounded-xl border border-slate-200 bg-white p-4 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="rounded-lg bg-[var(--navy)] px-2 py-0.5 font-mono text-[11px] font-bold text-white">
                          v{rule.version}
                        </span>
                        <span className="font-bold text-[var(--navy)]">
                          {SERVICE_TYPE_LABELS[rule.serviceType] || rule.serviceType}
                        </span>
                        <span className="font-black text-[var(--primary-button)] tabular-nums">
                          {rule.ratePercentLabel} ({rule.commissionRateBps} bps)
                        </span>
                      </div>
                      <TonePill
                        label={rule.status}
                        tone={rule.status === "ACTIVE" ? "success" : rule.status === "INACTIVE" ? "neutral" : "warning"}
                      />
                    </div>
                    <div className="grid gap-1 text-slate-600">
                      <div>
                        <strong>Effective Window:</strong> {formatWhen(rule.effectiveFrom)}
                        {rule.effectiveTo ? ` → ${formatWhen(rule.effectiveTo)}` : " → Ongoing"}
                      </div>
                      <div>
                        <strong>Configured By:</strong>{" "}
                        {rule.createdBy ? `${rule.createdBy.name} (${rule.createdBy.email})` : "Platform Baseline Seed"}
                      </div>
                      {rule.notes ? (
                        <div>
                          <strong>Notes / Reason:</strong> {rule.notes}
                        </div>
                      ) : null}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {filteredHistory.length > historyPageSize ? (
              <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                <button
                  type="button"
                  disabled={historyPage <= 1}
                  onClick={() => setHistoryPage((p) => Math.max(1, p - 1))}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 font-semibold text-[var(--navy)] disabled:opacity-50"
                >
                  <ChevronLeft className="h-3.5 w-3.5" /> Prev
                </button>
                <span className="font-semibold text-[var(--navy)]">
                  Page {historyPage} of {historyPageCount}
                </span>
                <button
                  type="button"
                  disabled={historyPage >= historyPageCount}
                  onClick={() => setHistoryPage((p) => Math.min(historyPageCount, p + 1))}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 font-semibold text-[var(--navy)] disabled:opacity-50"
                >
                  Next <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
            ) : null}
          </div>
        ) : null}
      </AdminDetailDrawer>
    </div>
  );
}

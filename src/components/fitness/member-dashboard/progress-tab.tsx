"use client";

import { useMemo, useState } from "react";
import {
  Activity,
  Award,
  Calendar,
  Flame,
  Info,
  MessageSquareQuote,
  Ruler,
  Scale,
  TrendingUp,
  UserCheck,
  type LucideIcon,
} from "lucide-react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  computeMetricSummaries,
  type MemberFitnessDashboardPayload,
  type MetricFieldKey,
} from "@/lib/fitness-member-dashboard";
import { formatWhen } from "@/lib/time";

const METRIC_ICONS: Record<MetricFieldKey, LucideIcon> = {
  weightKg: Scale,
  bodyFatPercent: Flame,
  muscleMassKg: Activity,
  chestCm: Ruler,
  waistCm: Ruler,
  hipCm: Ruler,
};

type ChartViewKey = "weight" | "bodyFat" | "muscle" | "circumference";
type RangeWindowKey = "ALL" | "30D" | "90D" | "180D";

export function ProgressTab({ data }: { data: MemberFitnessDashboardPayload }) {
  const [chartView, setChartView] = useState<ChartViewKey>("weight");
  const [rangeWindow, setRangeWindow] = useState<RangeWindowKey>("ALL");

  const summaryCards = useMemo(() => computeMetricSummaries(data.metrics), [data.metrics]);

  const filteredMetrics = useMemo(() => {
    if (rangeWindow === "ALL") return data.metrics;
    const days = rangeWindow === "30D" ? 30 : rangeWindow === "90D" ? 90 : 180;
    const cutoff = Date.now() - days * 86400000;
    return data.metrics.filter((m) => new Date(m.assessedAt).getTime() >= cutoff);
  }, [data.metrics, rangeWindow]);

  const chartData = useMemo(
    () =>
      filteredMetrics.map((m) => ({
        dateLabel: new Date(m.assessedAt).toLocaleDateString("en-IN", { day: "numeric", month: "short" }),
        fullDate: formatWhen(m.assessedAt),
        weightKg: m.weightKg,
        bodyFatPercent: m.bodyFatPercent,
        muscleMassKg: m.muscleMassKg,
        chestCm: m.chestCm,
        waistCm: m.waistCm,
        hipCm: m.hipCm,
      })),
    [filteredMetrics],
  );

  const activeSeriesCount = useMemo(() => {
    if (chartView === "weight") return chartData.filter((d) => d.weightKg !== null).length;
    if (chartView === "bodyFat") return chartData.filter((d) => d.bodyFatPercent !== null).length;
    if (chartView === "muscle") return chartData.filter((d) => d.muscleMassKg !== null).length;
    return chartData.filter((d) => d.chestCm !== null || d.waistCm !== null || d.hipCm !== null).length;
  }, [chartData, chartView]);

  const assessmentsNewestFirst = useMemo(() => [...data.metrics].reverse(), [data.metrics]);

  return (
    <div id="my-progress" className="space-y-6 scroll-mt-24">
      {/* Scope & Privacy Notice */}
      <div className="rounded-2xl border border-slate-200 bg-slate-50/80 px-4 py-3 flex items-start gap-3 text-xs text-slate-600">
        <Info className="h-4 w-4 text-[var(--primary-button)] shrink-0 mt-0.5" />
        <div>
          <strong className="text-[var(--navy)]">Personal Fitness Tracking Workspace</strong> — Only you and your enrolled Fight D Fear coach can view these assessments. Recorded figures reflect coach-entered fitness tracking logs rather than medical diagnoses.
        </div>
      </div>

      {/* 6 Metric Cards Grid */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {summaryCards.map((card) => {
          const Icon = METRIC_ICONS[card.key];
          return (
            <div
              key={card.key}
              className="rounded-2xl border border-slate-200/80 bg-white p-4 sm:p-5 shadow-xs flex flex-col justify-between"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">{card.label}</p>
                  <p className="mt-1.5 text-2xl font-black text-[var(--navy)] tabular-nums">
                    {card.latestValue !== null ? (
                      <>
                        {card.latestValue} <span className="text-sm font-bold text-slate-500">{card.unit}</span>
                      </>
                    ) : (
                      <span className="text-base font-semibold text-slate-400">Not recorded</span>
                    )}
                  </p>
                </div>
                <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--rose-soft)] border border-[var(--rose-border)] text-[var(--primary-button)]">
                  <Icon className="h-4 w-4" />
                </span>
              </div>

              <div className="mt-3 pt-2.5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
                <span>
                  {card.latestDate ? `Assessed ${new Date(card.latestDate).toLocaleDateString("en-IN")}` : "Awaiting first log"}
                </span>
                {card.delta !== null && card.previousValue !== null ? (
                  <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono font-bold text-slate-700 tabular-nums">
                    Δ {card.delta > 0 ? `+${card.delta}` : card.delta} {card.unit} (prev {card.previousValue})
                  </span>
                ) : card.latestValue !== null ? (
                  <span className="text-[10px] font-semibold text-slate-400">Baseline entry</span>
                ) : null}
              </div>
            </div>
          );
        })}
      </div>

      {/* Historical Progress Charts */}
      <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs space-y-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between border-b border-slate-100 pb-4">
          <div>
            <div className="flex items-center gap-2">
              <TrendingUp className="h-4 w-4 text-[var(--primary-button)]" />
              <h2 className="text-base font-black text-[var(--navy)]">Historical Measurement Trends</h2>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Authentic chronological series plotted strictly from recorded assessments.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Metric Toggle */}
            <div className="inline-flex flex-wrap rounded-xl border border-slate-200 bg-slate-50 p-1 text-xs font-bold">
              {(
                [
                  { key: "weight", label: "Weight" },
                  { key: "bodyFat", label: "Body Fat %" },
                  { key: "muscle", label: "Muscle Mass" },
                  { key: "circumference", label: "Measurements" },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setChartView(tab.key)}
                  className={`rounded-lg px-2.5 py-1 transition-colors ${
                    chartView === tab.key
                      ? "bg-white text-[var(--navy)] shadow-2xs"
                      : "text-slate-600 hover:text-[var(--navy)]"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {/* Range Toggle */}
            <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-1 text-xs font-bold">
              {(["ALL", "30D", "90D", "180D"] as const).map((win) => (
                <button
                  key={win}
                  type="button"
                  onClick={() => setRangeWindow(win)}
                  className={`rounded-lg px-2 py-1 transition-colors ${
                    rangeWindow === win
                      ? "bg-[var(--navy)] text-white"
                      : "text-slate-600 hover:text-[var(--navy)]"
                  }`}
                >
                  {win === "ALL" ? "All" : win}
                </button>
              ))}
            </div>
          </div>
        </div>

        {activeSeriesCount < 2 ? (
          <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50/70 py-10 px-5 text-center">
            <Calendar className="mx-auto h-7 w-7 text-[var(--primary-button)] mb-2" />
            <h3 className="text-sm font-bold text-[var(--navy)]">
              {activeSeriesCount === 1 ? "Single Assessment Recorded" : "No Multi-Point Series Yet"}
            </h3>
            <p className="mt-1 text-xs text-slate-500 max-w-md mx-auto">
              {activeSeriesCount === 1
                ? "You have 1 recorded assessment for this metric in the selected timeframe. Trend curves automatically appear once at least 2 comparable assessments exist — no simulated data points are generated."
                : "No comparable assessments exist in the selected timeframe yet."}
            </p>
          </div>
        ) : (
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              {chartView === "circumference" ? (
                <LineChart data={chartData} margin={{ top: 10, right: 16, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="dateLabel" tick={{ fontSize: 11, fill: "#64748B" }} />
                  <YAxis tick={{ fontSize: 11, fill: "#64748B" }} unit=" cm" />
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: "12px" }} />
                  <Line type="monotone" dataKey="chestCm" name="Chest (cm)" stroke="#0F172A" strokeWidth={2.2} connectNulls dot={{ r: 4 }} />
                  <Line type="monotone" dataKey="waistCm" name="Waist (cm)" stroke="#E11D48" strokeWidth={2.2} connectNulls dot={{ r: 4 }} />
                  <Line type="monotone" dataKey="hipCm" name="Hip (cm)" stroke="#059669" strokeWidth={2.2} connectNulls dot={{ r: 4 }} />
                </LineChart>
              ) : (
                <AreaChart data={chartData} margin={{ top: 10, right: 16, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="fdfRoseMetricGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#F43F5E" stopOpacity={0.28} />
                      <stop offset="95%" stopColor="#F43F5E" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="dateLabel" tick={{ fontSize: 11, fill: "#64748B" }} />
                  <YAxis
                    tick={{ fontSize: 11, fill: "#64748B" }}
                    unit={chartView === "bodyFat" ? "%" : " kg"}
                    domain={["auto", "auto"]}
                  />
                  <Tooltip />
                  <Area
                    type="monotone"
                    dataKey={
                      chartView === "weight"
                        ? "weightKg"
                        : chartView === "bodyFat"
                          ? "bodyFatPercent"
                          : "muscleMassKg"
                    }
                    name={
                      chartView === "weight"
                        ? "Weight (kg)"
                        : chartView === "bodyFat"
                          ? "Body Fat (%)"
                          : "Muscle Mass (kg)"
                    }
                    stroke="#E11D48"
                    strokeWidth={2.5}
                    fill="url(#fdfRoseMetricGrad)"
                    connectNulls
                    dot={{ r: 4, fill: "#E11D48" }}
                  />
                </AreaChart>
              )}
            </ResponsiveContainer>
          </div>
        )}
      </div>

      {/* Dedicated Coach Feedback & Assessment Timeline */}
      <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs space-y-4">
        <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2">
            <MessageSquareQuote className="h-4 w-4 text-[var(--primary-button)]" />
            <div>
              <h2 className="text-base font-black text-[var(--navy)]">Coach Feedback & Assessment Timeline</h2>
              <p className="text-xs text-slate-500">
                Member-visible coach commentary, milestones, and paired measurements.
              </p>
            </div>
          </div>
          <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-bold text-slate-700">
            {assessmentsNewestFirst.length + data.legacyProgress.length} entries
          </span>
        </div>

        {assessmentsNewestFirst.length === 0 && data.legacyProgress.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/50 py-10 text-center text-xs text-slate-500">
            No coach feedback or fitness assessments have been logged yet.
          </div>
        ) : (
          <div className="space-y-3">
            {assessmentsNewestFirst.map((entry) => (
              <article key={entry.id} className="rounded-2xl border border-slate-200/80 bg-slate-50/70 p-4 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="inline-flex items-center gap-1.5 font-bold text-[var(--navy)]">
                    <UserCheck className="h-3.5 w-3.5 text-[var(--primary-button)]" />
                    Coach {entry.trainerName}
                  </span>
                  <span className="text-[11px] text-slate-500">
                    Assessed {new Date(entry.assessedAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}
                  </span>
                </div>

                <div className="flex flex-wrap gap-1.5 text-[11px]">
                  {entry.weightKg !== null ? (
                    <span className="rounded-lg bg-white border border-slate-200 px-2 py-0.5 font-semibold text-[var(--navy)] tabular-nums">
                      Weight: {entry.weightKg} kg
                    </span>
                  ) : null}
                  {entry.bodyFatPercent !== null ? (
                    <span className="rounded-lg bg-white border border-slate-200 px-2 py-0.5 font-semibold text-[var(--navy)] tabular-nums">
                      Body Fat: {entry.bodyFatPercent}%
                    </span>
                  ) : null}
                  {entry.muscleMassKg !== null ? (
                    <span className="rounded-lg bg-white border border-slate-200 px-2 py-0.5 font-semibold text-[var(--navy)] tabular-nums">
                      Muscle: {entry.muscleMassKg} kg
                    </span>
                  ) : null}
                  {entry.chestCm !== null ? (
                    <span className="rounded-lg bg-white border border-slate-200 px-2 py-0.5 font-semibold text-[var(--navy)] tabular-nums">
                      Chest: {entry.chestCm} cm
                    </span>
                  ) : null}
                  {entry.waistCm !== null ? (
                    <span className="rounded-lg bg-white border border-slate-200 px-2 py-0.5 font-semibold text-[var(--navy)] tabular-nums">
                      Waist: {entry.waistCm} cm
                    </span>
                  ) : null}
                  {entry.hipCm !== null ? (
                    <span className="rounded-lg bg-white border border-slate-200 px-2 py-0.5 font-semibold text-[var(--navy)] tabular-nums">
                      Hip: {entry.hipCm} cm
                    </span>
                  ) : null}
                </div>

                {entry.notes ? (
                  <blockquote className="rounded-xl border border-rose-200/70 bg-[var(--rose-soft)] p-3 text-xs text-slate-800">
                    &ldquo;{entry.notes}&rdquo;
                  </blockquote>
                ) : (
                  <p className="text-[11px] text-slate-400 italic">No written coach note added on this assessment.</p>
                )}
              </article>
            ))}

            {data.legacyProgress.map((lp) => (
              <article key={lp.id} className="rounded-2xl border border-slate-200/80 bg-white p-4 space-y-1.5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 font-bold text-[var(--navy)]">
                    <Award className="h-3.5 w-3.5 text-amber-600" />
                    Milestone · {lp.metric}: {lp.value}
                  </span>
                  <span className="text-[11px] text-slate-500">{formatWhen(lp.recordedAt)}</span>
                </div>
                <p className="text-slate-600">
                  <strong>Coach {lp.trainerName}:</strong> {lp.note}
                </p>
              </article>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

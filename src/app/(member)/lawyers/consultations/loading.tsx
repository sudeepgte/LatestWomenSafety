export default function LegalConsultationsLoading() {
  return (
    <div className="w-full min-w-0 space-y-6 animate-pulse">
      {/* Compact Hero Header Skeleton */}
      <div className="rounded-3xl border border-[#FECDD3] bg-white p-5 sm:p-7">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-3">
            <div className="h-6 w-56 rounded-full bg-rose-100" />
            <div className="h-8 w-64 rounded-xl bg-slate-200" />
            <div className="h-4 w-96 max-w-full rounded-lg bg-slate-100" />
          </div>
          <div className="flex gap-2.5">
            <div className="h-11 w-40 rounded-xl bg-rose-200" />
            <div className="h-11 w-36 rounded-xl bg-slate-100" />
          </div>
        </div>
      </div>

      {/* 5 Stat Cards Skeleton */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">
        {[0, 1, 2, 3, 4].map((idx) => (
          <div key={idx} className="rounded-2xl border border-t-4 border-[#E2E8F0] bg-white p-4">
            <div className="flex items-center justify-between">
              <div className="h-9 w-9 rounded-xl bg-slate-100" />
              <div className="h-7 w-10 rounded-lg bg-slate-200" />
            </div>
            <div className="mt-3 h-4 w-28 rounded bg-slate-100" />
            <div className="mt-1.5 h-3 w-36 rounded bg-slate-50" />
          </div>
        ))}
      </div>

      {/* Filter Toolbar Skeleton */}
      <div className="rounded-2xl border border-[#E2E8F0] bg-white p-4 space-y-3.5">
        <div className="flex flex-wrap justify-between gap-2">
          <div className="flex flex-wrap gap-1.5">
            {[0, 1, 2, 3, 4].map((idx) => (
              <div key={idx} className="h-9 w-28 rounded-xl bg-slate-100" />
            ))}
          </div>
          <div className="h-9 w-24 rounded-xl bg-slate-100" />
        </div>
        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-[1.5fr_1fr_1fr_1fr_1fr]">
          {[0, 1, 2, 3, 4].map((idx) => (
            <div key={idx} className="h-10 rounded-xl bg-slate-100" />
          ))}
        </div>
      </div>

      {/* Compact 3-Column Appointment Cards Skeleton */}
      {[0, 1].map((idx) => (
        <div key={idx} className="rounded-2xl border border-[#E2E8F0] bg-white p-4 sm:p-5">
          <div className="grid gap-4 lg:grid-cols-[1.2fr_1.1fr_0.95fr] lg:items-center">
            <div className="flex items-start gap-3.5">
              <div className="h-14 w-14 shrink-0 rounded-2xl bg-slate-200" />
              <div className="space-y-2 flex-1">
                <div className="h-5 w-44 rounded bg-slate-200" />
                <div className="h-3.5 w-32 rounded bg-rose-100" />
                <div className="h-3.5 w-40 rounded bg-slate-100" />
              </div>
            </div>
            <div className="h-24 rounded-2xl bg-slate-50" />
            <div className="flex flex-col items-end gap-3">
              <div className="h-6 w-24 rounded bg-slate-200" />
              <div className="flex gap-2">
                <div className="h-9 w-28 rounded-xl bg-rose-200" />
                <div className="h-9 w-24 rounded-xl bg-slate-100" />
                <div className="h-9 w-9 rounded-xl bg-slate-100" />
              </div>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

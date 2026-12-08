export default function LawyersDirectoryLoading() {
  return (
    <div className="min-h-screen bg-[#F8FAFC] animate-pulse">
      {/* Compact Hero Skeleton */}
      <div className="border-b border-[#E2E8F0] bg-white">
        <div className="mx-auto w-full lg:w-[95%] max-w-[2420px] px-4 md:px-5 lg:px-6 xl:px-8 2xl:px-11 py-7 lg:py-9">
          <div className="grid items-center gap-8 lg:grid-cols-[minmax(0,1.22fr)_minmax(0,1fr)]">
            <div className="space-y-4">
              <div className="h-6 w-48 rounded-full bg-rose-100" />
              <div className="h-10 w-3/4 rounded-xl bg-slate-200" />
              <div className="h-4 w-2/3 rounded bg-slate-100" />
            </div>
            <div className="hidden lg:block">
              <div className="h-56 rounded-2xl bg-slate-100" />
            </div>
          </div>
          <div className="mt-7 h-12 rounded-xl bg-slate-100" />
        </div>
      </div>

      {/* Horizontal Practice Area Nav Skeleton */}
      <div className="border-b border-[#E2E8F0] bg-white">
        <div className="mx-auto w-full lg:w-[95%] max-w-[2420px] px-4 md:px-5 lg:px-6 xl:px-8 2xl:px-11 pt-6 pb-3 space-y-4">
          <div className="flex items-center justify-between">
            <div className="h-7 w-64 rounded bg-slate-200" />
            <div className="h-5 w-44 rounded bg-rose-100" />
          </div>
          <div className="flex gap-8 overflow-hidden">
            {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
              <div key={i} className="flex shrink-0 flex-col items-center gap-2 py-2">
                <div className="h-6 w-6 rounded bg-slate-200" />
                <div className="h-3.5 w-24 rounded bg-slate-200" />
                <div className="h-2.5 w-14 rounded bg-slate-100" />
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Directory Listing Skeleton */}
      <div className="mx-auto w-full lg:w-[95%] max-w-[2420px] px-4 md:px-5 lg:px-6 xl:px-8 2xl:px-11 pt-8 space-y-4">
        <div className="flex items-center justify-between">
          <div className="space-y-2">
            <div className="h-7 w-52 rounded bg-slate-200" />
            <div className="h-4 w-36 rounded bg-slate-100" />
          </div>
          <div className="flex gap-2">
            <div className="h-9 w-32 rounded-lg bg-slate-100" />
            <div className="h-9 w-28 rounded-lg bg-slate-100" />
          </div>
        </div>
        <div className="divide-y divide-[#E2E8F0] border-y border-[#E2E8F0] bg-white px-4">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="flex items-center justify-between gap-4 py-5">
              <div className="flex items-center gap-4">
                <div className="h-14 w-14 rounded-xl bg-slate-200" />
                <div className="space-y-2">
                  <div className="h-4 w-44 rounded bg-slate-200" />
                  <div className="h-3 w-56 rounded bg-rose-100" />
                  <div className="h-3 w-28 rounded bg-slate-100" />
                </div>
              </div>
              <div className="flex gap-2">
                <div className="h-10 w-28 rounded-lg bg-slate-100" />
                <div className="h-10 w-36 rounded-lg bg-rose-200" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export default function Loading() {
  return (
    <div className="mx-auto grid max-w-6xl gap-4 px-4 py-10">
      <div className="h-8 w-48 animate-pulse rounded bg-line" />
      <div className="grid gap-4 md:grid-cols-3">
        {Array.from({ length: 6 }).map((_, index) => (
          <div key={index} className="h-40 animate-pulse rounded-2xl bg-white" />
        ))}
      </div>
    </div>
  );
}

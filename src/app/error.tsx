"use client";


export default function Error({ error, reset }: { error: Error; reset: () => void }) {
  return (
    <main className="mx-auto max-w-lg px-4 py-20 text-center">
      <h1 className="text-2xl font-semibold">Something went wrong</h1>
      <p className="mt-3 text-muted">{error.message || "The page could not be loaded."}</p>
      <button className="mt-6 rounded-full bg-brand px-5 py-2 text-white" onClick={reset} type="button">
        Try again
      </button>
    </main>
  );
}

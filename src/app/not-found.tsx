import Link from "next/link";

export default function NotFound() {
  return (
    <main className="mx-auto max-w-lg px-4 py-20 text-center">
      <h1 className="text-2xl font-semibold">Page not found</h1>
      <p className="mt-3 text-muted">That address is not part of Fight D Fear.</p>
      <Link className="mt-6 inline-block rounded-full bg-brand px-5 py-2 text-white" href="/">
        Back home
      </Link>
    </main>
  );
}

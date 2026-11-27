import Link from "next/link";

export const metadata = { title: "Women Investors" };

export default function InvestorInfoPage() {
  return (
    <article className="mx-auto max-w-3xl px-4 py-12">
      <h1 className="text-3xl font-semibold">Women Investors</h1>
      <p className="mt-4 text-muted">Verified investors can browse published proposals, save them, ask questions, request meetings, and record a non-binding sandbox pledge. Expressing interest is not an investment. This release does not move investment funds.</p>
      <div className="mt-6 flex gap-3">
        <Link className="rounded-full bg-brand px-5 py-2 text-white" href="/investor/register">Register</Link>
        <Link className="rounded-full border border-line px-5 py-2" href="/investor/login">Login</Link>
      </div>
    </article>
  );
}

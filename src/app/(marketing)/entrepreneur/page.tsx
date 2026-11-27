import Link from "next/link";

export const metadata = { title: "Women Entrepreneurs" };

export default function EntrepreneurInfoPage() {
  return (
    <article className="mx-auto max-w-3xl px-4 py-12">
      <h1 className="text-3xl font-semibold">Women Entrepreneurs</h1>
      <p className="mt-4 text-muted">Create a founder profile, submit it for verification, then write a proposal. Admin approval of your profile and of each proposal are separate. Approved proposals can be discovered by verified investors.</p>
      <div className="mt-6 flex gap-3">
        <Link className="rounded-full bg-brand px-5 py-2 text-white" href="/entrepreneur/register">Register</Link>
        <Link className="rounded-full border border-line px-5 py-2" href="/entrepreneur/login">Login</Link>
      </div>
    </article>
  );
}

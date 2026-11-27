import Link from "next/link";

export function PartnerFrame({ title, links = [], children }: { title: string; links?: [string, string][]; children: React.ReactNode }) {
  return (
    <section className="mx-auto w-full max-w-5xl px-4 py-8">
      <p className="text-sm"><Link className="text-brand" href="/partner">Partner home</Link></p>
      <h1 className="mt-2 text-2xl font-semibold">{title}</h1>
      {links.length > 0 ? (
        <nav className="mt-3 flex flex-wrap gap-3 text-sm" aria-label="Partner tools">
          {links.map(([href, label]) => <Link key={href} className="rounded-full border border-line px-3 py-1" href={href}>{label}</Link>)}
        </nav>
      ) : null}
      <div className="mt-4 grid gap-4">{children}</div>
    </section>
  );
}

import Link from "next/link";
import { PartnerFrame } from "@/components/layout/partner-frame";
import { AppError } from "@/lib/errors";
import { formatPaise } from "@/lib/money";
import { requirePageUser } from "@/server/auth/page-guard";
import { marketplace } from "@/server/services/venture-service";

export const dynamic = "force-dynamic";

export default async function Page({ searchParams }: { searchParams: Promise<{ q?: string; stage?: string }> }) {
  const user = await requirePageUser(["INVESTOR"]);
  const query = await searchParams;
  const params = new URLSearchParams();
  if (query.q) params.set("q", query.q);
  if (query.stage) params.set("stage", query.stage);
  try {
    const result = await marketplace(user.id, params);
    return (
      <PartnerFrame title="Proposal marketplace" links={[["/investor/dashboard", "Dashboard"]]}>
        <form className="flex flex-wrap gap-2" method="get">
          <input name="q" defaultValue={query.q} placeholder="Business or title" className="rounded-xl border border-line px-3 py-2 text-sm" />
          <select name="stage" defaultValue={query.stage || ""} className="rounded-xl border border-line px-3 py-2 text-sm">
            <option value="">Any stage</option>
            <option>IDEA</option><option>EARLY</option><option>GROWTH</option><option>ESTABLISHED</option>
          </select>
          <button className="rounded-full bg-brand px-4 py-2 text-sm text-white" type="submit">Filter</button>
        </form>
        {result.items.length === 0 ? <p className="text-sm text-muted">No published proposals match.</p> : result.items.map((item) => (
          <article key={item.id} className="rounded-xl bg-white p-3 text-sm">
            <p>{item.title} · {item.stage} · {formatPaise(item.fundingMinor)}</p>
            <Link className="text-brand" href={`/investor/proposal/${item.id}`}>View</Link>
          </article>
        ))}
      </PartnerFrame>
    );
  } catch (error) {
    if (!(error instanceof AppError)) throw error;
    return <PartnerFrame title="Proposal marketplace"><p className="text-sm text-muted">{error.message}</p></PartnerFrame>;
  }
}

import { PartnerFrame } from "@/components/layout/partner-frame";
import { formatPaise } from "@/lib/money";
import { requirePageUser } from "@/server/auth/page-guard";
import { listInvestorsForFounder } from "@/server/services/venture-service";

export const dynamic = "force-dynamic";

export default async function Page() {
  await requirePageUser(["ENTREPRENEUR"]);
  const result = await listInvestorsForFounder(new URLSearchParams());
  return (
    <PartnerFrame title="Verified investors" links={[["/entrepreneur/dashboard", "Dashboard"]]}>
      {result.items.length === 0 ? <p className="text-sm text-muted">No approved investors are listed yet.</p> : result.items.map((investor) => (
        <article key={investor.id} className="rounded-xl bg-white p-3 text-sm">
          <p>{investor.user.name}{investor.user.isDemo ? " · Demo" : ""}</p>
          <p>{investor.industries}</p>
          <p>{formatPaise(investor.minMinor)} – {formatPaise(investor.maxMinor)}</p>
        </article>
      ))}
    </PartnerFrame>
  );
}

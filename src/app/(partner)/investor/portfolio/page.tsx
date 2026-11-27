import { PartnerFrame } from "@/components/layout/partner-frame";
import { formatPaise } from "@/lib/money";
import { requirePageUser } from "@/server/auth/page-guard";
import { portfolio } from "@/server/services/venture-service";

export const dynamic = "force-dynamic";

export default async function Page() {
  const user = await requirePageUser(["INVESTOR"]);
  const data = await portfolio(user.id);
  return (
    <PartnerFrame title="Portfolio" links={[["/investor/dashboard", "Dashboard"]]}>
      <p className="text-sm text-muted">Sandbox pledge total {formatPaise(data.sandboxTotal)}. These records do not move money.</p>
      {data.investments.map((item) => <p key={item.id} className="text-sm">{item.proposal.title} · {formatPaise(item.amountMinor)} · {item.status}</p>)}
      {data.interests.map((item) => <p key={item.id} className="text-sm">Interest · {item.proposal.title} · {item.status}</p>)}
      <p className="text-sm">Saved proposals: {data.saved.length}</p>
    </PartnerFrame>
  );
}

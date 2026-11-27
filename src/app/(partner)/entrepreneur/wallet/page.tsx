import { PartnerFrame } from "@/components/layout/partner-frame";
import { formatPaise } from "@/lib/money";
import { requirePageUser } from "@/server/auth/page-guard";
import { founderWallet } from "@/server/services/venture-service";

export const dynamic = "force-dynamic";

export default async function Page() {
  const user = await requirePageUser(["ENTREPRENEUR"]);
  const wallet = await founderWallet(user.id);
  return (
    <PartnerFrame title="Funding activity" links={[["/entrepreneur/dashboard", "Dashboard"]]}>
      <p className="text-sm text-muted">{wallet.notice}</p>
      {wallet.pledges.map((pledge) => <p key={pledge.id} className="text-sm">{pledge.proposal.title} · {formatPaise(pledge.amountMinor)} · {pledge.status}</p>)}
      {wallet.pledges.length === 0 ? <p className="text-sm text-muted">No sandbox pledges yet.</p> : null}
    </PartnerFrame>
  );
}

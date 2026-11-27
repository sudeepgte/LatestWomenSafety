import Link from "next/link";
import { PartnerFrame } from "@/components/layout/partner-frame";
import { AppError } from "@/lib/errors";
import { formatPaise } from "@/lib/money";
import { requirePageUser } from "@/server/auth/page-guard";
import { marketplace, portfolio } from "@/server/services/venture-service";

export const dynamic = "force-dynamic";

export default async function Page() {
  const user = await requirePageUser(["INVESTOR"]);
  let blocked: string | null = null;
  let items: Awaited<ReturnType<typeof marketplace>>["items"] = [];
  let holdings: Awaited<ReturnType<typeof portfolio>> | null = null;
  try {
    const result = await marketplace(user.id, new URLSearchParams());
    items = result.items;
    holdings = await portfolio(user.id);
  } catch (error) {
    if (error instanceof AppError) blocked = error.message;
    else throw error;
  }
  return (
    <PartnerFrame title="Investor dashboard" links={[["/investor/complete-profile", "Profile"], ["/investor/marketplace", "Marketplace"], ["/investor/portfolio", "Portfolio"], ["/messages", "Messages"]]}>
      {blocked ? <p className="text-sm text-muted">{blocked}</p> : null}
      {holdings ? <p className="text-sm">Sandbox pledge total {formatPaise(holdings.sandboxTotal)}. Live money movement is off.</p> : null}
      {items.map((item) => (
        <article key={item.id} className="rounded-xl bg-white p-3 text-sm">
          <p>{item.title} · {item.entrepreneur.businessName} · {formatPaise(item.fundingMinor)}</p>
          <Link className="text-brand" href={`/investor/proposal/${item.id}`}>Open proposal</Link>
        </article>
      ))}
    </PartnerFrame>
  );
}

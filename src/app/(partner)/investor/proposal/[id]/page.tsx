import { InvestorActions } from "@/components/forms/investor-actions";
import { PartnerFrame } from "@/components/layout/partner-frame";
import { AppError } from "@/lib/errors";
import { formatPaise } from "@/lib/money";
import { requirePageUser } from "@/server/auth/page-guard";
import { proposalForInvestor } from "@/server/services/venture-service";

export const dynamic = "force-dynamic";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const user = await requirePageUser(["INVESTOR"]);
  const { id } = await params;
  try {
    const proposal = await proposalForInvestor(user.id, id);
    return (
      <PartnerFrame title={proposal.title} links={[["/investor/marketplace", "Marketplace"]]}>
        <p className="text-sm">{proposal.entrepreneur.businessName}{proposal.entrepreneur.user.isDemo ? " · Demo" : ""} · {formatPaise(proposal.fundingMinor)}</p>
        <p className="text-sm">{proposal.summary}</p>
        {proposal.restricted ? <p className="text-sm text-muted">Problem, projections, and use of funds stay hidden until the unlock payment is confirmed.</p> : (
          <>
            <p className="text-sm">{proposal.problem}</p>
            <p className="text-sm">{proposal.useOfFunds}</p>
            <p className="text-sm">{proposal.projections}</p>
          </>
        )}
        {proposal.questions.map((question) => <p key={question.id} className="text-sm">Q: {question.question}{question.answer ? ` · A: ${question.answer}` : ""}</p>)}
        <InvestorActions proposalId={proposal.id} restricted={proposal.restricted} />
      </PartnerFrame>
    );
  } catch (error) {
    if (!(error instanceof AppError)) throw error;
    return <PartnerFrame title="Proposal"><p className="text-sm text-muted">{error.message}</p></PartnerFrame>;
  }
}

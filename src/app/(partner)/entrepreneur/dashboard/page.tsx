import Link from "next/link";
import { AnswerForm } from "@/components/forms/answer-form";
import { MeetingResponse } from "@/components/forms/meeting-response";
import { PartnerFrame } from "@/components/layout/partner-frame";
import { formatPaise } from "@/lib/money";
import { requirePageUser } from "@/server/auth/page-guard";
import { founderWallet, myProposals } from "@/server/services/venture-service";

export const dynamic = "force-dynamic";

export default async function Page() {
  const user = await requirePageUser(["ENTREPRENEUR"]);
  const proposals = await myProposals(user.id);
  const wallet = await founderWallet(user.id);
  return (
    <PartnerFrame title="Founder dashboard" links={[["/entrepreneur/profile-completion", "Profile"], ["/entrepreneur/proposal/create", "Create proposal"], ["/entrepreneur/explore-investors", "Investors"], ["/entrepreneur/wallet", "Funding activity"], ["/messages", "Messages"]]}>
      {proposals.length === 0 ? <p className="text-sm text-muted">No proposals yet. Profile approval and proposal approval are separate.</p> : proposals.map((proposal) => (
        <article key={proposal.id} className="rounded-xl bg-white p-3 text-sm">
          <p>{proposal.title} · {proposal.status} · {formatPaise(proposal.fundingMinor)}</p>
          {proposal.reviewNote ? <p>Review note: {proposal.reviewNote}</p> : null}
          {proposal.interests.map((interest) => <p key={interest.id} className="mt-1">Interest: {interest.message}</p>)}
          {proposal.questions.map((question) => (
            <div key={question.id} className="mt-2">
              <p>Question: {question.question}</p>
              {question.answer ? <p>Answer: {question.answer}</p> : <AnswerForm questionId={question.id} />}
            </div>
          ))}
          {proposal.meetings.map((meeting) => (
            <div key={meeting.id} className="mt-2">
              <p>Meeting {meeting.status}</p>
              {meeting.status === "REQUESTED" ? <MeetingResponse meetingId={meeting.id} /> : null}
            </div>
          ))}
        </article>
      ))}
      <p className="text-sm text-muted">{wallet.notice} Interests: {wallet.interests.length}. Sandbox pledges: {wallet.pledges.length}.</p>
      <Link className="text-sm text-brand" href="/entrepreneur/proposal/create">Create a proposal</Link>
    </PartnerFrame>
  );
}

import Link from "next/link";
import { redirect } from "next/navigation";
import { requirePageUser } from "@/server/auth/page-guard";
import { prisma } from "@/server/database/prisma";
import { VerificationBanner } from "@/components/common/status-badge";

export const dynamic = "force-dynamic";
export const metadata = { title: "Trainer Verification Status | Coach Studio" };

export default async function TrainerVerificationStatusPage() {
  const user = await requirePageUser(["FITNESS_TRAINER"]);
  const verification = await prisma.verificationRequest.findUnique({
    where: { userId_module: { userId: user.id, module: "FITNESS" } },
    include: { history: { orderBy: { createdAt: "asc" } } },
  });
  if (verification?.status === "APPROVED" && user.status === "ACTIVE") redirect("/fitness/trainer/dashboard");

  return (
    <section className="space-y-5">
      <div>
        <h1 className="page-title">Verification status</h1>
        <p className="mt-1 text-sm text-muted">Coach {user.name}. Approval is manual. Uploading documents does not verify a certification by itself.</p>
      </div>
      <VerificationBanner status={verification?.status} note={verification?.reviewNote} />
      <Link href="/fitness/trainer/profile-completion" className="bg-brand inline-flex">Update profile</Link>
      <ol className="surface grid gap-2 p-4 text-sm">
        {(verification?.history || []).map((item) => (
          <li key={item.id}>{item.fromStatus} → {item.toStatus}{item.note ? ` · ${item.note}` : ""}</li>
        ))}
        {!verification?.history.length ? <li className="text-muted">No review history yet.</li> : null}
      </ol>
    </section>
  );
}

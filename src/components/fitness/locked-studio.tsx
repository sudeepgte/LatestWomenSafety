import Link from "next/link";
import { requirePageUser } from "@/server/auth/page-guard";
import { prisma } from "@/server/database/prisma";

export async function lockedStudio() {
  const user = await requirePageUser(["FITNESS_TRAINER"]);
  const verification = await prisma.verificationRequest.findUnique({
    where: { userId_module: { userId: user.id, module: "FITNESS" } },
  });
  if (verification?.status === "APPROVED" && user.status === "ACTIVE") return null;
  return (
    <section className="surface max-w-xl p-6">
      <h1 className="text-xl font-bold text-[var(--navy)]">Coach Studio is locked</h1>
      <p className="mt-2 text-sm text-muted">
        This workspace opens after an administrator approves your profile. Current status: {verification?.status || "not submitted"}.
        {verification?.reviewNote ? ` ${verification.reviewNote}` : ""}
      </p>
      <Link className="bg-brand mt-4 inline-flex" href="/fitness/trainer/profile-completion">Complete profile</Link>
    </section>
  );
}

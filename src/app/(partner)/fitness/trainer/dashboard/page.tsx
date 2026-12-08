import Link from "next/link";
import { redirect } from "next/navigation";
import { requirePageUser } from "@/server/auth/page-guard";
import { prisma } from "@/server/database/prisma";
import { getTrainerStudioDashboard } from "@/server/services/fitness-trainer-dashboard-service";
import { TrainerStudioDashboardView } from "@/components/fitness/trainer-studio-dashboard-view";
import { assessTrainerProfile, mergeTrainerProfile } from "@/lib/fitness-profile";

export const dynamic = "force-dynamic";
export const metadata = { title: "Coach Studio Dashboard | Fight D Fear" };

export default async function TrainerDashboardPage() {
  const user = await requirePageUser(["FITNESS_TRAINER"]);

  const [profile, verification] = await Promise.all([
    prisma.fitnessTrainerProfile.findUnique({ where: { userId: user.id } }),
    prisma.verificationRequest.findUnique({
      where: { userId_module: { userId: user.id, module: "FITNESS" } },
    }),
  ]);

  if (verification?.status === "CHANGES_REQUESTED") {
    redirect("/fitness/trainer/profile-completion");
  }

  if (verification?.status === "PENDING_REVIEW") {
    redirect("/fitness/trainer/verification-status");
  }

  if (
    verification?.status === "REJECTED" ||
    verification?.status === "SUSPENDED" ||
    user.status === "SUSPENDED"
  ) {
    const statusLabel = verification?.status || user.status;
    return (
      <section className="mx-auto max-w-xl px-4 py-12">
        <div className="rounded-3xl border border-[#fecdd3] bg-[#fff1f2] p-8 shadow-xs">
          <p className="text-xs font-bold tracking-[0.16em] text-[var(--primary-button)] uppercase">
            COACH STUDIO ACCESS
          </p>
          <h1 className="mt-2 text-2xl font-black text-[var(--navy)]">
            Account {statusLabel.toLowerCase().replaceAll("_", " ")}
          </h1>
          <p className="mt-2 text-sm text-[var(--text-dark)]">
            Your Fitness Trainer Studio is currently restricted ({statusLabel}).
            {verification?.reviewNote ? ` Note: ${verification.reviewNote}` : ""}
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link
              href="/fitness/trainer/verification-status"
              className="rounded-xl bg-[var(--primary-button)] px-4 py-2.5 text-xs font-bold text-white shadow-xs hover:bg-[var(--primary-button-hover)] transition"
            >
              View Verification Status
            </Link>
            <Link
              href="/support"
              className="rounded-xl border border-line bg-white px-4 py-2.5 text-xs font-bold text-[var(--navy)] hover:bg-slate-50 transition"
            >
              Contact Support
            </Link>
          </div>
        </div>
      </section>
    );
  }

  if (!verification || verification.status === "DRAFT") {
    redirect("/fitness/trainer/profile-completion");
  }

  if (!profile) {
    const correlationId = crypto.randomUUID();
    console.error(
      JSON.stringify({
        level: "error",
        correlationId,
        route: "/fitness/trainer/dashboard",
        userId: user.id,
        message: "Approved trainer is missing FitnessTrainerProfile record",
      })
    );
    return (
      <section className="mx-auto max-w-xl px-4 py-12">
        <div className="rounded-3xl border border-[#fecdd3] bg-[#fff1f2] p-8 shadow-xs">
          <p className="text-xs font-bold tracking-[0.16em] text-[var(--primary-button)] uppercase">
            COACH STUDIO
          </p>
          <h1 className="mt-2 text-2xl font-black text-[var(--navy)]">
            Trainer profile unavailable
          </h1>
          <p className="mt-2 text-sm text-[var(--text-dark)]">
            We could not load your Coach Studio profile. Please contact support with reference{" "}
            <span className="font-mono font-semibold">{correlationId}</span>.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link
              href="/support"
              className="rounded-xl bg-[var(--primary-button)] px-4 py-2.5 text-xs font-bold text-white shadow-xs hover:bg-[var(--primary-button-hover)] transition"
            >
              Contact Support
            </Link>
            <Link
              href="/"
              className="rounded-xl border border-line bg-white px-4 py-2.5 text-xs font-bold text-[var(--navy)] hover:bg-slate-50 transition"
            >
              Back to Home
            </Link>
          </div>
        </div>
      </section>
    );
  }

  const dashboardData = await getTrainerStudioDashboard(user.id);
  const merged = mergeTrainerProfile(profile?.professionalData, { name: user.name, phone: user.phone || "" });
  const assessment = assessTrainerProfile(merged);

  return <TrainerStudioDashboardView initialData={dashboardData} completionPercent={assessment.percent} />;
}

import Link from "next/link";
import { requirePageUser } from "@/server/auth/page-guard";
import { getCentreWorkspace } from "@/server/services/martial-ops-service";

export const dynamic = "force-dynamic";

export default async function Page() {
  const user = await requirePageUser(["MARTIAL_ARTS_CENTRE"]);
  const workspace = await getCentreWorkspace(user.id);
  const status = workspace.verification?.status || "DRAFT";
  return (
    <section className="mx-auto max-w-2xl rounded-3xl border border-[#e2e8f0] bg-white p-6">
      <p className="text-xs font-bold uppercase tracking-wide text-[#e11d48]">Verification</p>
      <h1 className="mt-2 text-2xl font-black text-[#0f172a]">{status.replaceAll("_", " ")}</h1>
      <p className="mt-2 text-sm text-[#334155]">Completion is {workspace.assessment.percent}%. {workspace.assessment.missing.length ? `Still needed: ${workspace.assessment.missing.join(", ")}.` : "Required sections are complete."}</p>
      {workspace.verification?.reviewNote ? <p className="mt-4 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">{workspace.verification.reviewNote}</p> : null}
      {status === "PENDING_REVIEW" ? <p className="mt-4 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">Your application is under review. Batch, attendance, and grading tools stay locked until approval.</p> : null}
      <Link href="/centres/profile-completion" className="mt-5 inline-flex rounded-xl bg-[#f43f5e] px-4 py-2 text-sm font-semibold text-white">{status === "APPROVED" ? "View profile" : "Complete profile"}</Link>
    </section>
  );
}

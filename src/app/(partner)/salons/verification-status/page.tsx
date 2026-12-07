import Link from "next/link";
import { AlertTriangle, ArrowRight, CheckCircle2, Clock, FileCheck2, ShieldAlert, ShieldCheck, Sparkles } from "lucide-react";
import { requirePageUser } from "@/server/auth/page-guard";
import { prisma } from "@/server/database/prisma";
import { assessGlowProfile, mergeGlowProfile } from "@/lib/glow-profile";
import { GlowPageHeader, GlowStatusPill } from "@/components/glow/glow-ui";

export const dynamic = "force-dynamic";

export default async function Page() {
  const user = await requirePageUser(["SALON_OWNER"]);
  const [verification, salon] = await Promise.all([
    prisma.verificationRequest.findUnique({
      where: { userId_module: { userId: user.id, module: "GLOW_SPACE" } },
      include: {
        history: { orderBy: { createdAt: "desc" }, take: 8 },
        documents: { select: { id: true, kind: true } },
      },
    }),
    prisma.salon.findUnique({ where: { ownerId: user.id } }),
  ]);

  const status = verification?.status || "DRAFT";
  const profile = mergeGlowProfile(salon?.profileData, { name: user.name, phone: user.phone || "" });
  const assessment = assessGlowProfile(profile);
  const docCount = verification?.documents.length || 0;

  const steps = [
    { label: "Account Created", done: true },
    { label: "Profile Completed", done: assessment.readyToSubmit },
    { label: "Documents Uploaded", done: docCount > 0 },
    { label: "Submitted for Review", done: status === "PENDING_REVIEW" || status === "APPROVED" },
    { label: "Studio Verified", done: status === "APPROVED" },
  ];

  return (
    <div className="space-y-6">
      <GlowPageHeader
        eyebrow="GLOW SPACE VERIFICATION"
        title="Application & Verification Status"
        description="Track your salon or independent stylist verification progress, document checklist, and administrator feedback."
        actions={<GlowStatusPill status={status} />}
      />

      <div className="grid gap-6 lg:grid-cols-[1.3fr_0.7fr]">
        <section className="space-y-5 rounded-3xl border border-[#e2e8f0] bg-white p-6 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div
                className={`grid h-12 w-12 place-items-center rounded-2xl ${
                  status === "APPROVED"
                    ? "bg-emerald-50 text-[#059669]"
                    : status === "CHANGES_REQUESTED"
                      ? "bg-amber-50 text-amber-600"
                      : status === "REJECTED" || status === "SUSPENDED"
                        ? "bg-rose-50 text-[#e11d48]"
                        : "bg-[#fff1f2] text-[#e11d48]"
                }`}
              >
                {status === "APPROVED" ? (
                  <ShieldCheck className="h-6 w-6" />
                ) : status === "CHANGES_REQUESTED" ? (
                  <AlertTriangle className="h-6 w-6" />
                ) : status === "REJECTED" || status === "SUSPENDED" ? (
                  <ShieldAlert className="h-6 w-6" />
                ) : (
                  <Clock className="h-6 w-6" />
                )}
              </div>
              <div>
                <h2 className="text-lg font-black text-[#0f172a]">{status.replaceAll("_", " ")}</h2>
                <p className="text-xs text-[#64748b]">
                  {verification?.submittedAt
                    ? `Submitted on ${verification.submittedAt.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })}`
                    : "Not yet submitted for administrative review"}
                </p>
              </div>
            </div>
            <span className="rounded-full bg-[#fff1f2] px-3 py-1 text-xs font-extrabold text-[#e11d48]">
              Profile {assessment.percent}% Complete
            </span>
          </div>

          <div className="rounded-2xl border border-[#e2e8f0] bg-[#f8fafc] p-4 text-sm text-[#334155]">
            {verification?.reviewNote ? (
              <>
                <p className="text-xs font-bold tracking-wider text-[#581c47] uppercase">Administrator Feedback</p>
                <p className="mt-1 font-medium text-[#0f172a]">{verification.reviewNote}</p>
              </>
            ) : (
              <p>
                Operational tools (services, staff, availability, appointments, and payouts) remain locked until an administrator approves your Glow Space profile.
              </p>
            )}
          </div>

          {/* 5-Step Journey */}
          <div className="grid gap-2.5 sm:grid-cols-5">
            {steps.map((s, idx) => (
              <div
                key={s.label}
                className={`rounded-2xl border p-3 text-xs ${
                  s.done ? "border-emerald-200 bg-emerald-50/60 text-emerald-900" : "border-[#e2e8f0] bg-[#f8fafc] text-[#64748b]"
                }`}
              >
                <span
                  className={`grid h-6 w-6 place-items-center rounded-full text-[11px] font-bold ${
                    s.done ? "bg-[#059669] text-white" : "bg-[#e2e8f0] text-[#64748b]"
                  }`}
                >
                  {s.done ? "✓" : idx + 1}
                </span>
                <p className="mt-2 font-bold leading-snug">{s.label}</p>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap gap-2.5 pt-2">
            {["DRAFT", "INCOMPLETE", "CHANGES_REQUESTED"].includes(status) ? (
              <Link
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#f43f5e] px-4 py-2.5 text-xs font-bold text-white transition hover:bg-[#e11d48]"
                href="/salons/profile-completion"
              >
                Continue Profile Completion
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            ) : null}
            {status === "APPROVED" ? (
              <Link
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#f43f5e] px-4 py-2.5 text-xs font-bold text-white transition hover:bg-[#e11d48]"
                href="/salons/dashboard"
              >
                Open Studio Dashboard
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            ) : null}
            <Link
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#e2e8f0] bg-white px-4 py-2.5 text-xs font-bold text-[#334155] hover:bg-[#f8fafc]"
              href="/salons/help"
            >
              Help &amp; Support
            </Link>
          </div>
        </section>

        <aside className="space-y-4">
          <section className="rounded-3xl border border-[#e2e8f0] bg-white p-5 shadow-xs">
            <div className="flex items-center gap-2">
              <FileCheck2 className="h-4 w-4 text-[#e11d48]" />
              <h2 className="text-sm font-black text-[#0f172a]">Readiness Snapshot</h2>
            </div>
            <div className="mt-3 space-y-2 text-xs">
              <div className="flex items-center justify-between rounded-xl bg-[#f8fafc] px-3 py-2">
                <span className="text-[#64748b]">Sections Complete</span>
                <span className="font-bold text-[#0f172a]">
                  {assessment.complete} / {assessment.total}
                </span>
              </div>
              <div className="flex items-center justify-between rounded-xl bg-[#f8fafc] px-3 py-2">
                <span className="text-[#64748b]">Private Documents</span>
                <span className="font-bold text-[#0f172a]">{docCount} uploaded</span>
              </div>
            </div>
          </section>

          <section className="rounded-3xl border border-[#e2e8f0] bg-white p-5 shadow-xs">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-[#581c47]" />
              <h2 className="text-sm font-black text-[#0f172a]">Verification History</h2>
            </div>
            <div className="mt-3 space-y-2 text-xs">
              {verification?.history.length ? (
                verification.history.map((item) => (
                  <div key={item.id} className="rounded-xl border border-[#f1f5f9] bg-[#f8fafc] p-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-[#0f172a]">{item.toStatus.replaceAll("_", " ")}</span>
                      <span className="text-[11px] text-[#94a3b8]">{item.createdAt.toLocaleDateString("en-IN")}</span>
                    </div>
                    {item.note ? <p className="mt-1 text-[#475569]">{item.note}</p> : null}
                  </div>
                ))
              ) : (
                <p className="text-[#64748b]">No review transitions recorded yet.</p>
              )}
            </div>
          </section>
        </aside>
      </div>
    </div>
  );
}

import Link from "next/link";
import { requirePageUser } from "@/server/auth/page-guard";
import { myEnrollments } from "@/server/services/martial-service";
import { CheckInButton } from "@/components/forms/checkin-button";
import { Shield, Award, CalendarDays, ArrowRight, ChevronRight, CheckCircle2 } from "lucide-react";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "My Martial Arts Enrollments | Fight D Fear",
};

export default async function MartialArtsEnrollmentsPage() {
  const user = await requirePageUser(["MEMBER"]);
  const items = await myEnrollments(user.id);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-full bg-[#fff1f2] border border-[#fecdd3] px-3 py-1 text-xs font-bold text-[#f43f5e]">
            <Shield className="h-3.5 w-3.5" />
            <span>SELF-DEFENSE & MARTIAL ARTS</span>
          </div>
          <h1 className="mt-2 text-2xl sm:text-3xl font-extrabold text-[#0f172a] tracking-tight">
            Martial Arts Enrollments
          </h1>
          <p className="mt-1 text-xs sm:text-sm text-[#64748b]">
            Track your batch memberships, belt advancement, and training attendance.
          </p>
        </div>
        <Link
          href="/centres/allcentres"
          className="inline-flex items-center gap-2 rounded-xl bg-[#f43f5e] px-4.5 py-2.5 text-xs font-bold text-white shadow-xs hover:bg-[#e11d48] transition self-start sm:self-auto"
        >
          <span>Find a Dojo / Centre</span>
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      {/* Enrollments or Empty State */}
      {items.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-[#cbd5e1] bg-white p-12 text-center shadow-xs">
          <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-[#fff1f2] text-[#f43f5e]">
            <Shield className="h-7 w-7" />
          </div>
          <h2 className="mt-4 text-base font-bold text-[#0f172a]">No Martial Arts enrollments found</h2>
          <p className="mt-1 text-xs text-[#64748b] max-w-md mx-auto leading-relaxed">
            Learn practical self-defense, Krav Maga, Taekwondo, and empowerment martial arts at verified women-safe dojos.
          </p>
          <div className="mt-6">
            <Link
              href="/centres/allcentres"
              className="inline-flex items-center gap-2 rounded-xl bg-[#f43f5e] px-5 py-2.5 text-xs font-bold text-white shadow-xs hover:bg-[#e11d48] transition"
            >
              <span>Explore Self-Defense Centres</span>
              <ChevronRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      ) : (
        <div className="grid gap-4">
          {items.map((item) => (
            <div
              key={item.id}
              className="rounded-2xl border border-[#e2e8f0] bg-white p-5 shadow-xs hover:border-[#fecdd3] hover:shadow-md transition"
            >
              <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
                <div className="flex items-start gap-3.5">
                  <div className="grid h-12 w-12 place-items-center rounded-xl bg-[#fff1f2] text-[#f43f5e] shrink-0">
                    <Shield className="h-6 w-6" />
                  </div>
                  <div className="space-y-1">
                    <h3 className="text-base font-bold text-[#0f172a]">
                      {item.batch.program.title}
                    </h3>
                    <p className="text-xs font-semibold text-[#f43f5e]">
                      {item.batch.program.centre.name} · Batch: {item.batch.name}
                    </p>
                    <div className="flex flex-wrap items-center gap-2 mt-2">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                          item.status === "CONFIRMED"
                            ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                            : "bg-amber-50 text-amber-700 border border-amber-200"
                        }`}
                      >
                        {item.status}
                      </span>
                      {item.beltProgress.map((belt) => (
                        <span
                          key={belt.id}
                          className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-bold text-slate-700"
                        >
                          <Award className="h-3 w-3 text-amber-600" />
                          <span>Belt: {belt.belt}</span>
                        </span>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="shrink-0 pt-2 sm:pt-0">
                  {item.status === "CONFIRMED" && (
                    <CheckInButton subjectType="ENROLLMENT" subjectId={item.id} />
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

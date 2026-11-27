import Link from "next/link";
import { formatWhen } from "@/lib/time";
import { formatPaise } from "@/lib/money";
import { requirePageUser } from "@/server/auth/page-guard";
import { myConsultations } from "@/server/services/lawyer-service";
import { CancelButton } from "@/components/forms/cancel-button";
import { Scale, Calendar, MessageSquare, Briefcase } from "lucide-react";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "My Legal Consultations | Fight D Fear",
};

export default async function MemberLegalConsultationsPage() {
  const user = await requirePageUser(["MEMBER"]);
  const items = await myConsultations(user.id);

  return (
    <section className="mx-auto max-w-4xl px-4 py-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-full bg-[var(--rose-soft)] px-3 py-1 text-xs font-bold text-[var(--primary-button)]">
            <Scale className="h-3.5 w-3.5" /> CONFIDENTIAL LEGAL COUNSEL
          </div>
          <h1 className="mt-2 text-3xl font-black text-[var(--navy)]">My Legal Appointments</h1>
          <p className="mt-1 text-sm text-muted">
            Track your scheduled advocate consultations, legal matter files, and secure case updates.
          </p>
        </div>
        <Link
          href="/lawyers"
          className="inline-flex items-center gap-2 rounded-xl bg-[var(--primary-button)] px-4 py-2.5 text-xs font-bold text-white shadow-xs hover:bg-[var(--primary-hover)] transition"
        >
          Find an Advocate
        </Link>
      </div>

      <div className="surface rounded-3xl border border-line overflow-hidden">
        {items.length === 0 ? (
          <div className="p-12 text-center text-xs text-muted space-y-3">
            <Scale className="mx-auto h-12 w-12 text-slate-300" />
            <h3 className="text-base font-bold text-[var(--navy)]">No legal consultations scheduled yet</h3>
            <p className="max-w-md mx-auto text-xs text-muted">
              Connect confidentially with verified women lawyers specializing in family law, domestic violence protection, workplace harassment, and civil remedies.
            </p>
            <div className="pt-2">
              <Link
                href="/lawyers"
                className="inline-block rounded-xl bg-[var(--primary-button)] px-5 py-2 text-xs font-bold text-white shadow-xs hover:bg-[var(--primary-hover)]"
              >
                Browse Verified Advocates →
              </Link>
            </div>
          </div>
        ) : (
          <div className="divide-y divide-line text-xs">
            {items.map((item) => (
              <div key={item.id} className="p-5 sm:flex sm:items-center sm:justify-between gap-4 hover:bg-slate-50 transition">
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-sm text-[var(--navy)]">
                      {item.provider.name.startsWith("Adv.") ? item.provider.name : `Adv. ${item.provider.name}`}
                    </span>
                    <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[10px] font-bold text-slate-700">
                      {item.status}
                    </span>
                  </div>
                  <p className="text-xs text-[var(--primary-button)] font-semibold">
                    {item.provider.lawyerProfile?.practiceAreas || "General Legal Advocacy"}
                  </p>
                  <p className="text-muted text-[11px] flex items-center gap-2">
                    <Calendar className="h-3 w-3" /> {formatWhen(item.startsAt)} · Mode: {item.mode} · {formatPaise(item.amountMinor)}
                  </p>
                  {item.legalMatter && (
                    <p className="text-[11px] font-mono text-slate-600 mt-1">
                      Case Dossier: {item.legalMatter.matterNumber} ({item.legalMatter.title})
                    </p>
                  )}
                </div>

                <div className="mt-4 sm:mt-0 flex flex-wrap items-center gap-2">
                  <Link
                    href={`/messages?with=${item.provider.id}`}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-line bg-white px-3 py-1.5 font-bold text-[var(--navy)] hover:bg-slate-50"
                  >
                    <MessageSquare className="h-3.5 w-3.5" /> Message
                  </Link>
                  {item.legalMatter && (
                    <Link
                      href={`/lawyers/matters/${item.legalMatter.id}`}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--rose-soft)] px-3.5 py-1.5 font-bold text-[var(--primary-button)] hover:bg-rose-100"
                    >
                      <Briefcase className="h-3.5 w-3.5" /> Case Details
                    </Link>
                  )}
                  {["CONFIRMED", "PENDING_PAYMENT"].includes(item.status) && (
                    <CancelButton bookingId={item.id} />
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

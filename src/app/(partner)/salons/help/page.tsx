import Link from "next/link";
import { ArrowRight, CheckCircle2, LifeBuoy, ShieldCheck } from "lucide-react";
import { GlowPageHeader } from "@/components/glow/glow-ui";

export default function Page() {
  return (
    <div className="space-y-6">
      <GlowPageHeader
        eyebrow="STUDIO SUPPORT"
        title="Help & Support"
        description="Guidelines for Glow Space salon and independent stylist verification, bookings, and sandbox settlements."
      />

      <div className="grid gap-5 md:grid-cols-2">
        <section className="rounded-3xl border border-[#e2e8f0] bg-white p-6 shadow-xs">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-[#e11d48]" />
            <h2 className="text-base font-black text-[#0f172a]">Module &amp; Verification Policies</h2>
          </div>
          <ul className="mt-4 space-y-3 text-sm text-[#334155]">
            <li className="flex items-start gap-2">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#059669]" />
              <span>Glow Space covers non-medical beauty, hair, skin, and wellness bookings.</span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#059669]" />
              <span>Complete all 10 profile sections and wait for administrator approval before accepting member bookings.</span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#059669]" />
              <span>Recorded payments are sandbox records; bank payout settlement remains deferred.</span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#059669]" />
              <span>Package and service price edits apply only to new bookings; past purchases retain their snapshots.</span>
            </li>
          </ul>
        </section>

        <section className="flex flex-col justify-between rounded-3xl border border-[#fecdd3] bg-[#fffbf8] p-6 shadow-xs">
          <div>
            <div className="flex items-center gap-2">
              <LifeBuoy className="h-5 w-5 text-[#581c47]" />
              <h2 className="text-base font-black text-[#0f172a]">Need Assistance?</h2>
            </div>
            <p className="mt-2 text-sm text-[#475569]">
              If you have questions about document verification, requested changes, or booking disputes, reach out to the Fight D Fear support team.
            </p>
          </div>
          <div className="mt-6 flex flex-wrap gap-2.5">
            <Link
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#f43f5e] px-4 py-2.5 text-xs font-bold text-white transition hover:bg-[#e11d48]"
              href="/support"
            >
              Contact Support <ArrowRight className="h-3.5 w-3.5" />
            </Link>
            <Link
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#e2e8f0] bg-white px-4 py-2.5 text-xs font-bold text-[#0f172a]"
              href="/salons/verification-status"
            >
              Verification Status
            </Link>
          </div>
        </section>
      </div>
    </div>
  );
}

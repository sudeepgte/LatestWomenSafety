import { SupportForm } from "@/components/forms/support-form";
import { HelpCircle, PhoneCall, Mail, MessageSquare, ShieldCheck, ChevronRight } from "lucide-react";
import Link from "next/link";

export const metadata = {
  title: "Help & Support | Fight D Fear",
};

export default function SupportPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-10 space-y-8">
      {/* Header */}
      <div>
        <div className="inline-flex items-center gap-1.5 rounded-full bg-[#fff1f2] border border-[#fecdd3] px-3 py-1 text-xs font-bold text-[#f43f5e]">
          <HelpCircle className="h-3.5 w-3.5" />
          <span>HELP & ASSISTANCE</span>
        </div>
        <h1 className="mt-2 text-3xl font-extrabold text-[#0f172a] tracking-tight">
          Help & Support Centre
        </h1>
        <p className="mt-1 text-sm text-[#64748b]">
          Have questions about your appointments, packages, privacy, or safety features? We are here to help.
        </p>
      </div>

      {/* Support Channels Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-2xl border border-[#e2e8f0] bg-white p-5 shadow-xs">
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-[#fff1f2] text-[#f43f5e]">
            <PhoneCall className="h-5 w-5" />
          </span>
          <h2 className="mt-3 text-xs font-bold text-[#0f172a]">Emergency Helplines</h2>
          <p className="text-[11px] text-[#64748b] mt-0.5">24/7 Police Dispatch (112) · Women (1091)</p>
          <a
            href="tel:112"
            className="mt-3 inline-flex text-xs font-bold text-[#f43f5e] hover:underline"
          >
            Emergency Dial 112 →
          </a>
        </div>

        <div className="rounded-2xl border border-[#e2e8f0] bg-white p-5 shadow-xs">
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-[#fff1f2] text-[#f43f5e]">
            <HelpCircle className="h-5 w-5" />
          </span>
          <h2 className="mt-3 text-xs font-bold text-[#0f172a]">Platform FAQ</h2>
          <p className="text-[11px] text-[#64748b] mt-0.5">Quick answers to common questions</p>
          <Link
            href="/faq"
            className="mt-3 inline-flex text-xs font-bold text-[#f43f5e] hover:underline"
          >
            Browse Platform FAQ →
          </Link>
        </div>

        <div className="rounded-2xl border border-[#e2e8f0] bg-white p-5 shadow-xs">
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-[#fff1f2] text-[#f43f5e]">
            <ShieldCheck className="h-5 w-5" />
          </span>
          <h2 className="mt-3 text-xs font-bold text-[#0f172a]">Privacy & Security</h2>
          <p className="text-[11px] text-[#64748b] mt-0.5">Confidentiality and encryption protocols</p>
          <Link
            href="/privacy"
            className="mt-3 inline-flex text-xs font-bold text-[#f43f5e] hover:underline"
          >
            Read Privacy Terms →
          </Link>
        </div>
      </div>

      {/* Support Ticket Submission Card */}
      <div className="rounded-2xl border border-[#e2e8f0] bg-white p-6 shadow-xs space-y-4">
        <div>
          <h2 className="text-base font-bold text-[#0f172a]">Submit a Support Request</h2>
          <p className="text-xs text-[#64748b] mt-0.5">
            Signed-in members and visitors can open a support request. Our team reviews and responds to tickets promptly.
          </p>
        </div>
        <SupportForm />
      </div>
    </div>
  );
}

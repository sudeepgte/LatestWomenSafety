import { InvestorRegisterForm } from "@/components/forms/investor-register-form";

export const metadata = {
  title: "Investor Registration | Fight D Fear",
};

export default function InvestorRegisterPage() {
  return (
    <div className="mx-auto w-full max-w-lg rounded-2xl border border-[#E8EAF0] bg-white p-6 shadow-[var(--shadow-card)] sm:p-8">
      <span className="inline-flex items-center rounded-full border border-[#fecdd3] bg-[#FFF1F5] px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-[#E91E63]">
        INVESTOR PORTAL
      </span>
      <h1 className="mt-3 text-2xl font-bold tracking-tight text-[#172033]">Investor Registration</h1>
      <p className="mt-1 text-sm text-[#64748B]">
        Create your verified investor account to discover and fund women-led businesses.
      </p>
      <div className="mt-6">
        <InvestorRegisterForm />
      </div>
    </div>
  );
}

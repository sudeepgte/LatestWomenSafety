import { InvestorRegisterForm } from "@/components/forms/investor-register-form";

export const metadata = {
  title: "Investor Registration",
};

export default function InvestorRegisterPage() {
  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-[#FECDD3] bg-[#FFF1F2] px-6 py-5 sm:px-7 sm:py-6">
        <h1 className="text-xl font-bold tracking-tight text-[#0F172A] sm:text-[22px]">
          Investor Registration
        </h1>
        <p className="mt-1.5 text-sm leading-relaxed text-[#64748B]">
          Create your account to discover approved women-led business proposals and express interest through Fight D Fear.
        </p>
      </div>

      <div className="rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-xs sm:p-8">
        <InvestorRegisterForm />
      </div>
    </div>
  );
}

import { EntrepreneurRegisterForm } from "@/components/forms/entrepreneur-register-form";

export const metadata = {
  title: "Entrepreneur Quick Registration | Fight D Fear",
};

export default function EntrepreneurRegisterPage() {
  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-[#fecdd3] bg-[#FFF1F5] px-6 py-5 sm:px-7 sm:py-6">
        <h1 className="text-xl font-bold tracking-tight text-[#172033] sm:text-[22px]">
          Quick Registration
        </h1>
        <p className="mt-1.5 text-sm leading-relaxed text-[#64748B]">
          For female entrepreneurs, founders and small business owners. After login, complete your profile details and pitch for funding.
        </p>
        <p className="mt-2 text-xs text-[#64748B]">
          For self-defense centers or fitness trainers, register under their respective partner modules.
        </p>
      </div>

      <div className="rounded-2xl border border-[#E8EAF0] bg-white p-6 shadow-[var(--shadow-card)] sm:p-8">
        <EntrepreneurRegisterForm />
      </div>
    </div>
  );
}

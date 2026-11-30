import { LawyerRegisterForm } from "@/components/forms/lawyer-register-form";

export const metadata = {
  title: "Lawyer Registration | Fight D Fear",
};

export default function LawyerRegisterPage() {
  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-[#fecdd3] bg-[#ffe4e6]/80 px-6 py-5 sm:px-7 sm:py-6">
        <p className="text-[11px] font-bold tracking-[0.14em] text-[#e11d48] uppercase">
          For legal counseling and support for women.
        </p>
        <h1 className="mt-1 text-xl font-bold tracking-tight text-[var(--navy)] sm:text-[22px]">
          Lawyer Registration
        </h1>
        <p className="mt-1.5 text-sm leading-relaxed text-[var(--text-gray)]">
          For qualified women lawyers providing legal guidance. After login, manage your profile and schedule.
        </p>
      </div>

      <div className="rounded-2xl border border-slate-200/85 bg-white p-6 shadow-[var(--shadow-card)] sm:p-8">
        <LawyerRegisterForm />
      </div>
    </div>
  );
}

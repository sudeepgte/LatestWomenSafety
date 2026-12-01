import { CentreRegisterForm } from "@/components/martial/centre-auth-forms";

export const metadata = {
  title: "Martial Arts Centre Registration | Fight D Fear",
};

export default function CentreRegisterPage() {
  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-[#fecdd3] bg-[#ffe4e6]/80 px-6 py-5 sm:px-7 sm:py-6">
        <p className="text-[11px] font-bold tracking-[0.14em] text-[#e11d48] uppercase">
          For women self-defence and martial arts academies.
        </p>
        <h1 className="mt-1 text-xl font-bold tracking-tight text-[var(--navy)] sm:text-[22px]">
          Martial Arts Centre Registration
        </h1>
        <p className="mt-1.5 text-sm leading-relaxed text-[var(--text-gray)]">
          Create your dojo or academy account. Verify your email with OTP, then complete your centre profile for administrative review.
        </p>
      </div>

      <div className="rounded-2xl border border-slate-200/85 bg-white p-6 shadow-[var(--shadow-card)] sm:p-8">
        <CentreRegisterForm />
      </div>
    </div>
  );
}

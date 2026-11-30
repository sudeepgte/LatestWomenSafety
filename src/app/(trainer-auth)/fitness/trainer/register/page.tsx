import { TrainerRegisterForm } from "@/components/forms/trainer-register-form";

export const metadata = {
  title: "Fitness Trainer Registration | Fight D Fear",
};

export default function TrainerRegisterPage() {
  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-[#fecdd3] bg-[#ffe4e6]/80 px-6 py-5 sm:px-7 sm:py-6">
        <p className="text-[11px] font-bold tracking-[0.14em] text-[#e11d48] uppercase">
          For women fitness training and wellness coaching.
        </p>
        <h1 className="mt-1 text-xl font-bold tracking-tight text-[var(--navy)] sm:text-[22px]">
          Fitness Trainer Registration
        </h1>
        <p className="mt-1.5 text-sm leading-relaxed text-[var(--text-gray)]">
          For certified women fitness trainers and coaches. After sign in, manage your workouts, classes, and profile.
        </p>
      </div>

      <div className="rounded-2xl border border-slate-200/85 bg-white p-6 shadow-[var(--shadow-card)] sm:p-8">
        <TrainerRegisterForm />
      </div>
    </div>
  );
}

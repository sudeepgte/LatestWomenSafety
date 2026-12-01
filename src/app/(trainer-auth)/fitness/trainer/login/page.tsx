import { TrainerLoginForm } from "@/components/forms/trainer-login-form";

export const metadata = {
  title: "Fitness Trainer Sign In | Fight D Fear",
};

export default async function TrainerLoginPage({
  searchParams,
}: {
  searchParams: Promise<{ email?: string }>;
}) {
  const params = await searchParams;
  const prefilledEmail = typeof params.email === "string" ? params.email.trim() : "";

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-[#fecdd3] bg-[#ffe4e6]/80 px-6 py-5 sm:px-7 sm:py-6">
        <h1 className="text-xl font-bold tracking-tight text-[var(--navy)] sm:text-[22px]">
          Fitness Trainer Sign In
        </h1>
        <p className="mt-1.5 text-sm leading-relaxed text-[var(--text-gray)]">
          Manage your workouts, client bookings, and trainer profile.
        </p>
      </div>

      <div className="rounded-2xl border border-slate-200/85 bg-white p-6 shadow-[var(--shadow-card)] sm:p-8">
        <TrainerLoginForm defaultEmail={prefilledEmail} />
      </div>
    </div>
  );
}

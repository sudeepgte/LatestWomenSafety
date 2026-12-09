import { CentreLoginForm } from "@/components/martial/centre-auth-forms";
import { isSafeInternalPath } from "@/lib/portal-auth";

export const metadata = {
  title: "Martial Arts Centre Sign In | Fight D Fear",
};

export default async function CentreLoginPage({
  searchParams,
}: {
  searchParams: Promise<{ email?: string; next?: string; returnTo?: string }>;
}) {
  const params = await searchParams;
  const prefilledEmail = typeof params.email === "string" ? params.email.trim() : "";
  const rawDestination = params.returnTo || params.next;
  const destination = isSafeInternalPath(rawDestination) ? rawDestination : undefined;

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-[#fecdd3] bg-[#ffe4e6]/80 px-6 py-5 sm:px-7 sm:py-6">
        <p className="text-[11px] font-bold tracking-[0.14em] text-[#e11d48] uppercase">
          Martial Arts Centre Portal
        </p>
        <h1 className="mt-1 text-xl font-bold tracking-tight text-[var(--navy)] sm:text-[22px]">
          Welcome Back to Your Martial Arts Centre
        </h1>
        <p className="mt-1.5 text-sm leading-relaxed text-[var(--text-gray)]">
          Sign in to manage your training programs, instructors, batches, student enrollments and centre operations.
        </p>
      </div>

      <div className="rounded-2xl border border-slate-200/85 bg-white p-6 shadow-[var(--shadow-card)] sm:p-8">
        <CentreLoginForm defaultEmail={prefilledEmail} returnTo={destination} />
      </div>
    </div>
  );
}

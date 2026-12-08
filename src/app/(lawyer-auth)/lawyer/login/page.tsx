import { LawyerLoginForm } from "@/components/forms/lawyer-login-form";

export const metadata = {
  title: "Lawyer Sign In | Fight D Fear",
};

export default async function LawyerLoginPage({
  searchParams,
}: {
  searchParams: Promise<{ email?: string; signedOut?: string; registered?: string }>;
}) {
  const params = await searchParams;
  const prefilledEmail = typeof params.email === "string" ? params.email.trim() : "";
  const isSignedOut = params.signedOut === "1";
  const isRegistered = params.registered === "1";

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-[#fecdd3] bg-[#ffe4e6]/80 px-6 py-5 sm:px-7 sm:py-6">
        <h1 className="text-xl font-bold tracking-tight text-[var(--navy)] sm:text-[22px]">
          Lawyer Sign In
        </h1>
        <p className="mt-1.5 text-sm leading-relaxed text-[var(--text-gray)]">
          Manage your consultations, appointments and profile.
        </p>
      </div>

      <div className="rounded-2xl border border-slate-200/85 bg-white p-6 shadow-[var(--shadow-card)] sm:p-8">
        {isSignedOut ? (
          <div
            role="status"
            className="mb-4 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs font-medium text-amber-900"
          >
            You have been signed out of the Lawyer Portal. Sign in again to continue.
          </div>
        ) : null}

        {isRegistered ? (
          <div
            role="status"
            className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-800"
          >
            Your account has been created successfully. Please sign in to continue.
          </div>
        ) : null}

        <LawyerLoginForm defaultEmail={prefilledEmail} />
      </div>
    </div>
  );
}

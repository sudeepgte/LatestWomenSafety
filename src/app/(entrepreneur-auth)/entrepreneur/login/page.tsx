import { EntrepreneurLoginForm } from "@/components/forms/entrepreneur-login-form";

export const metadata = {
  title: "Entrepreneur Sign In | Fight D Fear",
};

export default async function EntrepreneurLoginPage({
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
      <div className="rounded-2xl border border-[#fecdd3] bg-[#FFF1F5] px-6 py-5 sm:px-7 sm:py-6">
        <h1 className="text-xl font-bold tracking-tight text-[#172033] sm:text-[22px]">
          Entrepreneur Sign In
        </h1>
        <p className="mt-1.5 text-sm leading-relaxed text-[#64748B]">
          Manage your profile, business pitches, and funding.
        </p>
      </div>

      <div className="rounded-2xl border border-[#E8EAF0] bg-white p-6 shadow-[var(--shadow-card)] sm:p-8">
        {isSignedOut ? (
          <div
            role="status"
            className="mb-4 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs font-medium text-amber-900"
          >
            You have been signed out. Sign in again to continue.
          </div>
        ) : null}

        {isRegistered ? (
          <div
            role="status"
            className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-800"
          >
            Your entrepreneur account has been created successfully. Sign in to complete your profile.
          </div>
        ) : null}

        <EntrepreneurLoginForm defaultEmail={prefilledEmail} />
      </div>
    </div>
  );
}

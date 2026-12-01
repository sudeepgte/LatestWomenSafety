import { EventHostLoginForm } from "@/components/forms/event-host-login-form";

export const metadata = {
  title: "Women Event Login | Fight D Fear",
};

export default async function EventHostLoginPage({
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
          Women Event Login
        </h1>
        <p className="mt-1.5 text-sm leading-relaxed text-[var(--text-gray)]">
          Sign in to manage your women safety events, attendees, QR check-ins and organizer profile
        </p>
      </div>

      <div className="rounded-2xl border border-slate-200/85 bg-white p-6 shadow-[var(--shadow-card)] sm:p-8">
        {isSignedOut ? (
          <div
            role="status"
            className="mb-4 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs font-medium text-amber-900"
          >
            You have been signed out of the Event Host Portal. Sign in again to continue.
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

        <EventHostLoginForm defaultEmail={prefilledEmail} />
      </div>
    </div>
  );
}

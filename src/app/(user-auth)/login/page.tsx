import Link from "next/link";
import { UserLoginForm } from "@/components/forms/user-login-form";
import { inferPortalFromPathname, isSafeInternalPath } from "@/lib/portal-auth";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ email?: string; next?: string; returnTo?: string }>;
}) {
  const params = await searchParams;
  const prefilledEmail = typeof params.email === "string" ? params.email.trim() : "";
  const rawDestination = params.returnTo || params.next;
  const destination = isSafeInternalPath(rawDestination) ? rawDestination : undefined;
  const isMartialTarget = Boolean(destination && inferPortalFromPathname(destination) === "MARTIAL_ARTS");

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-[#fecdd3] bg-[#ffe4e6]/80 px-6 py-5 sm:px-7 sm:py-6">
        <h1 className="text-xl font-bold tracking-tight text-[var(--navy)] sm:text-[22px]">
          User Login
        </h1>
        <p className="mt-1.5 text-sm leading-relaxed text-[var(--text-gray)]">
          Sign in to access your Fight D Fear safety, healthcare, and support dashboard.
        </p>
      </div>

      <div className="rounded-2xl border border-slate-200/85 bg-white p-6 shadow-[var(--shadow-card)] sm:p-8">
        {isMartialTarget ? (
          <div
            role="status"
            className="mb-4 rounded-xl border border-[#fecdd3] bg-[#fff1f2] px-4 py-3 text-xs leading-relaxed text-[#9f1239]"
          >
            <p className="font-bold">Martial Arts Centre Workspace</p>
            <p className="mt-0.5">
              Sign in with your registered Martial Arts Centre account to continue, or open the dedicated{" "}
              <Link
                href={`/centres/login?returnTo=${encodeURIComponent(destination!)}`}
                className="font-bold text-[#e11d48] underline"
              >
                Martial Arts Centre Portal Login
              </Link>
              .
            </p>
          </div>
        ) : null}
        <UserLoginForm defaultEmail={prefilledEmail} next={destination} />
      </div>
    </div>
  );
}

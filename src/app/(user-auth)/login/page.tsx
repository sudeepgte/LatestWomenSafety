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
    <div className="fh-auth-copy">
      <p className="fh-auth-kicker">Fight D Fear</p>
      <h1>Welcome Back</h1>
      <p className="fh-auth-lead">Sign in to continue your journey with Fight D Fear.</p>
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
      <p className="fh-auth-links">Want to join as a professional? <Link href="/partner">Join as Partner</Link></p>
    </div>
  );
}

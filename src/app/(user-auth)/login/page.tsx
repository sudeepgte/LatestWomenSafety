import Link from "next/link";
import { UserLoginForm } from "@/components/forms/user-login-form";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ email?: string; next?: string; returnTo?: string }>;
}) {
  const params = await searchParams;
  const prefilledEmail = typeof params.email === "string" ? params.email.trim() : "";
  const destination = params.returnTo || params.next;

  return (
    <div className="fh-auth-copy">
      <p className="fh-auth-kicker">Fight D Fear</p>
      <h1>Welcome Back</h1>
      <p className="fh-auth-lead">Sign in to continue your journey with Fight D Fear.</p>
      <UserLoginForm defaultEmail={prefilledEmail} next={destination} />
      <p className="fh-auth-links">Want to join as a professional? <Link href="/partner">Join as Partner</Link></p>
    </div>
  );
}

import Link from "next/link";
import { AuthForm } from "@/components/forms/auth-form";

export default async function Page({ searchParams }: { searchParams: Promise<{ email?: string }> }) {
  const params = await searchParams;
  const prefilledEmail = typeof params.email === "string" ? params.email.trim() : "";

  return (
    <>
      <p className="text-xs font-bold tracking-[0.16em] text-[var(--primary-button)]">WOMEN DOCTORS</p>
      <h1 className="mt-2 text-3xl font-bold">Welcome back</h1>
      <p className="mt-2 text-sm leading-6 text-muted">Sign in to the practice workspace. Approved doctors continue to the dashboard. Applications still in review stay on verification.</p>
      <div className="mt-6"><AuthForm mode="login" next="/doctors/dashboard" defaultEmail={prefilledEmail} /></div>
      <p className="mt-4 text-sm">New to Fight D Fear? <Link className="font-semibold text-[var(--primary-button)]" href="/doctors/register">Create a doctor account</Link></p>
    </>
  );
}

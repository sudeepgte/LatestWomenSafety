import Link from "next/link";
import { AuthForm } from "@/components/forms/auth-form";

export const metadata = {
  title: "Lawyer Login | Fight D Fear",
};

export default function LawyerLoginPage() {
  return (
    <>
      <div className="inline-flex items-center gap-2 rounded-full border border-[var(--rose-border)] bg-[var(--rose-soft)] px-3 py-1 text-xs font-bold text-[var(--primary-button)]">
        LEGAL ADVOCACY NETWORK
      </div>
      <h1 className="mt-3 text-3xl font-black text-[var(--navy)] tracking-tight">Your Expertise. Her Strength.</h1>
      <p className="mt-2 text-sm leading-relaxed text-muted">
        Sign in to your legal practice workspace. Verified advocates manage client consultations, confidential legal matters, calendar availability, and document exchanges.
      </p>
      <div className="mt-6">
        <AuthForm mode="login" next="/lawyer/dashboard" />
      </div>
      <p className="mt-6 text-xs text-muted">
        New advocate partner?{" "}
        <Link className="font-bold text-[var(--primary-button)] hover:underline" href="/lawyer/register">
          Apply to the Women Lawyers network →
        </Link>
      </p>
    </>
  );
}

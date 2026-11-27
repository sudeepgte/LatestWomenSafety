import Link from "next/link";
import { AuthForm } from "@/components/forms/auth-form";

export const metadata = {
  title: "Lawyer Partner Registration | Fight D Fear",
};

export default function LawyerRegisterPage() {
  return (
    <>
      <div className="inline-flex items-center gap-2 rounded-full border border-[var(--rose-border)] bg-[var(--rose-soft)] px-3 py-1 text-xs font-bold text-[var(--primary-button)]">
        BAR COUNCIL VERIFIED PARTNER NETWORK
      </div>
      <h1 className="mt-3 text-3xl font-black text-[var(--navy)] tracking-tight">Apply as a Women Lawyer</h1>
      <p className="mt-2 text-sm leading-relaxed text-muted">
        Join a trusted nationwide legal ecosystem protecting women’s safety, rights, and enterprise. Create your initial account first; detailed Bar Council credentials, qualifications, and administrative verification follow.
      </p>
      <div className="mt-6">
        <AuthForm mode="register" role="LAWYER" />
      </div>
      <p className="mt-6 text-xs text-muted">
        Already registered with an active application?{" "}
        <Link className="font-bold text-[var(--primary-button)] hover:underline" href="/lawyer/login">
          Sign in to Lawyer workspace →
        </Link>
      </p>
    </>
  );
}

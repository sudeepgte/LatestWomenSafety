export const dynamic = "force-dynamic";

import { UserRegisterForm } from "@/components/forms/user-register-form";

export default function UserRegisterPage() {
  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-[#fecdd3] bg-[#ffe4e6]/80 px-6 py-5 sm:px-7 sm:py-6">
        <h1 className="text-xl font-bold tracking-tight text-[var(--navy)] sm:text-[22px]">
          Create your Fight D Fear account
        </h1>
        <p className="mt-1.5 text-sm leading-relaxed text-[var(--text-gray)]">
          Registration collects only what you need to sign in safely. Email OTP verification is required to verify identity and enable emergency safety alerts.
        </p>
      </div>

      <div className="rounded-2xl border border-slate-200/85 bg-white p-6 shadow-[var(--shadow-card)] sm:p-8">
        <UserRegisterForm />
      </div>
    </div>
  );
}

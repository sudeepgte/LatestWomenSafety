import Link from "next/link";
import { AuthForm } from "@/components/forms/auth-form";

export const metadata = {
  title: "Event Host Registration | Fight D Fear",
};

export default function EventHostRegisterPage() {
  return (
    <>
      <div className="inline-flex items-center gap-2 rounded-full border border-[var(--rose-border)] bg-[var(--rose-soft)] px-3 py-1 text-xs font-bold text-[var(--primary-button)]">
        HOST ONBOARDING
      </div>
      <h1 className="mt-3 text-3xl font-black text-[var(--navy)] tracking-tight">Create Experiences That Empower.</h1>
      <p className="mt-2 text-sm leading-relaxed text-muted">
        Join the verified Fight D Fear event organizers network. Host career symposiums, wellness retreats, workshops, and safe networking events for women across India.
      </p>
      <div className="mt-6">
        <AuthForm mode="register" role="EVENT_HOST" />
      </div>
      <p className="mt-6 text-xs text-muted">
        Already registered as an Event Host?{" "}
        <Link className="font-bold text-[var(--primary-button)] hover:underline" href="/women-events/host/login">
          Sign in to your host workspace →
        </Link>
      </p>
    </>
  );
}

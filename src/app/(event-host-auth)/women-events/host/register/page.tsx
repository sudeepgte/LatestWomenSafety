import { EventHostRegisterForm } from "@/components/forms/event-host-register-form";

export const metadata = {
  title: "Women Event Registration | Fight D Fear",
};

export default function EventHostRegisterPage() {
  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-[#fecdd3] bg-[#ffe4e6]/80 px-6 py-5 sm:px-7 sm:py-6">
        <h1 className="text-xl font-bold tracking-tight text-[var(--navy)] sm:text-[22px]">
          Join as an Event Host
        </h1>
        <p className="mt-1.5 text-sm leading-relaxed text-[var(--text-gray)]">
          Create your organizer account with email OTP verification. Complete organization details after login.
        </p>
      </div>

      <div className="rounded-2xl border border-slate-200/85 bg-white p-6 shadow-[var(--shadow-card)] sm:p-8">
        <EventHostRegisterForm />
      </div>
    </div>
  );
}

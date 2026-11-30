import { Dumbbell } from "lucide-react";
import { JsonForm } from "@/components/forms/json-form";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { requirePageUser } from "@/server/auth/page-guard";

export const metadata = {
  title: "Trainer Profile Completion | Coach Studio",
};

export default async function TrainerProfileCompletionPage() {
  const user = await requirePageUser(["FITNESS_TRAINER"]);

  const trainerLinks = [
    { href: "/fitness/trainer/dashboard", label: "Dashboard" },
    { href: "/fitness/trainer/profile-completion", label: "Profile" },
    { href: "/fitness/trainer/verification-status", label: "Verification" },
    { href: "/notifications", label: "Notifications" },
    { href: "/support", label: "Help & Support" },
  ];

  return (
    <DashboardShell
      homeHref="/fitness/trainer/dashboard"
      name={user.name}
      roleLabel="Fitness Trainer"
      links={trainerLinks}
    >
      <section className="space-y-6">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full border border-[var(--rose-border)] bg-[var(--rose-soft)] px-3 py-1 text-xs font-bold text-[var(--primary-button)]">
            <Dumbbell className="h-3.5 w-3.5" />
            <span>COACH STUDIO ONBOARDING</span>
          </div>
          <h1 className="page-title mt-2">Complete Coach Profile</h1>
          <p className="mt-1 max-w-2xl text-sm text-muted">
            Provide your coaching credentials, experience, and training modes. You can save your draft and submit for admin accreditation when ready.
          </p>
        </div>

        <div className="surface p-6">
          <JsonForm
            endpoint="/api/fitness/trainer/profile"
            submitEndpoint="/api/fitness/trainer/submit"
            fields={[
              { name: "specializations", label: "Specializations (e.g. Strength Training, Yoga, HIIT)" },
              { name: "certifications", label: "Certifications (e.g. ACE, ACSM, Yoga Alliance)" },
              { name: "experienceYears", label: "Years of Experience", type: "number" },
              { name: "city", label: "City / Operational Region" },
              { name: "bio", label: "Professional Biography & Coaching Philosophy", type: "textarea" },
              { name: "sessionFee", label: "Standard Session Fee (INR)" },
              { name: "modes", label: "Training Mode", options: ["ONLINE", "IN_PERSON", "BOTH"] },
            ]}
          />
        </div>
      </section>
    </DashboardShell>
  );
}

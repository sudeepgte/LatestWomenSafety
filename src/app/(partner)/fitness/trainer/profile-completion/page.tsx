import { TrainerProfileEditor } from "@/components/fitness/trainer-profile-editor";

export const metadata = { title: "Trainer Profile Completion | Coach Studio" };

export default function TrainerProfileCompletionPage() {
  return (
    <section className="space-y-4">
      <div>
        <p className="text-xs font-bold tracking-[0.14em] text-[var(--primary-button)]">COACH STUDIO ONBOARDING</p>
        <h1 className="page-title mt-1">Complete Coach Profile</h1>
        <p className="mt-1 max-w-2xl text-sm text-muted">Save a draft at any time. Final submission is checked on the server and stays pending until an administrator reviews it.</p>
      </div>
      <TrainerProfileEditor mode="wizard" />
    </section>
  );
}

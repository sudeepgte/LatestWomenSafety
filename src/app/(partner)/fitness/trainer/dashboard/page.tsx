import { redirect } from "next/navigation";
import Link from "next/link";
import { Dumbbell, ShieldCheck } from "lucide-react";
import { ActionForm } from "@/components/forms/action-form";
import { AvailabilityForm } from "@/components/forms/availability-form";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { formatWhen } from "@/lib/time";
import { requirePageUser } from "@/server/auth/page-guard";
import { prisma } from "@/server/database/prisma";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Coach Studio Dashboard | Fight D Fear",
};

export default async function TrainerDashboardPage() {
  const user = await requirePageUser(["FITNESS_TRAINER"]);

  // Verification check: Only approved active trainers can access operational features
  const verification = await prisma.verificationRequest.findUnique({
    where: { userId_module: { userId: user.id, module: "FITNESS" } },
  });

  if (!verification || verification.status !== "APPROVED" || user.status !== "ACTIVE") {
    // Redirect unapproved trainers to verification status
    redirect("/fitness/trainer/verification-status");
  }

  const profile = await prisma.fitnessTrainerProfile.findUnique({
    where: { userId: user.id },
    include: { classes: true, packages: true },
  });

  const bookings = await prisma.booking.findMany({
    where: { providerId: user.id, module: "FITNESS" },
    include: { member: { select: { name: true } } },
    orderBy: { startsAt: "asc" },
  });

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
      <div className="space-y-6">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
            <span>ACCREDITED COACH STUDIO PARTNER</span>
          </div>
          <h1 className="page-title mt-2">Coach Studio Operational Dashboard</h1>
          <p className="mt-1 text-sm text-muted">
            Welcome, Coach {user.name}. Your profile is approved for public coaching sessions, group classes, and client wellness packages.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <div className="surface p-4">
            <p className="text-xs text-muted font-bold uppercase">Active Classes</p>
            <p className="mt-1 text-2xl font-black text-[var(--navy)]">{profile?.classes.length ?? 0}</p>
          </div>
          <div className="surface p-4">
            <p className="text-xs text-muted font-bold uppercase">Published Packages</p>
            <p className="mt-1 text-2xl font-black text-[var(--navy)]">{profile?.packages.length ?? 0}</p>
          </div>
          <div className="surface p-4">
            <p className="text-xs text-muted font-bold uppercase">Client Bookings</p>
            <p className="mt-1 text-2xl font-black text-[var(--navy)]">{bookings.length}</p>
          </div>
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          <div className="surface p-6 space-y-4">
            <h2 className="text-base font-bold text-[var(--navy)]">Weekly Coaching Availability</h2>
            <AvailabilityForm endpoint="/api/fitness/trainer/availability" />
          </div>

          <div className="surface p-6 space-y-4">
            <h2 className="text-base font-bold text-[var(--navy)]">Publish Group Class</h2>
            <ActionForm
              endpoint="/api/fitness/classes"
              label="Save Class"
              fields={[
                { name: "title", label: "Class Title" },
                { name: "description", label: "Description", type: "textarea" },
                { name: "fee", label: "Fee (INR)" },
                { name: "mode", label: "Mode", options: ["ONLINE", "IN_PERSON", "BOTH"] },
                { name: "capacity", label: "Capacity", type: "number" },
                { name: "startsAt", label: "Starts", type: "datetime-local" },
                { name: "endsAt", label: "Ends", type: "datetime-local" },
              ]}
            />
          </div>
        </div>

        <div className="surface p-6 space-y-4">
          <h2 className="text-base font-bold text-[var(--navy)]">Create Training Package</h2>
          <ActionForm
            endpoint="/api/fitness/trainer/packages"
            label="Save Package"
            fields={[
              { name: "name", label: "Package Name" },
              { name: "description", label: "Description", type: "textarea" },
              { name: "sessions", label: "Sessions", type: "number" },
              { name: "price", label: "Price (INR)" },
            ]}
          />
        </div>

        <div className="surface p-6 space-y-4">
          <h2 className="text-base font-bold text-[var(--navy)]">Recent Bookings & Attendance</h2>
          {bookings.length === 0 ? (
            <p className="text-xs text-muted">No client sessions booked yet.</p>
          ) : (
            <div className="grid gap-2">
              {bookings.map((item) => (
                <div key={item.id} className="rounded-xl border border-line bg-slate-50 p-3 text-xs flex justify-between items-center">
                  <div>
                    <span className="font-bold text-[var(--navy)]">{item.member.name}</span>
                    <span className="text-muted ml-2">· {formatWhen(item.startsAt)}</span>
                  </div>
                  <span className="font-semibold text-emerald-700">{item.status}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </DashboardShell>
  );
}

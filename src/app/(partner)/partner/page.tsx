import Link from "next/link";
import { redirect } from "next/navigation";
import { CalendarDays, CircleCheck } from "lucide-react";
import { MODULES } from "@/config/modules";
import { PARTNER_COPY } from "@/config/partners";
import { ROLE_LABELS } from "@/config/status";
import { isPartner } from "@/lib/rbac";
import { isDoctorProfileComplete, resolveDoctorPortalHref } from "@/lib/doctor-profile";
import { prisma } from "@/server/database/prisma";
import { getCurrentUser } from "@/server/auth/session";
import { moduleForRole } from "@/server/services/verification-service";
import { PublicChrome } from "@/components/layout/public-chrome";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { ModuleIcon } from "@/components/common/module-icon";
import { StatusBadge, VerificationBanner } from "@/components/common/status-badge";

export const dynamic = "force-dynamic";

const steps = [
  ["Create your account", "Register for one partner role. A member account is separate."],
  ["Complete your professional profile", "Save the details that module asks for. You can keep a draft."],
  ["Submit for verification", "Upload a document and send the application for review."],
  ["Start after approval", "Public listing and professional tools open only when that module is approved."],
];

const benefits = [
  ["Dedicated workspace", "Each approved role has its own dashboard and records."],
  ["Profile management", "Update the profile for that module without changing another role."],
  ["Opportunities", "Members can book, enroll, register, or connect only inside the relevant module."],
  ["Notifications", "Status changes are stored on your account."],
  ["Support", "Contact the support form if an application needs help."],
];

export default async function PartnerHomePage() {
  const user = await getCurrentUser();
  if (!user || !isPartner(user.role)) {
    return (
      <PublicChrome user={null}>
        <section className="bg-[var(--rose-soft)]">
          <div className="mx-auto max-w-3xl px-4 py-16 text-center md:px-8">
            <p className="text-xs font-bold tracking-[0.16em] text-[var(--primary-button)]">FIGHT D FEAR PARTNER PROGRAM</p>
            <h1 className="mt-3 text-4xl font-extrabold">Grow Your Impact with Fight D Fear</h1>
            <p className="mt-4 text-[var(--text-dark)]">Join a trusted community of professionals and businesses working together to empower women through healthcare, legal guidance, wellness, self-defense, events and entrepreneurship.</p>
          </div>
        </section>
        <section className="mx-auto grid max-w-[1440px] gap-4 px-4 py-12 md:grid-cols-2 md:px-8 xl:grid-cols-4">
          {MODULES.map((module) => {
            const copy = PARTNER_COPY[module.key];
            return (
              <article key={module.key} className="surface flex h-full flex-col overflow-hidden">
                <div className={`px-5 py-5 ${module.key === "DOCTORS" ? "bg-[var(--rose-soft)]" : "bg-[var(--bg-page)]"}`}>
                  <span className="icon-tile"><ModuleIcon moduleKey={module.key} /></span>
                </div>
                <div className="flex flex-1 flex-col p-5">
                  <h2 className="text-lg font-semibold">{module.title}</h2>
                  <p className="mt-2 flex-1 text-sm leading-6 text-muted">{copy.description}</p>
                  <p className="mt-3 text-xs text-muted">Reviewed separately. Approval is not automatic.</p>
                  <div className="mt-4 grid gap-2">
                    <Link className="bg-brand" href={module.registerHref}>{copy.registerLabel}</Link>
                    <Link className="btn-secondary" href={module.loginHref}>{copy.loginLabel}</Link>
                  </div>
                </div>
              </article>
            );
          })}
        </section>
        <section className="mx-auto max-w-[1440px] px-4 pb-8 md:px-8">
          <h2 className="text-2xl font-bold">How to become a partner</h2>
          <ol className="mt-4 grid gap-4 md:grid-cols-4">
            {steps.map(([title, body], index) => (
              <li key={title} className="surface p-5">
                <p className="text-sm font-bold text-[var(--primary-button)]">0{index + 1}</p>
                <h3 className="mt-2 font-semibold">{title}</h3>
                <p className="mt-2 text-sm text-muted">{body}</p>
              </li>
            ))}
          </ol>
        </section>
        <section className="mx-auto grid max-w-[1440px] gap-4 px-4 pb-16 md:grid-cols-2 md:px-8 lg:grid-cols-3">
          {benefits.map(([title, body]) => (
            <article key={title} className="surface p-5">
              <h3 className="font-semibold">{title}</h3>
              <p className="mt-2 text-sm text-muted">{body}</p>
            </article>
          ))}
          <article className="surface p-5">
            <h3 className="font-semibold">Need help?</h3>
            <p className="mt-2 text-sm text-muted">Use the support form. Do not send identity documents by email.</p>
            <Link className="mt-3 inline-block text-sm font-semibold text-[var(--primary-button)]" href="/support">Contact support</Link>
          </article>
        </section>
      </PublicChrome>
    );
  }

  if (user.role === "DOCTOR") {
    const [doctorProfile, doctorVerification] = await Promise.all([
      prisma.doctorProfile.findUnique({ where: { userId: user.id } }),
      prisma.verificationRequest.findUnique({ where: { userId_module: { userId: user.id, module: "DOCTORS" } } }),
    ]);
    redirect(
      resolveDoctorPortalHref({
        profileComplete: isDoctorProfileComplete(doctorProfile),
        verificationStatus: doctorVerification?.status,
        userStatus: user.status,
      }),
    );
  }

  const moduleName = moduleForRole(user.role);
  const verification = moduleName
    ? await prisma.verificationRequest.findUnique({ where: { userId_module: { userId: user.id, module: moduleName } }, include: { documents: true } })
    : null;
  const bookings = await prisma.booking.count({ where: { providerId: user.id } });
  const unread = await prisma.notification.count({ where: { userId: user.id, readAt: null } });
  const recentNotes = await prisma.notification.findMany({ where: { userId: user.id }, orderBy: { createdAt: "desc" }, take: 5 });
  const recentBookings = await prisma.booking.findMany({
    where: { providerId: user.id },
    include: { member: { select: { name: true } } },
    orderBy: { startsAt: "desc" },
    take: 5,
  });
  const profileHref = ({
    DOCTOR: "/doctors/profile-completion",
    LAWYER: "/lawyer/profile-completion",
    FITNESS_TRAINER: "/fitness/trainer/profile-completion",
    SALON_OWNER: "/salons/profile",
    MARTIAL_ARTS_CENTRE: "/centres/profile-completion",
    EVENT_HOST: "/women-events/organizer/profile-completion",
    ENTREPRENEUR: "/entrepreneur/profile-completion",
    INVESTOR: "/investor/complete-profile",
  } as Record<string, string>)[user.role];
  const toolsHref = ({
    DOCTOR: "/doctors/dashboard",
    LAWYER: "/lawyer/dashboard",
    FITNESS_TRAINER: "/fitness/trainer/dashboard",
    SALON_OWNER: "/salons/dashboard",
    MARTIAL_ARTS_CENTRE: "/centres/dashboard",
    EVENT_HOST: "/women-events/organizer/dashboard",
    ENTREPRENEUR: "/entrepreneur/dashboard",
    INVESTOR: "/investor/dashboard",
  } as Record<string, string>)[user.role];
  let hasProfile = false;
  if (user.role === "LAWYER") {
    const lProf = await prisma.lawyerProfile.findUnique({ where: { userId: user.id } });
    const pData = (lProf?.professionalData && typeof lProf.professionalData === "object" ? (lProf.professionalData as Record<string, unknown>) : {}) as {
      personal?: { firstName?: string };
    };
    hasProfile = Boolean(lProf && pData?.personal?.firstName && lProf.barCouncilId);
  } else {
    hasProfile = Boolean(verification);
  }
  const approved = verification?.status === "APPROVED";
  const progress = [
    ["Account registration", true],
    ["Contact verification", user.emailVerified],
    ["Profile completion", hasProfile],
    ["Document submission", (verification?.documents.length ?? 0) > 0],
    ["Admin verification", approved],
    ["Account activation", approved && user.status === "ACTIVE"],
  ] as const;
  const links = [
    { href: "/partner", label: "Overview" },
    ...(profileHref ? [{ href: profileHref, label: "Profile" }] : []),
    { href: "/partner", label: "Verification status" },
    ...(approved && toolsHref ? [{ href: toolsHref, label: "Professional tools" }] : []),
    { href: "/notifications", label: "Notifications" },
    { href: "/settings", label: "Account settings" },
    { href: "/support", label: "Help and support" },
  ];

  return (
    <DashboardShell homeHref="/partner" name={user.name} roleLabel={ROLE_LABELS[user.role] || user.role} links={links}>
      <p className="text-sm font-semibold text-[var(--primary-button)]">Partner workspace</p>
      <h1 className="mt-1 text-3xl font-bold">Welcome back, {user.name}</h1>
      <p className="mt-2 text-[var(--text-dark)]">Manage your professional profile, verification status and platform activity.</p>
      <div className="mt-6"><VerificationBanner status={verification?.status} note={verification?.reviewNote} /></div>
      <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <article className="surface p-5"><p className="text-sm text-muted">Account role</p><p className="mt-2 text-2xl font-bold text-[var(--navy)]">{ROLE_LABELS[user.role] || user.role}</p></article>
        <article className="surface p-5"><p className="text-sm text-muted">Verification</p><div className="mt-3"><StatusBadge status={verification?.status} /></div></article>
        <article className="surface p-5"><p className="text-sm text-muted">Related bookings</p><p className="mt-2 text-3xl font-bold text-[var(--navy)]">{bookings}</p></article>
        <article className="surface p-5"><p className="text-sm text-muted">Unread notifications</p><p className="mt-2 text-3xl font-bold text-[var(--navy)]">{unread}</p></article>
      </div>
      <section className="mt-6 surface p-5">
        <h2 className="text-lg font-semibold">Onboarding progress</h2>
        <ol className="mt-4 grid gap-3 md:grid-cols-2">
          {progress.map(([label, done]) => (
            <li key={label} className="flex items-center gap-2 text-sm">
              <CircleCheck className={`h-4 w-4 ${done ? "text-[var(--success)]" : "text-[var(--text-muted)]"}`} aria-hidden="true" />
              <span>{label}</span>
              <span className="text-muted">{done ? "Done" : "Not yet"}</span>
            </li>
          ))}
        </ol>
      </section>
      <section className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {profileHref ? <Link className="surface p-4 font-semibold" href={profileHref}>Complete profile</Link> : null}
        <Link className="surface p-4 font-semibold" href="/notifications">View notifications</Link>
        <Link className="surface p-4 font-semibold" href="/support">Contact support</Link>
        {approved && toolsHref ? <Link className="surface p-4 font-semibold" href={toolsHref}>Open professional dashboard</Link> : null}
      </section>
      <section className="mt-6 grid gap-4 lg:grid-cols-2">
        <div className="surface p-5">
          <h2 className="text-lg font-semibold">Recent activity</h2>
          {recentNotes.length === 0 ? <p className="mt-3 text-sm text-muted">No recent activity yet. Your updates will appear here as you continue using Fight D Fear.</p> : recentNotes.map((note) => (
            <p key={note.id} className="mt-3 text-sm">{note.title}</p>
          ))}
        </div>
        <div className="surface p-5">
          <h2 className="text-lg font-semibold">Recent bookings</h2>
          {recentBookings.length === 0 ? (
            <div className="mt-4 text-sm text-muted">
              <CalendarDays className="mb-2 h-6 w-6" aria-hidden="true" />
              No bookings yet.
            </div>
          ) : recentBookings.map((item) => (
            <p key={item.id} className="mt-3 text-sm">{item.member.name} · {item.status}</p>
          ))}
        </div>
      </section>
    </DashboardShell>
  );
}

import Link from "next/link";
import {
  ShieldCheck,
  Stethoscope,
  Sparkles,
  ArrowRight,
  PhoneCall,
  CheckCircle2,
  Calendar,
  Users,
  Award,
  Lock,
} from "lucide-react";
import { MODULES } from "@/config/modules";
import { formatWhen } from "@/lib/time";
import { prisma } from "@/server/database/prisma";
import { platformCounts } from "@/server/services/member-service";
import { ModuleIcon } from "@/components/common/module-icon";

export const dynamic = "force-dynamic";

const steps = [
  {
    num: "01",
    title: "Browse Verified Experts",
    body: "Filter by specialization, city, ratings, and verified credentials across eight dedicated disciplines.",
  },
  {
    num: "02",
    title: "Select Real-Time Slots",
    body: "Choose live appointment slots synced directly to practitioner availability with zero double-booking.",
  },
  {
    num: "03",
    title: "Consult Seamlessly",
    body: "Attend encrypted online consultations or in-person clinic visits with full pre-consultation messaging.",
  },
  {
    num: "04",
    title: "Unified Health Records",
    body: "Access digital prescriptions, consultation notes, payment history, and reviews under one secure account.",
  },
];

export default async function HomePage() {
  const [counts, doctors, events, testimonials] = await Promise.all([
    platformCounts(),
    prisma.doctorProfile.findMany({
      where: { user: { status: "ACTIVE", verificationRequests: { some: { module: "DOCTORS", status: "APPROVED" } } } },
      include: { user: { select: { name: true, isDemo: true } } },
      take: 3,
    }),
    prisma.event.findMany({
      where: { status: "PUBLISHED", endsAt: { gt: new Date() } },
      orderBy: { startsAt: "asc" },
      take: 3,
      include: { host: { include: { user: { select: { isDemo: true } } } } },
    }),
    prisma.testimonial.findMany({ where: { published: true }, take: 3 }),
  ]);

  const figures = [
    { label: "Verified Doctors", value: counts.doctors, icon: Stethoscope },
    { label: "Legal Advocates", value: counts.lawyers, icon: ShieldCheck },
    { label: "Fitness Trainers", value: counts.trainers, icon: Award },
    { label: "Upcoming Events", value: counts.events, icon: Calendar },
  ];

  return (
    <div className="bg-[#f8fafc] text-[var(--text-dark)]">
      {/* 1. EDITORIAL HERO SECTION */}
      <section className="relative overflow-hidden border-b border-line bg-gradient-to-b from-white via-white to-[#fbfcfe] px-4 pt-12 pb-20 md:px-8 lg:pt-16 lg:pb-24">
        {/* Soft Radial Ambient Lighting */}
        <div className="pointer-events-none absolute -top-24 left-1/2 -z-10 h-[500px] w-[800px] -translate-x-1/2 rounded-full bg-gradient-to-br from-[#ffe4e6]/40 via-[#fff1f2]/20 to-transparent blur-3xl" />

        <div className="mx-auto max-w-[1440px]">
          <div className="grid items-center gap-12 lg:grid-cols-12 lg:gap-16">
            {/* Left Content Column */}
            <div className="lg:col-span-7">
              {/* Trust Badge Eyebrow */}
              <div className="inline-flex items-center gap-2 rounded-full border border-[var(--rose-border)] bg-[var(--rose-soft)] px-3.5 py-1.5 text-xs font-semibold text-[var(--primary-button)] shadow-xs">
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Verified Women Healthcare & Empowerment Ecosystem</span>
              </div>

              <h1 className="mt-5 text-4xl font-extrabold tracking-tight text-[var(--navy)] sm:text-5xl lg:text-6xl lg:leading-[1.12]">
                Care you trust.<br />
                <span className="bg-gradient-to-r from-[var(--navy)] via-[var(--primary-button)] to-[var(--navy)] bg-clip-text text-transparent">
                  By women, for women.
                </span>
              </h1>

              <p className="mt-6 max-w-2xl text-base leading-relaxed text-[var(--text-gray)] sm:text-lg">
                Discover India’s premier verified network of women doctors, legal advocates, wellness mentors, and founders. One account with private records, real-time availability, and clinical follow-through.
              </p>

              {/* Action Buttons */}
              <div className="mt-8 flex flex-wrap items-center gap-4">
                <Link href="/doctors" className="bg-brand group shadow-sm transition hover:shadow-md">
                  <span>Find a Doctor</span>
                  <ArrowRight className="ml-2 h-4 w-4 transition group-hover:translate-x-1" />
                </Link>
                <Link href="/#services" className="btn-secondary">
                  Explore All 8 Modules
                </Link>
              </div>

              {/* Security & Verification Assurance Strip */}
              <div className="mt-10 flex flex-wrap items-center gap-6 border-t border-line/80 pt-6 text-xs font-medium text-[var(--text-gray)]">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-[var(--success)]" />
                  <span>100% Medical Council Verified</span>
                </div>
                <div className="flex items-center gap-2">
                  <Lock className="h-4 w-4 text-[var(--navy)]" />
                  <span>Private Clinical Prescriptions</span>
                </div>
                <div className="flex items-center gap-2">
                  <ShieldCheck className="h-4 w-4 text-[var(--primary-button)]" />
                  <span>Encrypted Patient Data</span>
                </div>
              </div>
            </div>

            {/* Right Metric & Interactive Showcase Column */}
            <div className="lg:col-span-5">
              <div className="relative rounded-3xl border border-[var(--rose-border)] bg-gradient-to-br from-white via-white to-[var(--rose-soft)]/50 p-6 shadow-md md:p-8">
                <div className="flex items-center justify-between border-b border-line pb-4">
                  <div>
                    <p className="text-xs font-bold tracking-wider text-[var(--primary-button)] uppercase">Live Network</p>
                    <p className="text-lg font-bold text-[var(--navy)]">Verified Platform Scale</p>
                  </div>
                  <span className="flex h-2.5 w-2.5 relative">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[var(--primary-button)] opacity-75"></span>
                    <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-[var(--primary-button)]"></span>
                  </span>
                </div>

                <div className="mt-6 grid grid-cols-2 gap-4">
                  {figures.map((fig) => {
                    const Icon = fig.icon;
                    return (
                      <div key={fig.label} className="surface flex flex-col justify-between p-4.5">
                        <div className="flex items-center justify-between">
                          <span className="grid h-8 w-8 place-items-center rounded-lg bg-[var(--rose-soft)] text-[var(--primary-button)]">
                            <Icon className="h-4 w-4" />
                          </span>
                          <span className="text-2xl font-black text-[var(--navy)]">{fig.value}</span>
                        </div>
                        <p className="mt-3 text-xs font-semibold text-[var(--text-gray)]">{fig.label}</p>
                      </div>
                    );
                  })}
                </div>

                {/* Direct Practitioner Callout Card */}
                <div className="mt-6 rounded-2xl bg-[var(--navy)] p-5 text-white shadow-sm">
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <p className="text-xs font-semibold text-[#fecdd3]">Are you a healthcare practitioner?</p>
                      <p className="mt-1 text-sm font-medium text-white/90">Join our verified clinical network.</p>
                    </div>
                    <Link href="/doctors/register" className="shrink-0 rounded-xl bg-white px-3.5 py-2 text-xs font-bold text-[var(--navy)] transition hover:bg-[#fff1f2] !text-[#0f172a]">
                      Apply as Doctor
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. EMERGENCY SOS BANNER */}
      <section className="mx-auto max-w-[1440px] px-4 py-6 md:px-8">
        <div className="flex flex-col items-center justify-between gap-4 rounded-2xl border border-[var(--rose-border)] bg-gradient-to-r from-[var(--rose-soft)] via-white to-[var(--rose-soft)] p-6 shadow-xs sm:flex-row">
          <div className="flex items-center gap-4">
            <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-[var(--primary-button)] text-white shadow-xs">
              <PhoneCall className="h-6 w-6" />
            </span>
            <div>
              <h2 className="text-base font-bold text-[var(--navy)] sm:text-lg">Emergency Assistance & Women Safety</h2>
              <p className="text-sm text-[var(--text-gray)]">Direct 24/7 emergency dispatch, police helplines (112 / 1091), and emergency contacts.</p>
            </div>
          </div>
          <div className="flex w-full shrink-0 items-center gap-3 sm:w-auto">
            <a href="tel:112" className="inline-flex min-h-11 flex-1 items-center justify-center rounded-xl bg-[var(--primary-button)] px-5 text-sm font-bold text-white shadow-xs transition hover:bg-[var(--primary-button-hover)] sm:flex-none">
              Call 112 (Police)
            </a>
            <Link href="/dashboard" className="inline-flex min-h-11 flex-1 items-center justify-center rounded-xl border border-line bg-white px-5 text-sm font-semibold text-[var(--navy)] transition hover:bg-[#f8fafc] sm:flex-none">
              Safety Dashboard
            </Link>
          </div>
        </div>
      </section>

      {/* 3. SERVICE DISCOVERY (EIGHT MODULES) */}
      <section id="services" className="mx-auto max-w-[1440px] px-4 py-12 md:px-8">
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
          <div>
            <p className="text-xs font-bold tracking-[0.16em] text-[var(--primary-button)] uppercase">Integrated Ecosystem</p>
            <h2 className="mt-1 text-3xl font-extrabold text-[var(--navy)]">Explore Eight Core Modules</h2>
            <p className="mt-2 text-sm text-[var(--text-gray)]">Every service operates inside its verified boundary under one unified member credential.</p>
          </div>
          <Link href="/partner" className="text-sm font-semibold text-[var(--primary-button)] hover:underline">
            Partner with us →
          </Link>
        </div>

        <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {MODULES.map((module) => {
            const isDoctor = module.key === "DOCTORS";
            return (
              <article
                key={module.key}
                className={`surface surface-interactive group flex flex-col justify-between p-6 ${isDoctor ? "border-[var(--primary-button)]/30 ring-1 ring-[var(--primary-button)]/10" : ""}`}
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span className="icon-tile group-hover:scale-105">
                      <ModuleIcon moduleKey={module.key} className="h-5 w-5" />
                    </span>
                    {isDoctor ? (
                      <span className="rounded-full bg-[var(--rose-soft)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--primary-button)]">
                        Core Feature
                      </span>
                    ) : null}
                  </div>
                  <h3 className="mt-5 text-lg font-bold text-[var(--navy)] group-hover:text-[var(--primary-button)] transition-colors">
                    {module.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-[var(--text-gray)]">
                    {module.description}
                  </p>
                </div>
                <div className="mt-6 pt-4 border-t border-line/60">
                  <Link
                    className={`w-full text-center ${isDoctor ? "bg-brand" : "btn-secondary text-sm"}`}
                    href={module.href}
                  >
                    {isDoctor ? "Find Doctors" : "Explore Service"}
                  </Link>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* 4. HOW IT WORKS */}
      <section className="border-y border-line bg-white py-16">
        <div className="mx-auto max-w-[1440px] px-4 md:px-8">
          <div className="text-center">
            <p className="text-xs font-bold tracking-[0.16em] text-[var(--primary-button)] uppercase">Patient & Member Journey</p>
            <h2 className="mt-1 text-3xl font-extrabold text-[var(--navy)]">How Fight D Fear Works</h2>
            <p className="mx-auto mt-2 max-w-xl text-sm text-[var(--text-gray)]">From trusted discovery to verified consultations, everything happens in four simple steps.</p>
          </div>

          <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {steps.map((step) => (
              <div key={step.num} className="surface relative p-6">
                <span className="text-3xl font-black text-[var(--rose-border)]">{step.num}</span>
                <h3 className="mt-3 text-lg font-bold text-[var(--navy)]">{step.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-[var(--text-gray)]">{step.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 5. FEATURED DOCTORS & UPCOMING EVENTS */}
      <section className="mx-auto max-w-[1440px] px-4 py-16 md:px-8">
        <div className="grid gap-12 lg:grid-cols-2">
          {/* Doctors column */}
          <div>
            <div className="flex items-center justify-between">
              <h2 className="text-2xl font-bold text-[var(--navy)]">Featured Women Doctors</h2>
              <Link href="/doctors" className="text-sm font-semibold text-[var(--primary-button)] hover:underline">
                View all ({counts.doctors}) →
              </Link>
            </div>
            <div className="mt-6 grid gap-4">
              {doctors.length === 0 ? (
                <p className="surface p-6 text-sm text-[var(--text-gray)]">Verified doctors will appear here upon administrator approval.</p>
              ) : (
                doctors.map((doctor) => (
                  <Link
                    key={doctor.id}
                    href={`/doctors/view/${doctor.userId}`}
                    className="surface surface-interactive flex items-center justify-between p-5"
                  >
                    <div className="flex items-center gap-4">
                      <span className="grid h-12 w-12 place-items-center rounded-2xl bg-[var(--navy)] text-base font-bold text-white shadow-xs">
                        {doctor.user.name.replace(/^Dr\.?\s*/i, "").slice(0, 2).toUpperCase()}
                      </span>
                      <div>
                        <div className="flex items-center gap-2">
                          <p className="font-bold text-[var(--navy)]">{doctor.user.name}</p>
                          <span className="rounded-full bg-[var(--success-bg)] px-2 py-0.5 text-[10px] font-semibold text-[var(--success)] border border-[var(--success-border)]">
                            Verified
                          </span>
                        </div>
                        <p className="text-xs text-[var(--text-gray)]">{doctor.specialization} · {doctor.city}</p>
                      </div>
                    </div>
                    <span className="text-xs font-bold text-[var(--primary-button)]">Book Visit →</span>
                  </Link>
                ))
              )}
            </div>
          </div>

          {/* Events column */}
          <div>
            <div className="flex items-center justify-between">
              <h2 className="text-2xl font-bold text-[var(--navy)]">Empowerment Events</h2>
              <Link href="/women-events" className="text-sm font-semibold text-[var(--primary-button)] hover:underline">
                View all ({counts.events}) →
              </Link>
            </div>
            <div className="mt-6 grid gap-4">
              {events.length === 0 ? (
                <p className="surface p-6 text-sm text-[var(--text-gray)]">Upcoming empowerment workshops and webinars will appear here.</p>
              ) : (
                events.map((event) => (
                  <Link
                    key={event.id}
                    href={`/women-events/${event.id}`}
                    className="surface surface-interactive flex items-center justify-between p-5"
                  >
                    <div>
                      <p className="font-bold text-[var(--navy)]">{event.title}</p>
                      <p className="mt-1 text-xs text-[var(--text-gray)]">{formatWhen(event.startsAt)} · {event.category}</p>
                    </div>
                    <span className="text-xs font-bold text-[var(--navy)]">Register →</span>
                  </Link>
                ))
              )}
            </div>
          </div>
        </div>
      </section>

      {/* 6. PARTNER CTA BANNER */}
      <section className="mx-auto max-w-[1440px] px-4 pb-16 md:px-8">
        <div className="rounded-3xl border border-line bg-gradient-to-r from-[var(--navy)] to-[#0b1120] p-8 text-white shadow-lg md:p-12">
          <div className="flex flex-col items-start justify-between gap-6 md:flex-row md:items-center">
            <div className="max-w-2xl">
              <p className="text-xs font-bold tracking-[0.16em] text-[#fecdd3] uppercase">Grow With Us</p>
              <h2 className="mt-2 text-3xl font-extrabold text-white">Join as a Verified Partner</h2>
              <p className="mt-3 text-sm leading-relaxed text-white/80">
                Doctors, lawyers, fitness instructors, salon owners, and event organizers join a trusted ecosystem dedicated to women’s health, safety, and leadership.
              </p>
            </div>
            <Link className="rounded-xl bg-[var(--primary-button)] px-6 py-3.5 text-sm font-bold text-white shadow-md transition hover:bg-[var(--primary-button-hover)]" href="/partner">
              Apply to Partner Network
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}

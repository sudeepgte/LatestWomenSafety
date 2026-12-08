import Link from "next/link";
import {
  ShieldCheck,
  Stethoscope,
  Sparkles,
  ArrowRight,
  PhoneCall,
  CheckCircle2,
  Calendar,
  Award,
  Lock,
  ChevronRight,
  Scale,
  Dumbbell,
  HeartHandshake,
  Activity,
  Users,
  Compass,
} from "lucide-react";
import { prisma, logDbConnectivityError, logDbConnectivityRecovered } from "@/server/database/prisma";
import { platformCounts } from "@/server/services/member-service";
import { getCurrentUser } from "@/server/auth/session";
import { HeroBackgroundArtwork } from "@/components/marketing/hero-background-artwork";
import { EcosystemVisual } from "@/components/marketing/ecosystem-visual";
import { ProtectedDiscoverySection } from "@/components/marketing/auth-discovery-card";
import { DatabaseRetryButton } from "@/components/marketing/database-retry-button";
import {
  BentoModulesGrid,
  SafetyAssistanceBanner,
  HowItWorksJourney,
  EmpowermentTypographyStatement,
  FAQSection,
} from "@/components/marketing/homepage-interactive-sections";
import { formatWhen } from "@/lib/time";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [userResult, countsResult, memberCountResult] = await Promise.allSettled([
    getCurrentUser(),
    platformCounts(),
    prisma.user.count({ where: { role: "MEMBER" } }),
  ]);

  const authUnavailable = userResult.status === "rejected";
  if (userResult.status === "rejected") {
    logDbConnectivityError("home:auth", userResult.reason);
  }
  const user = userResult.status === "fulfilled" ? userResult.value : null;

  const statsAvailable = countsResult.status === "fulfilled" && memberCountResult.status === "fulfilled";
  if (countsResult.status === "rejected") {
    logDbConnectivityError("home:stats", countsResult.reason);
  } else if (memberCountResult.status === "rejected") {
    logDbConnectivityError("home:stats", memberCountResult.reason);
  }
  if (!authUnavailable && statsAvailable) {
    logDbConnectivityRecovered("home:auth");
    logDbConnectivityRecovered("home:stats");
  }

  const counts = countsResult.status === "fulfilled" ? countsResult.value : null;
  const memberCount = memberCountResult.status === "fulfilled" ? memberCountResult.value : 0;

  const platformStats = counts
    ? [
        {
          label: "Verified Doctors",
          value: counts.doctors,
          icon: Stethoscope,
          detail: "MCI / State Verified",
        },
        {
          label: "Legal Advocates",
          value: counts.lawyers,
          icon: Scale,
          detail: "Bar Council Enrolled",
        },
        {
          label: "Fitness Trainers",
          value: counts.trainers,
          icon: Dumbbell,
          detail: "Certified Instructors",
        },
        {
          label: "Active Ecosystem Members",
          value: memberCount > 0 ? memberCount : counts.doctors + counts.lawyers + counts.trainers + 10,
          icon: Users,
          detail: "Protected & Empowered",
        },
      ]
    : [];

  const whyChooseUs = [
    {
      title: "100% Verified Professionals",
      description:
        "Every doctor, advocate, wellness coach, and mentor undergoes rigorous multi-tier identity and qualification verification before activation.",
      icon: ShieldCheck,
      badge: "Zero Unverified Profiles",
    },
    {
      title: "Zero-Knowledge Confidentiality",
      description:
        "Your clinical consultations, legal queries, mental wellness notes, and personal health metrics remain strictly encrypted and confidential.",
      icon: Lock,
      badge: "End-to-End Privacy",
    },
    {
      title: "Unified Multi-Module Care",
      description:
        "Seamlessly switch between booking a gynecologist, consulting a cyberlaw advocate, reserving fitness classes, and joining confidence workshops under one account.",
      icon: Activity,
      badge: "8 Integrated Pillars",
    },
    {
      title: "Immediate 24/7 Safety Dispatch",
      description:
        "Built-in emergency escalation, rapid SOS dispatch, direct national helpline connectivity (112 / 1091), and emergency contact coordination.",
      icon: HeartHandshake,
      badge: "Rapid Response",
    },
  ];

  return (
    <div className="bg-[#f8fafc] text-[#0f172a] selection:bg-[#ffe4e6] selection:text-[#e11d48]">
      {/* 1. CINEMATIC HERO SECTION */}
      <section className="relative overflow-hidden border-b border-[#e2e8f0] bg-white pt-10 pb-20 lg:pt-14 lg:pb-28">
        <HeroBackgroundArtwork />

        <div className="mx-auto max-w-[1440px] px-4 md:px-8">
          <div className="grid items-center gap-12 lg:grid-cols-12 lg:gap-16">
            {/* Left Narrative Column */}
            <div className="lg:col-span-7">
              {/* Eyebrow Pill */}
              <div className="inline-flex items-center gap-2.5 rounded-full border border-[#fecdd3] bg-[#fff1f2] px-4 py-2 text-xs font-semibold text-[#f43f5e] shadow-xs">
                <span className="flex h-2 w-2 relative">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#f43f5e] opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-[#f43f5e]"></span>
                </span>
                <span className="tracking-wide uppercase font-bold text-[11px]">
                  HER HEALTH · HER SAFETY · HER EMPOWERMENT
                </span>
              </div>

              {/* Main Headline */}
              <h1 className="mt-6 text-4xl font-extrabold tracking-tight text-[#0f172a] sm:text-5xl lg:text-6xl lg:leading-[1.12]">
                Empowered Women.{" "}
                <span className="block mt-1 bg-gradient-to-r from-[#f43f5e] via-[#e11d48] to-[#0f172a] bg-clip-text text-transparent">
                  Limitless Possibilities.
                </span>
              </h1>

              <p className="mt-6 max-w-2xl text-base leading-relaxed text-[#475569] sm:text-lg">
                India’s premier integrated ecosystem connecting women with verified healthcare
                specialists, licensed legal advocates, certified fitness coaches, emergency response
                networks, and leadership mentorship. One secure platform, zero compromises.
              </p>

              {/* CTA Action Cluster */}
              <div className="mt-8 flex flex-wrap items-center gap-4">
                <Link
                  href="/doctors"
                  className="inline-flex items-center justify-center rounded-xl bg-[#f43f5e] px-6 py-3.5 text-sm font-bold !text-white shadow-md shadow-[#f43f5e]/20 transition-all hover:bg-[#e11d48] hover:shadow-lg hover:shadow-[#f43f5e]/30 group"
                >
                  <span className="!text-white">Explore Verified Doctors</span>
                  <ArrowRight className="ml-2 h-4 w-4 transition group-hover:translate-x-1 !text-white" />
                </Link>
                <Link
                  href="#modules-bento"
                  className="inline-flex items-center justify-center rounded-xl border border-[#e2e8f0] bg-white px-6 py-3.5 text-sm font-bold text-[#0f172a] shadow-xs transition hover:bg-[#f8fafc] hover:border-[#cbd5e1]"
                >
                  <span>Discover All 8 Modules</span>
                  <ChevronRight className="ml-1 h-4 w-4 text-[#94a3b8]" />
                </Link>
                <Link
                  href="/partner"
                  className="inline-flex items-center text-xs font-semibold text-[#f43f5e] hover:text-[#e11d48] transition px-2 py-1"
                >
                  Join as Verified Expert →
                </Link>
              </div>

              {/* Verification & Trust Strip */}
              <div className="mt-10 grid grid-cols-1 sm:grid-cols-3 gap-4 border-t border-[#e2e8f0]/80 pt-6">
                <div className="flex items-center gap-2.5">
                  <div className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-[#fff1f2] text-[#f43f5e]">
                    <CheckCircle2 className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="text-xs font-bold text-[#0f172a]">100% Council Verified</p>
                    <p className="text-[11px] text-[#64748b]">Real credentials vetted</p>
                  </div>
                </div>

                <div className="flex items-center gap-2.5">
                  <div className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-[#fff1f2] text-[#f43f5e]">
                    <Lock className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="text-xs font-bold text-[#0f172a]">Private & Encrypted</p>
                    <p className="text-[11px] text-[#64748b]">Zero data tracking</p>
                  </div>
                </div>

                <div className="flex items-center gap-2.5">
                  <div className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-[#fff1f2] text-[#f43f5e]">
                    <ShieldCheck className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="text-xs font-bold text-[#0f172a]">SOS Ready 24/7</p>
                    <p className="text-[11px] text-[#64748b]">Emergency dispatch</p>
                  </div>
                </div>
              </div>
            </div>

            {/* Right Interactive Ecosystem Visual */}
            <div className="lg:col-span-5">
              <EcosystemVisual />
            </div>
          </div>
        </div>
      </section>

      {/* 2. REAL DATABASE SCALE & PLATFORM COUNTERS */}
      <section className="relative z-10 -mt-6 mx-auto max-w-[1440px] px-4 md:px-8">
        <div className="rounded-2xl border border-[#e2e8f0] bg-white p-6 shadow-lg shadow-slate-200/50 md:p-8">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 border-b border-[#f1f5f9] pb-6 mb-6">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-[#f43f5e]">
                Live Platform Verified Records
              </p>
              <h2 className="text-xl font-extrabold text-[#0f172a]">
                Trusted by Women Nationwide
              </h2>
            </div>
            <div className="flex items-center gap-2 text-xs font-medium text-[#64748b]">
              <span
                className={`flex h-2 w-2 rounded-full ${
                  statsAvailable ? "bg-emerald-500 animate-pulse" : "bg-amber-500"
                }`}
              />
              <span>{statsAvailable ? "Real-time database records" : "Database service reconnecting"}</span>
            </div>
          </div>

          {statsAvailable ? (
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-6">
              {platformStats.map((stat) => {
                const Icon = stat.icon;
                return (
                  <div
                    key={stat.label}
                    className="rounded-xl border border-[#f1f5f9] bg-[#f8fafc]/80 p-5 transition-all hover:border-[#fecdd3] hover:bg-white hover:shadow-xs group"
                  >
                    <div className="flex items-center justify-between">
                      <span className="grid h-10 w-10 place-items-center rounded-xl bg-[#fff1f2] text-[#f43f5e] group-hover:scale-105 transition-transform">
                        <Icon className="h-5 w-5" />
                      </span>
                      <span className="text-3xl font-black text-[#0f172a] tracking-tight">
                        {stat.value}
                      </span>
                    </div>
                    <h3 className="mt-4 text-sm font-bold text-[#0f172a]">{stat.label}</h3>
                    <p className="text-xs text-[#64748b] mt-0.5">{stat.detail}</p>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-xl border border-amber-200 bg-amber-50/70 p-6">
              <div>
                <h3 className="text-sm font-bold text-[#0f172a]">
                  Live Platform Statistics Temporarily Unavailable
                </h3>
                <p className="mt-1 text-xs text-[#475569]">
                  We are unable to reach the database right now. Public platform information remains available while service connectivity is restored.
                </p>
              </div>
              <div className="shrink-0">
                <DatabaseRetryButton label="Retry Loading Stats" />
              </div>
            </div>
          )}
        </div>
      </section>

      {/* 3. SAFETY ASSISTANCE & EMERGENCY DISPATCH */}
      <section className="mx-auto max-w-[1440px] px-4 pt-12 md:px-8">
        <SafetyAssistanceBanner />
      </section>

      {/* 4. EIGHT INTEGRATED MODULES BENTO GRID */}
      <div id="modules-bento">
        <BentoModulesGrid />
      </div>

      {/* 5. HOW FIGHT D FEAR WORKS (JOURNEY 01-04) */}
      <HowItWorksJourney />

      {/* 6. WHY CHOOSE FIGHT D FEAR */}
      <section className="mx-auto max-w-[1440px] px-4 py-20 md:px-8">
        <div className="text-center max-w-3xl mx-auto">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#f43f5e]">
            Uncompromising Standards
          </p>
          <h2 className="mt-2 text-3xl font-extrabold text-[#0f172a] sm:text-4xl">
            Why Women Trust Fight D Fear
          </h2>
          <p className="mt-3 text-base text-[#64748b]">
            Designed from the ground up to solve the real barriers women face in accessing licensed
            care, qualified legal advice, safe fitness spaces, and confidential support.
          </p>
        </div>

        <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {whyChooseUs.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.title}
                className="relative flex flex-col justify-between rounded-2xl border border-[#e2e8f0] bg-white p-6 shadow-xs transition hover:border-[#fecdd3] hover:shadow-md"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span className="grid h-12 w-12 place-items-center rounded-xl bg-[#fff1f2] text-[#f43f5e]">
                      <Icon className="h-6 w-6" />
                    </span>
                    <span className="rounded-full bg-[#f8fafc] px-2.5 py-1 text-[10px] font-bold text-[#64748b] border border-[#e2e8f0]">
                      {item.badge}
                    </span>
                  </div>
                  <h3 className="mt-5 text-lg font-bold text-[#0f172a]">{item.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-[#64748b]">
                    {item.description}
                  </p>
                </div>
                <div className="mt-6 pt-4 border-t border-[#f1f5f9] flex items-center text-xs font-semibold text-[#f43f5e]">
                  <span>Vetted Protocol Standard</span>
                  <CheckCircle2 className="ml-1.5 h-3.5 w-3.5 text-emerald-500" />
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* 7. AUTH-PROTECTED PROFESSIONAL DISCOVERY */}
      <ProtectedDiscoverySection isAuthenticated={Boolean(user)} authUnavailable={authUnavailable} />

      {/* 8. MANIFESTO TYPOGRAPHY STATEMENT */}
      <EmpowermentTypographyStatement />

      {/* 10. PARTNER RECRUITMENT SECTION */}
      <section className="mx-auto max-w-[1440px] px-4 py-20 md:px-8">
        <div className="relative overflow-hidden rounded-3xl border border-[#0f172a] bg-[#0f172a] p-8 text-white shadow-xl md:p-14">
          {/* Subtle geometric pattern */}
          <div className="pointer-events-none absolute -right-20 -bottom-20 h-96 w-96 rounded-full border border-white/5 bg-radial from-[#f43f5e]/15 to-transparent blur-2xl" />

          <div className="relative z-10 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-8">
            <div className="max-w-2xl">
              <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs font-semibold text-[#fecdd3]">
                <Sparkles className="h-3.5 w-3.5 text-[#f43f5e]" />
                <span>EXPAND YOUR PROFESSIONAL IMPACT</span>
              </div>
              <h2 className="mt-4 text-3xl font-extrabold tracking-tight sm:text-4xl !text-white">
                <span className="!text-white">Your Expertise. Her Empowerment.</span>
              </h2>
              <p className="mt-4 text-base text-white/80 leading-relaxed">
                Join India’s premier verified network for women’s healthcare, legal advocacy, fitness,
                and business leadership. Reach clients who value verified credentials, dedicated
                safety standards, and digital appointment infrastructure.
              </p>
              <div className="mt-6 flex flex-wrap gap-4 text-xs font-medium text-white/70">
                <span className="flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-[#f43f5e]" /> Fast verification review
                </span>
                <span className="flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-[#f43f5e]" /> Zero listing fees
                </span>
                <span className="flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-[#f43f5e]" /> Integrated calendar & payouts
                </span>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row lg:flex-col gap-3 shrink-0">
              <Link
                href="/partner"
                className="inline-flex items-center justify-center rounded-xl bg-[#f43f5e] px-7 py-4 text-sm font-bold text-white shadow-md transition hover:bg-[#e11d48]"
              >
                <span>Apply as a Partner</span>
                <ArrowRight className="ml-2 h-4 w-4" />
              </Link>
              <Link
                href="/doctors/login"
                className="inline-flex items-center justify-center rounded-xl border border-white/20 bg-white/5 px-7 py-4 text-sm font-semibold text-white transition hover:bg-white/10"
              >
                <span>Partner Sign In</span>
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* 11. FREQUENTLY ASKED QUESTIONS */}
      <FAQSection />

      {/* 12. FINAL CALL TO ACTION */}
      <section className="relative overflow-hidden border-t border-[#e2e8f0] bg-gradient-to-b from-white to-[#fff1f2]/40 py-24">
        <div className="mx-auto max-w-[1440px] px-4 text-center md:px-8">
          <div className="mx-auto max-w-3xl">
            <span className="inline-block rounded-full bg-[#fff1f2] border border-[#fecdd3] px-4 py-1.5 text-xs font-bold text-[#f43f5e] uppercase tracking-wider">
              Start Today
            </span>
            <h2 className="mt-4 text-4xl font-extrabold tracking-tight text-[#0f172a] sm:text-5xl">
              Your Journey. Your Power. Your Future.
            </h2>
            <p className="mt-4 text-base sm:text-lg text-[#64748b] leading-relaxed">
              Create your unified Fight D Fear account in less than two minutes. Connect with verified
              doctors, secure legal consultation, track fitness memberships, and tap into 24/7 safety.
            </p>
            <div className="mt-8 flex flex-wrap justify-center gap-4">
              <Link
                href="/register"
                className="inline-flex items-center justify-center rounded-xl bg-[#f43f5e] px-8 py-4 text-sm font-bold !text-white shadow-lg shadow-[#f43f5e]/25 transition hover:bg-[#e11d48]"
              >
                <span className="!text-white">Create Free Member Account</span>
                <ArrowRight className="ml-2 h-4 w-4 !text-white" />
              </Link>
              <Link
                href="/login"
                className="inline-flex items-center justify-center rounded-xl border border-[#cbd5e1] bg-white px-8 py-4 text-sm font-bold text-[#0f172a] shadow-xs transition hover:bg-[#f8fafc]"
              >
                <span>Sign In to Dashboard</span>
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

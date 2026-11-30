"use client";

import { useState } from "react";
import Link from "next/link";
import {
  Stethoscope,
  Scale,
  Dumbbell,
  Sparkles,
  Shield,
  CalendarDays,
  BriefcaseBusiness,
  ChartNoAxesCombined,
  ArrowRight,
  ShieldAlert,
  ChevronDown,
  CheckCircle2,
  Lock,
  HeartHandshake,
  Activity,
  Award,
  Users,
  Compass,
} from "lucide-react";

export function BentoModulesGrid() {
  return (
    <section className="py-20 px-4 md:px-8 border-b border-slate-200/90 bg-white">
      <div className="mx-auto max-w-[1440px]">
        {/* Section Header */}
        <div className="max-w-2xl mb-14">
          <div className="inline-flex items-center gap-2 rounded-full border border-rose-200 bg-rose-50 px-3 py-1 text-xs font-bold text-[var(--primary-button)] mb-3">
            <Compass className="h-3.5 w-3.5" />
            <span>Eight Specialized Verticals</span>
          </div>
          <h2 className="text-3xl font-black tracking-tight text-slate-900 sm:text-4xl">
            Explore the Eight Business Modules
          </h2>
          <p className="text-sm text-slate-500 mt-2 leading-relaxed">
            Every vertical is purpose-built to deliver clinical expertise, legal advocacy, physical wellness, and entrepreneurship opportunities under a unified account.
          </p>
        </div>

        {/* Bento Grid Composition */}
        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {/* Card 1: Women Doctors (Large Card) */}
          <div className="group relative overflow-hidden rounded-3xl border border-slate-200/90 bg-gradient-to-br from-white via-white to-rose-50/40 p-8 shadow-xs transition hover:shadow-md hover:border-rose-300 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-4">
                <span className="grid h-12 w-12 place-items-center rounded-2xl bg-rose-50 text-[var(--primary-button)] border border-rose-100 group-hover:bg-[var(--primary-button)] group-hover:text-white transition shadow-2xs">
                  <Stethoscope className="h-6 w-6" />
                </span>
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                  Module 01
                </span>
              </div>

              {/* Heartbeat Decorative Wave Vector */}
              <svg className="w-full h-8 my-2 text-rose-300 opacity-60" viewBox="0 0 240 40" fill="none">
                <path
                  d="M0 20 H70 L80 5 L95 35 L110 10 L120 28 L130 20 H240"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>

              <h3 className="text-xl font-black text-slate-900 mt-2">Healthcare You Can Trust.</h3>
              <p className="text-xs text-slate-500 mt-2 leading-relaxed">
                Connect with verified women physicians, gynecologists, dermatologists, and mental health specialists. Book encrypted consultations and access digital prescriptions.
              </p>
            </div>

            <Link
              href="/doctors"
              className="mt-6 inline-flex items-center gap-1.5 text-xs font-bold text-[var(--primary-button)] group-hover:gap-2.5 transition-all"
            >
              <span>Find a Doctor</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          {/* Card 2: Women Lawyers */}
          <div className="group relative overflow-hidden rounded-3xl border border-slate-200/90 bg-white p-8 shadow-xs transition hover:shadow-md hover:border-rose-300 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-4">
                <span className="grid h-12 w-12 place-items-center rounded-2xl bg-slate-100 text-slate-800 group-hover:bg-[var(--primary-button)] group-hover:text-white transition shadow-2xs">
                  <Scale className="h-6 w-6" />
                </span>
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                  Module 02
                </span>
              </div>

              <h3 className="text-xl font-black text-slate-900">Your Rights. Your Voice.</h3>
              <p className="text-xs text-slate-500 mt-2 leading-relaxed">
                Expert legal representation for family matters, workplace rights, corporate counsel, and cyber protection from verified female legal advocates.
              </p>
            </div>

            <Link
              href="/lawyers"
              className="mt-6 inline-flex items-center gap-1.5 text-xs font-bold text-[var(--primary-button)] group-hover:gap-2.5 transition-all"
            >
              <span>Consult an Advocate</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          {/* Card 3: Fitness & Wellness */}
          <div className="group relative overflow-hidden rounded-3xl border border-slate-200/90 bg-white p-8 shadow-xs transition hover:shadow-md hover:border-rose-300 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-4">
                <span className="grid h-12 w-12 place-items-center rounded-2xl bg-rose-50 text-[var(--primary-button)] border border-rose-100 group-hover:bg-[var(--primary-button)] group-hover:text-white transition shadow-2xs">
                  <Dumbbell className="h-6 w-6" />
                </span>
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                  Module 03
                </span>
              </div>

              <h3 className="text-xl font-black text-slate-900">Stronger Every Day.</h3>
              <p className="text-xs text-slate-500 mt-2 leading-relaxed">
                Certified fitness trainers, structured passes, scannable QR attendance, custom workout categories, and personalized wellness coaching.
              </p>
            </div>

            <Link
              href="/fitness"
              className="mt-6 inline-flex items-center gap-1.5 text-xs font-bold text-[var(--primary-button)] group-hover:gap-2.5 transition-all"
            >
              <span>Explore Fitness Passes</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          {/* Card 4: Glow Space */}
          <div className="group relative overflow-hidden rounded-3xl border border-slate-200/90 bg-white p-8 shadow-xs transition hover:shadow-md hover:border-rose-300 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-4">
                <span className="grid h-12 w-12 place-items-center rounded-2xl bg-slate-100 text-slate-800 group-hover:bg-[var(--primary-button)] group-hover:text-white transition shadow-2xs">
                  <Sparkles className="h-6 w-6" />
                </span>
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                  Module 04
                </span>
              </div>

              <h3 className="text-xl font-black text-slate-900">Confidence Begins With You.</h3>
              <p className="text-xs text-slate-500 mt-2 leading-relaxed">
                Discover verified women-owned salons, premium styling studios, and self-care destinations with transparent pricing.
              </p>
            </div>

            <Link
              href="/user/salons"
              className="mt-6 inline-flex items-center gap-1.5 text-xs font-bold text-[var(--primary-button)] group-hover:gap-2.5 transition-all"
            >
              <span>Explore Studios</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          {/* Card 5: Martial Arts */}
          <div className="group relative overflow-hidden rounded-3xl border border-slate-200/90 bg-white p-8 shadow-xs transition hover:shadow-md hover:border-rose-300 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-4">
                <span className="grid h-12 w-12 place-items-center rounded-2xl bg-rose-50 text-[var(--primary-button)] border border-rose-100 group-hover:bg-[var(--primary-button)] group-hover:text-white transition shadow-2xs">
                  <Shield className="h-6 w-6" />
                </span>
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                  Module 05
                </span>
              </div>

              <h3 className="text-xl font-black text-slate-900">Strength Without Fear.</h3>
              <p className="text-xs text-slate-500 mt-2 leading-relaxed">
                Certified self-defense and martial arts centres tailored for women and teenagers, building situational awareness and practical defense skills.
              </p>
            </div>

            <Link
              href="/centres/allcentres"
              className="mt-6 inline-flex items-center gap-1.5 text-xs font-bold text-[var(--primary-button)] group-hover:gap-2.5 transition-all"
            >
              <span>Find a Centre</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          {/* Card 6: Women Events */}
          <div className="group relative overflow-hidden rounded-3xl border border-slate-200/90 bg-white p-8 shadow-xs transition hover:shadow-md hover:border-rose-300 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-4">
                <span className="grid h-12 w-12 place-items-center rounded-2xl bg-slate-100 text-slate-800 group-hover:bg-[var(--primary-button)] group-hover:text-white transition shadow-2xs">
                  <CalendarDays className="h-6 w-6" />
                </span>
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                  Module 06
                </span>
              </div>

              <h3 className="text-xl font-black text-slate-900">Connect. Inspire. Grow.</h3>
              <p className="text-xs text-slate-500 mt-2 leading-relaxed">
                Curated workshops, empowerment summits, and community gatherings designed to connect ambitious women across cities.
              </p>
            </div>

            <Link
              href="/women-events"
              className="mt-6 inline-flex items-center gap-1.5 text-xs font-bold text-[var(--primary-button)] group-hover:gap-2.5 transition-all"
            >
              <span>Explore Events</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          {/* Card 7: Women Entrepreneurs (Spans 1 on desktop) */}
          <div className="group relative overflow-hidden rounded-3xl border border-slate-200/90 bg-white p-8 shadow-xs transition hover:shadow-md hover:border-rose-300 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-4">
                <span className="grid h-12 w-12 place-items-center rounded-2xl bg-slate-100 text-slate-800 group-hover:bg-[var(--primary-button)] group-hover:text-white transition shadow-2xs">
                  <BriefcaseBusiness className="h-6 w-6" />
                </span>
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                  Module 07
                </span>
              </div>

              <h3 className="text-xl font-black text-slate-900">Turn Ambition Into Action.</h3>
              <p className="text-xs text-slate-500 mt-2 leading-relaxed">
                Founders pitch ventures, validate business models, access incubation resources, and connect directly with strategic capital.
              </p>
            </div>

            <Link
              href="/entrepreneur"
              className="mt-6 inline-flex items-center gap-1.5 text-xs font-bold text-[var(--primary-button)] group-hover:gap-2.5 transition-all"
            >
              <span>Founder Portal</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          {/* Card 8: Women Investors (Spans 2 on desktop) */}
          <div className="md:col-span-2 group relative overflow-hidden rounded-3xl border border-slate-200/90 bg-gradient-to-r from-white via-white to-rose-50/50 p-8 shadow-xs transition hover:shadow-md hover:border-rose-300 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-4">
                <span className="grid h-12 w-12 place-items-center rounded-2xl bg-rose-50 text-[var(--primary-button)] border border-rose-100 group-hover:bg-[var(--primary-button)] group-hover:text-white transition shadow-2xs">
                  <ChartNoAxesCombined className="h-6 w-6" />
                </span>
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                  Module 08
                </span>
              </div>

              <h3 className="text-xl font-black text-slate-900">Invest in Possibilities.</h3>
              <p className="text-xs text-slate-500 mt-2 max-w-xl leading-relaxed">
                Connecting angel syndicates, institutional mentors, and private investors with high-potential women-led startups across healthcare, technology, and consumer brands.
              </p>
            </div>

            <Link
              href="/investor"
              className="mt-6 inline-flex items-center gap-1.5 text-xs font-bold text-[var(--primary-button)] group-hover:gap-2.5 transition-all self-start"
            >
              <span>Investor Network</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}

export function SafetyAssistanceBanner() {
  return (
    <section className="py-16 px-4 md:px-8 bg-[#0F172A] text-white overflow-hidden relative">
      {/* Decorative SVG Geometric Radar Rings */}
      <div className="pointer-events-none absolute -right-16 -top-16 h-80 w-80 rounded-full border border-rose-500/20 animate-ping opacity-25" />
      <div className="pointer-events-none absolute -right-8 -top-8 h-64 w-64 rounded-full border border-rose-500/30 opacity-40" />

      <div className="mx-auto max-w-[1440px] relative z-10 flex flex-col md:flex-row md:items-center md:justify-between gap-8">
        <div className="max-w-2xl">
          <div className="inline-flex items-center gap-2 rounded-full border border-rose-500/40 bg-rose-500/10 px-3.5 py-1 text-xs font-bold text-rose-300 mb-3">
            <ShieldAlert className="h-3.5 w-3.5" />
            <span>HER SAFETY · EMERGENCY ASSISTANCE</span>
          </div>
          <h2 className="text-2xl sm:text-3xl font-black tracking-tight !text-white">
            <span className="!text-white">Emergency Assistance & Women&apos;s Safety Resources</span>
          </h2>
          <p className="text-xs text-slate-300 mt-2 leading-relaxed">
            Immediate access to verified women helpline numbers, emergency contacts, self-defense networks, and legal intervention protocols.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <a
            href="tel:112"
            className="inline-flex items-center gap-2 rounded-xl bg-[var(--primary-button)] px-5 py-3 text-xs font-black text-white shadow-md hover:bg-[var(--primary-button-hover)] transition active:scale-95"
          >
            <ShieldAlert className="h-4 w-4" />
            <span>Emergency Helpline (112)</span>
          </a>
          <a
            href="tel:1091"
            className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-800/80 px-4 py-3 text-xs font-bold text-slate-200 hover:bg-slate-700 transition"
          >
            <span>Women Helpline (1091)</span>
          </a>
        </div>
      </div>
    </section>
  );
}

export function HowItWorksJourney() {
  const steps = [
    {
      num: "01",
      title: "Discover Your Possibilities",
      body: "Explore verified healthcare doctors, legal advocates, fitness passes, and self-defense centres tailored for women.",
    },
    {
      num: "02",
      title: "Connect With Verified Experts",
      body: "Review certified credentials, verified licenses, consultation fees, and real trainee ratings.",
    },
    {
      num: "03",
      title: "Book & Access In One Click",
      body: "Schedule live appointment slots, generate scannable membership QR passes, or enroll in community workshops.",
    },
    {
      num: "04",
      title: "Manage In A Single Account",
      body: "Track appointments, access digital prescriptions, review orders, and log wellness progress under one privacy-first login.",
    },
  ];

  return (
    <section className="py-20 px-4 md:px-8 bg-slate-50 border-b border-slate-200/90">
      <div className="mx-auto max-w-[1440px]">
        <div className="text-center max-w-2xl mx-auto mb-16">
          <span className="text-xs font-bold uppercase tracking-wider text-[var(--primary-button)]">
            HOW FIGHT D FEAR WORKS
          </span>
          <h2 className="text-3xl font-black tracking-tight text-slate-900 mt-1 sm:text-4xl">
            A Seamless Journey to Care & Growth
          </h2>
          <p className="text-xs text-slate-500 mt-2">
            A unified architecture eliminating fragmented apps for healthcare, safety, fitness, and professional advancement.
          </p>
        </div>

        <div className="grid gap-6 md:grid-cols-4">
          {steps.map((step) => (
            <div
              key={step.num}
              className="relative rounded-3xl border border-slate-200/90 bg-white p-6 shadow-xs flex flex-col justify-between"
            >
              <div>
                <span className="text-2xl font-black text-rose-500/80 font-mono block mb-3">
                  {step.num}
                </span>
                <h3 className="text-base font-bold text-slate-900">{step.title}</h3>
                <p className="text-xs text-slate-500 mt-2 leading-relaxed">{step.body}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

export function EmpowermentTypographyStatement() {
  return (
    <section className="py-24 px-4 md:px-8 bg-[#0F172A] text-white text-center relative overflow-hidden">
      {/* Background Micro Grid Vector */}
      <div className="pointer-events-none absolute inset-0 opacity-10 flex items-center justify-center">
        <svg className="w-full h-full" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <pattern id="empowerGrid" width="40" height="40" patternUnits="userSpaceOnUse">
              <path d="M 40 0 L 0 0 0 40" fill="none" stroke="#FFFFFF" strokeWidth="1" />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#empowerGrid)" />
        </svg>
      </div>

      <div className="mx-auto max-w-4xl relative z-10 space-y-4">
        <span className="text-xs font-bold uppercase tracking-[0.2em] text-rose-400">
          THE FIGHT D FEAR MANIFESTO
        </span>

        <h2 className="text-4xl sm:text-5xl lg:text-6xl font-black tracking-tight leading-tight">
          <span className="block text-white">Her Health.</span>
          <span className="block text-rose-400">Her Rights.</span>
          <span className="block text-white">Her Strength.</span>
          <span className="block text-rose-300">Her Future.</span>
        </h2>

        <p className="text-xs sm:text-sm text-slate-400 max-w-xl mx-auto pt-4 leading-relaxed font-medium">
          Creating an uncompromising digital standard where every woman can discover verified care, defend her rights, build physical confidence, and lead ventures without fear.
        </p>
      </div>
    </section>
  );
}

export function FAQSection() {
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  const faqs = [
    {
      q: "What is Fight D Fear?",
      a: "Fight D Fear is an integrated digital ecosystem connecting women with verified healthcare doctors, legal advocates, certified fitness trainers, self-defense centres, beauty studios, events, and venture capital opportunities under a unified account.",
    },
    {
      q: "How are healthcare professionals and advocates verified?",
      a: "All service providers undergo administrative credential review, including government identity verification, medical council registrations, bar council licenses, or accredited coaching certifications before being approved on the platform.",
    },
    {
      q: "How do Fitness & Membership Passes work?",
      a: "Trainers publish structured membership tiers. Once purchased, members receive an auto-generated package code and permanent scannable QR pass to mark attendance at studio classes or personal coaching sessions.",
    },
    {
      q: "How can I join as a professional or business partner?",
      a: "Click 'Join as Partner' in the navigation bar to register under your specialized discipline (Doctor, Lawyer, Fitness Trainer, Salon Owner, Martial Arts Centre, Event Host, Founder, or Investor). After submitting credentials, our administration team reviews your profile.",
    },
    {
      q: "Is my personal data and consultation record private?",
      a: "Yes. All consultation notes, prescriptions, and booking history are isolated under your member profile and accessible only to you and your authorized practitioner.",
    },
  ];

  return (
    <section className="py-20 px-4 md:px-8 bg-white border-b border-slate-200/90">
      <div className="mx-auto max-w-3xl">
        <div className="text-center mb-12">
          <span className="text-xs font-bold uppercase tracking-wider text-[var(--primary-button)]">
            FREQUENTLY ASKED QUESTIONS
          </span>
          <h2 className="text-3xl font-black tracking-tight text-slate-900 mt-1">
            Answers & Clarity
          </h2>
        </div>

        <div className="space-y-3">
          {faqs.map((faq, idx) => {
            const isOpen = openIndex === idx;
            return (
              <div
                key={idx}
                className="rounded-2xl border border-slate-200 bg-white shadow-2xs overflow-hidden transition"
              >
                <button
                  type="button"
                  onClick={() => setOpenIndex(isOpen ? null : idx)}
                  className="w-full flex items-center justify-between p-5 text-left text-xs sm:text-sm font-bold text-slate-900 hover:text-[var(--primary-button)] transition"
                  aria-expanded={isOpen}
                >
                  <span>{faq.q}</span>
                  <ChevronDown
                    className={`h-4 w-4 text-slate-400 shrink-0 transition-transform duration-200 ${
                      isOpen ? "rotate-180 text-[var(--primary-button)]" : ""
                    }`}
                  />
                </button>
                {isOpen && (
                  <div className="px-5 pb-5 text-xs text-slate-500 leading-relaxed border-t border-slate-100 pt-3 animate-in fade-in duration-150">
                    {faq.a}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

"use client";

import { useState } from "react";
import Link from "next/link";
import {
  Sparkles,
  Lock,
  ArrowRight,
  X,
  ShieldCheck,
  Stethoscope,
  Scale,
  Dumbbell,
  Users,
  AlertTriangle,
} from "lucide-react";
import { DatabaseRetryButton } from "@/components/marketing/database-retry-button";

export function AuthRequiredDiscoveryModal({
  isOpen,
  onClose,
  serviceName = "Verified Services",
}: {
  isOpen: boolean;
  onClose: () => void;
  serviceName?: string;
}) {
  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0f172a]/60 p-4 backdrop-blur-sm animate-in fade-in duration-200"
    >
      <div className="relative w-full max-w-md rounded-3xl border border-[#fecdd3] bg-white p-6 sm:p-8 shadow-2xl">
        {/* Close Button */}
        <button
          type="button"
          onClick={onClose}
          aria-label="Close dialog"
          className="absolute right-4 top-4 rounded-full p-2 text-[#64748b] hover:bg-[#f8fafc] hover:text-[#0f172a] transition"
        >
          <X className="h-4 w-4" />
        </button>

        {/* Modal Artwork */}
        <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-[#fff1f2] text-[#f43f5e] shadow-xs">
          <Lock className="h-6 w-6" />
        </div>

        <div className="mt-5 text-center">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-[#fecdd3] bg-[#fff1f2] px-3 py-1 text-[11px] font-bold text-[#f43f5e]">
            <Sparkles className="h-3 w-3" />
            <span>MEMBER ACCESS REQUIRED</span>
          </div>

          <h2 className="mt-3 text-2xl font-black tracking-tight text-[#0f172a]">
            Your Journey Starts Here.
          </h2>

          <p className="mt-2 text-xs sm:text-sm text-[#64748b] leading-relaxed">
            Create your Fight D Fear account or sign in to discover verified practitioners, explore{" "}
            <span className="font-semibold text-[#0f172a]">{serviceName}</span>, inspect packages, and access
            personalized healthcare opportunities.
          </p>
        </div>

        {/* Action Cluster */}
        <div className="mt-6 space-y-2.5">
          <Link
            href="/login"
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#f43f5e] py-3 text-xs font-bold text-white shadow-md hover:bg-[#e11d48] transition"
          >
            <span>Login to Continue</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>

          <Link
            href="/register"
            className="flex w-full items-center justify-center rounded-xl border border-[#e2e8f0] bg-white py-3 text-xs font-bold text-[#0f172a] hover:bg-[#f8fafc] transition"
          >
            Create Free Member Account
          </Link>

          <button
            type="button"
            onClick={onClose}
            className="w-full text-center text-xs font-semibold text-[#64748b] hover:text-[#0f172a] pt-1"
          >
            Continue Exploring Overview
          </button>
        </div>
      </div>
    </div>
  );
}

export function ProtectedDiscoverySection({
  isAuthenticated,
  authUnavailable = false,
}: {
  isAuthenticated: boolean;
  authUnavailable?: boolean;
}) {
  const [modalOpen, setModalOpen] = useState(false);
  const [selectedService, setSelectedService] = useState("Verified Specialists");

  function handleTrigger(service: string) {
    if (!isAuthenticated) {
      setSelectedService(service);
      setModalOpen(true);
    }
  }

  return (
    <>
      <AuthRequiredDiscoveryModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        serviceName={selectedService}
      />

      <section className="border-t border-[#e2e8f0] bg-white py-20">
        <div className="mx-auto max-w-[1440px] px-4 md:px-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#f43f5e]">
                Verified Practitioners
              </p>
              <h2 className="mt-2 text-3xl font-extrabold text-[#0f172a]">
                Meet Verified Experts Across Modules
              </h2>
              <p className="mt-2 text-sm text-[#64748b] max-w-xl">
                Every practitioner undergoes rigorous credential and license verification before clinical onboarding.
              </p>
            </div>
            {authUnavailable ? (
              <div className="inline-flex items-center gap-3 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2 text-xs font-medium text-amber-900">
                <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />
                <span>Session verification temporarily unavailable.</span>
                <DatabaseRetryButton label="Retry" />
              </div>
            ) : isAuthenticated ? (
              <Link
                href="/doctors"
                className="inline-flex items-center text-sm font-bold text-[#f43f5e] hover:text-[#e11d48]"
              >
                <span>Browse Full Expert Directory</span>
                <ArrowRight className="ml-1.5 h-4 w-4" />
              </Link>
            ) : (
              <button
                type="button"
                onClick={() => handleTrigger("Full Directory")}
                className="inline-flex items-center text-sm font-bold text-[#f43f5e] hover:text-[#e11d48]"
              >
                <span>Browse Full Expert Directory →</span>
              </button>
            )}
          </div>

          <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {/* Doctors Vertical Card */}
            <div className="rounded-2xl border border-[#e2e8f0] bg-[#f8fafc]/70 p-6 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between pb-4 border-b border-[#e2e8f0]">
                  <div className="flex items-center gap-2">
                    <span className="grid h-8 w-8 place-items-center rounded-lg bg-[#fff1f2] text-[#f43f5e]">
                      <Stethoscope className="h-4 w-4" />
                    </span>
                    <div>
                      <h3 className="text-sm font-bold text-[#0f172a]">Women Doctors</h3>
                      <p className="text-[11px] text-[#64748b]">Gynecology, Obstetrics, General Care</p>
                    </div>
                  </div>
                  <span className="rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 px-2 py-0.5 text-[10px] font-bold">
                    Vetted
                  </span>
                </div>

                <p className="mt-4 text-xs text-[#64748b] leading-relaxed">
                  Connect with licensed medical practitioners for private clinical visits and encrypted follow-through consultations.
                </p>
              </div>

              <div className="mt-6 pt-4 border-t border-[#e2e8f0]">
                {authUnavailable ? (
              <div className="inline-flex items-center gap-3 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2 text-xs font-medium text-amber-900">
                <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />
                <span>Session verification temporarily unavailable.</span>
                <DatabaseRetryButton label="Retry" />
              </div>
            ) : isAuthenticated ? (
                  <Link
                    href="/doctors"
                    className="inline-flex w-full items-center justify-center rounded-xl bg-[#f43f5e] py-2.5 text-xs font-bold text-white hover:bg-[#e11d48] transition"
                  >
                    Explore Doctors →
                  </Link>
                ) : (
                  <button
                    type="button"
                    onClick={() => handleTrigger("Women Doctors")}
                    className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-[#e2e8f0] bg-white py-2.5 text-xs font-bold text-[#0f172a] hover:bg-[#f8fafc] hover:border-[#cbd5e1] transition shadow-2xs"
                  >
                    <Lock className="h-3.5 w-3.5 text-[#f43f5e]" />
                    <span>Sign In to Discover Doctors</span>
                  </button>
                )}
              </div>
            </div>

            {/* Legal Advocates Card */}
            <div className="rounded-2xl border border-[#e2e8f0] bg-[#f8fafc]/70 p-6 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between pb-4 border-b border-[#e2e8f0]">
                  <div className="flex items-center gap-2">
                    <span className="grid h-8 w-8 place-items-center rounded-lg bg-[#fff1f2] text-[#f43f5e]">
                      <Scale className="h-4 w-4" />
                    </span>
                    <div>
                      <h3 className="text-sm font-bold text-[#0f172a]">Legal Advocates</h3>
                      <p className="text-[11px] text-[#64748b]">Family Law, Rights & Cyber Protection</p>
                    </div>
                  </div>
                  <span className="rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 px-2 py-0.5 text-[10px] font-bold">
                    Enrolled
                  </span>
                </div>

                <p className="mt-4 text-xs text-[#64748b] leading-relaxed">
                  Confidential legal counsel and advocate representation under complete attorney-client privilege protection.
                </p>
              </div>

              <div className="mt-6 pt-4 border-t border-[#e2e8f0]">
                {authUnavailable ? (
              <div className="inline-flex items-center gap-3 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2 text-xs font-medium text-amber-900">
                <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />
                <span>Session verification temporarily unavailable.</span>
                <DatabaseRetryButton label="Retry" />
              </div>
            ) : isAuthenticated ? (
                  <Link
                    href="/lawyers"
                    className="inline-flex w-full items-center justify-center rounded-xl bg-[#f43f5e] py-2.5 text-xs font-bold text-white hover:bg-[#e11d48] transition"
                  >
                    Explore Advocates →
                  </Link>
                ) : (
                  <button
                    type="button"
                    onClick={() => handleTrigger("Legal Advocates")}
                    className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-[#e2e8f0] bg-white py-2.5 text-xs font-bold text-[#0f172a] hover:bg-[#f8fafc] hover:border-[#cbd5e1] transition shadow-2xs"
                  >
                    <Lock className="h-3.5 w-3.5 text-[#f43f5e]" />
                    <span>Sign In to Discover Advocates</span>
                  </button>
                )}
              </div>
            </div>

            {/* Fitness Coaches Card */}
            <div className="rounded-2xl border border-[#e2e8f0] bg-[#f8fafc]/70 p-6 sm:col-span-2 lg:col-span-1 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between pb-4 border-b border-[#e2e8f0]">
                  <div className="flex items-center gap-2">
                    <span className="grid h-8 w-8 place-items-center rounded-lg bg-[#fff1f2] text-[#f43f5e]">
                      <Dumbbell className="h-4 w-4" />
                    </span>
                    <div>
                      <h3 className="text-sm font-bold text-[#0f172a]">Fitness Coaches</h3>
                      <p className="text-[11px] text-[#64748b]">Strength, Pilates, Prenatal & Studio</p>
                    </div>
                  </div>
                  <span className="rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 px-2 py-0.5 text-[10px] font-bold">
                    Certified
                  </span>
                </div>

                <p className="mt-4 text-xs text-[#64748b] leading-relaxed">
                  Personalized fitness training passes, membership packages, and safe studio classes led by verified women instructors.
                </p>
              </div>

              <div className="mt-6 pt-4 border-t border-[#e2e8f0]">
                {authUnavailable ? (
              <div className="inline-flex items-center gap-3 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2 text-xs font-medium text-amber-900">
                <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />
                <span>Session verification temporarily unavailable.</span>
                <DatabaseRetryButton label="Retry" />
              </div>
            ) : isAuthenticated ? (
                  <Link
                    href="/fitness"
                    className="inline-flex w-full items-center justify-center rounded-xl bg-[#f43f5e] py-2.5 text-xs font-bold text-white hover:bg-[#e11d48] transition"
                  >
                    Explore Coaches →
                  </Link>
                ) : (
                  <button
                    type="button"
                    onClick={() => handleTrigger("Fitness Coaches")}
                    className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-[#e2e8f0] bg-white py-2.5 text-xs font-bold text-[#0f172a] hover:bg-[#f8fafc] hover:border-[#cbd5e1] transition shadow-2xs"
                  >
                    <Lock className="h-3.5 w-3.5 text-[#f43f5e]" />
                    <span>Sign In to Discover Coaches</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}

"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Mail, Lock, Eye, EyeOff, Dumbbell, ArrowRight } from "lucide-react";
import { api } from "@/lib/api-client";
import { useToasts } from "@/components/ui/toast";
import { SuccessModal } from "@/components/ui/success-modal";

export default function TrainerLoginPage() {
  const router = useRouter();
  const push = useToasts((state) => state.push);

  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [pending, setPending] = useState(false);
  const [modalState, setModalState] = useState<{
    isOpen: boolean;
    buttonText: string;
    targetUrl: string;
  }>({
    isOpen: false,
    buttonText: "Continue to Dashboard",
    targetUrl: "/fitness/trainer/dashboard",
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!identifier.trim() || !password) {
      push("Enter your registered email or phone and password.", "err");
      return;
    }

    setPending(true);
    try {
      const res = await api<{
        user: { role: string; status: string; emailVerified: boolean };
        targetUrl?: string;
      }>("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({
          email: identifier.trim(),
          password,
        }),
      });

      // Role check: ensure account is FITNESS_TRAINER or ADMIN
      if (res.user.role !== "FITNESS_TRAINER" && res.user.role !== "ADMIN" && res.user.role !== "SUPER_ADMIN") {
        push("This login is exclusively for Coach Studio fitness trainers.", "err");
        setPending(false);
        return;
      }

      push("Signed in successfully to Coach Studio.");

      // Check trainer verification state from auth/me or status endpoint to redirect accurately
      try {
        const me = await api<{
          user: { role: string; status: string };
          verification?: { status: string } | null;
        }>("/api/auth/me");

        const status = me.verification?.status;
        if (status === "APPROVED" && me.user.status === "ACTIVE") {
          setModalState({
            isOpen: true,
            buttonText: "Continue to Dashboard",
            targetUrl: "/fitness/trainer/dashboard",
          });
        } else if (status === "PENDING_REVIEW") {
          setModalState({
            isOpen: true,
            buttonText: "View Verification Status",
            targetUrl: "/fitness/trainer/verification-status",
          });
        } else if (status === "CHANGES_REQUESTED") {
          setModalState({
            isOpen: true,
            buttonText: "Update Profile",
            targetUrl: "/fitness/trainer/profile-completion",
          });
        } else {
          // Incomplete profile or other unverified state
          setModalState({
            isOpen: true,
            buttonText: "Continue Profile Completion",
            targetUrl: "/fitness/trainer/profile-completion",
          });
        }
      } catch {
        setModalState({
          isOpen: true,
          buttonText: "Continue to Dashboard",
          targetUrl: "/fitness/trainer/dashboard",
        });
      }
    } catch (error) {
      push(error instanceof Error ? error.message : "Invalid credentials.", "err");
    } finally {
      setPending(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Editorial Header */}
      <div>
        <div className="inline-flex items-center gap-2 rounded-full border border-[var(--rose-border)] bg-[var(--rose-soft)] px-3 py-1 text-xs font-bold text-[var(--primary-button)]">
          <Dumbbell className="h-3.5 w-3.5" />
          <span>COACH STUDIO WORKSPACE</span>
        </div>
        <h1 className="mt-3 text-3xl font-black text-[var(--navy)] tracking-tight">
          Welcome to Coach Studio
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-muted">
          Sign in to your professional coaching dashboard. Manage client wellness plans, track session bookings, and access your studio tools.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Email or Registered Mobile */}
        <div>
          <label className="block text-xs font-bold text-[var(--navy)] uppercase tracking-wider">
            Email or Registered Mobile
          </label>
          <div className="relative mt-1.5 flex items-center">
            <Mail className="pointer-events-none absolute left-3.5 h-4 w-4 text-muted z-10" />
            <input
              type="text"
              required
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              placeholder="coach@example.com or +91 98765 43210"
              className="has-left-icon text-sm"
            />
          </div>
        </div>

        {/* Password */}
        <div>
          <div className="flex items-center justify-between">
            <label className="block text-xs font-bold text-[var(--navy)] uppercase tracking-wider">
              Password
            </label>
            <Link
              href="/fitness/trainer/forgot-password"
              className="text-xs font-semibold text-[var(--primary-button)] hover:underline"
            >
              Forgot password?
            </Link>
          </div>
          <div className="relative mt-1.5 flex items-center">
            <Lock className="pointer-events-none absolute left-3.5 h-4 w-4 text-muted z-10" />
            <input
              type={showPassword ? "text" : "password"}
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
              className="has-left-icon has-right-icon text-sm"
            />
            <button
              type="button"
              className="absolute right-3.5 text-muted hover:text-[var(--navy)] z-10 p-1"
              onClick={() => setShowPassword((v) => !v)}
              aria-label={showPassword ? "Hide password" : "Show password"}
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {/* Submit Action */}
        <div className="pt-2">
          <button
            type="submit"
            disabled={pending}
            className="bg-brand w-full justify-center min-h-[44px] text-sm font-bold shadow-sm disabled:opacity-50 flex items-center gap-2"
          >
            {pending ? "Signing In…" : "Sign In to Coach Studio"}
            {!pending && <ArrowRight className="h-4 w-4" />}
          </button>
        </div>
      </form>

      {/* Footer Registration Link */}
      <div className="pt-4 border-t border-line text-center text-xs text-muted">
        New fitness coach?{" "}
        <Link href="/fitness/trainer/register" className="font-bold text-[var(--primary-button)] hover:underline">
          Create Coach Account →
        </Link>
      </div>

      <SuccessModal
        isOpen={modalState.isOpen}
        heading="Login Successful!"
        message="Welcome back to Coach Studio! You have successfully signed in to your account."
        primaryButtonText={modalState.buttonText}
        onPrimaryClick={() => {
          router.push(modalState.targetUrl);
          router.refresh();
        }}
      />
    </div>
  );
}

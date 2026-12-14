"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { api } from "@/lib/api-client";
import { useToasts } from "@/components/ui/toast";

export function TrainerLoginForm({ defaultEmail = "" }: { defaultEmail?: string }) {
  const router = useRouter();
  const push = useToasts((state) => state.push);

  const [email, setEmail] = useState(defaultEmail);
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [pending, setPending] = useState(false);
  const [errors, setErrors] = useState<{ email?: string; password?: string; form?: string }>({});

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (pending) return;

    const nextErrs: typeof errors = {};
    const cleanIdentifier = email.trim();
    if (!cleanIdentifier) {
      nextErrs.email = "Email or mobile number is required.";
    }
    if (!password) {
      nextErrs.password = "Password is required.";
    }
    if (Object.keys(nextErrs).length > 0) {
      setErrors(nextErrs);
      return;
    }

    setErrors({});
    setPending(true);
    try {
      const res = await api<{ user?: { role?: string } }>("/api/auth/login", {
        method: "POST",
        headers: { "x-fdf-portal": "FITNESS" },
        body: JSON.stringify({ email: cleanIdentifier, password, portal: "FITNESS" }),
      });

      const role = res.user?.role;
      if (role && role !== "FITNESS_TRAINER" && role !== "ADMIN" && role !== "SUPER_ADMIN") {
        const roleMsg = "This portal is reserved for certified fitness trainers.";
        setErrors({ form: roleMsg });
        push(roleMsg, "err");
        setPending(false);
        return;
      }

      const targetUrl =
        role === "ADMIN" || role === "SUPER_ADMIN"
          ? "/admin/dashboard"
          : "/fitness/trainer/dashboard";

      router.push(targetUrl);
      router.refresh();
    } catch (error) {
      const msg = error instanceof Error ? error.message : "Email or password is incorrect.";
      setErrors({ form: msg });
      push(msg, "err");
      setPending(false);
    }
  }

  return (
    <form className="space-y-4 w-full min-w-0" method="post" noValidate onSubmit={(e) => void handleSubmit(e)}>
      {errors.form ? (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
          {errors.form}
        </div>
      ) : null}

      <div>
        <label htmlFor="trainer-login-email" className="block text-[13px] font-semibold text-[var(--navy)]">
          Email or Mobile Number <span>*</span>
        </label>
        <input
          id="trainer-login-email"
          name="email"
          type="text"
          required
          value={email}
          onChange={(e) => {
            setEmail(e.target.value);
            setErrors((p) => ({ ...p, email: undefined, form: undefined }));
          }}
          placeholder="coach@example.com or 10-digit mobile"
          className={`mt-1.5 w-full text-sm ${errors.email ? "border-red-400" : ""}`}
        />
        {errors.email ? <p className="mt-1 text-xs font-medium text-red-600">{errors.email}</p> : null}
      </div>

      <div>
        <div className="flex items-center justify-between gap-2">
          <label htmlFor="trainer-login-password" className="block text-[13px] font-semibold text-[var(--navy)]">
            Password <span>*</span>
          </label>
          <Link href="/fitness/trainer/forgot-password" className="text-xs font-semibold text-[#e11d48] hover:underline">
            Forgot Password?
          </Link>
        </div>
        <div className="relative mt-1.5 flex items-center">
          <input
            id="trainer-login-password"
            name="password"
            type={showPassword ? "text" : "password"}
            required
            value={password}
            onChange={(e) => {
              setPassword(e.target.value);
              setErrors((p) => ({ ...p, password: undefined, form: undefined }));
            }}
            placeholder="Enter your password"
            className={`has-right-icon w-full text-sm ${errors.password ? "border-red-400" : ""}`}
          />
          <button
            type="button"
            className="absolute right-2.5 z-10 rounded-md p-1.5 text-[var(--text-gray)] hover:text-[var(--navy)]"
            onClick={() => setShowPassword((v) => !v)}
            aria-label={showPassword ? "Hide password" : "Show password"}
          >
            {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        </div>
        {errors.password ? <p className="mt-1 text-xs font-medium text-red-600">{errors.password}</p> : null}
      </div>

      <button
        type="submit"
        disabled={pending}
        className="inline-flex w-full min-h-[46px] items-center justify-center rounded-xl bg-[#f43f5e] px-5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#e11d48] disabled:opacity-60"
      >
        {pending ? "Signing in…" : "Trainer Sign In"}
      </button>

      <p className="pt-1 text-center text-[13px] text-[var(--text-gray)]">
        New Fitness Trainer?{" "}
        <Link href="/fitness/trainer/register" className="font-semibold text-[#e11d48] hover:underline">
          Register here
        </Link>
      </p>
    </form>
  );
}

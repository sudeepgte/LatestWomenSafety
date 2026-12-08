"use client";

import Link from "next/link";
import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Eye, EyeOff, Loader2 } from "lucide-react";
import { api } from "@/lib/api-client";
import { BrandLogo } from "@/components/common/brand-logo";
import { Field } from "@/components/glow/glow-ui";

function ResetForm() {
  const token = useSearchParams().get("token") || "";
  const [done, setDone] = useState(false);
  const [pending, setPending] = useState(false);
  const [show, setShow] = useState(false);
  const [error, setError] = useState("");

  return (
    <div className="space-y-5">
      <div className="rounded-3xl border border-[#fecdd3] bg-gradient-to-br from-[#fff1f2] via-white to-[#f5f0fa]/50 p-6 text-center shadow-xs">
        <div className="mb-3 flex justify-center">
          <BrandLogo variant="horizontal" />
        </div>
        <p className="text-[11px] font-bold tracking-[0.16em] text-[#581c47] uppercase">GLOW SPACE SECURITY</p>
        <h1 className="mt-2 text-2xl font-black text-[#0f172a]">Choose a New Password</h1>
        <p className="mt-1 text-sm text-[#475569]">Enter a strong new password for your Glow Space account.</p>
      </div>

      <div className="rounded-3xl border border-[#e2e8f0] bg-white p-6 shadow-sm">
        <form
          className="space-y-4"
          onSubmit={async (event) => {
            event.preventDefault();
            setPending(true);
            setError("");
            const password = String(new FormData(event.currentTarget).get("password") || "");
            try {
              await api("/api/auth/reset-password", { method: "POST", body: JSON.stringify({ token, password }) });
              setDone(true);
            } catch (err) {
              setError(err instanceof Error ? err.message : "This reset link could not be used.");
            } finally {
              setPending(false);
            }
          }}
        >
          <Field label="New Password" required hint="Minimum 6 characters">
            <div className="relative">
              <input
                name="password"
                type={show ? "text" : "password"}
                required
                minLength={6}
                className="w-full rounded-xl border border-[#e2e8f0] py-2.5 pr-10 pl-3 text-sm"
                placeholder="Enter new password"
              />
              <button
                type="button"
                onClick={() => setShow((v) => !v)}
                aria-label="Show or hide password"
                className="absolute top-3 right-3 text-[#64748b]"
              >
                {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </Field>
          {error ? <p className="rounded-xl bg-red-50 px-3 py-2 text-sm text-[#dc2626]">{error}</p> : null}
          {done ? (
            <p className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm font-medium text-[#059669]">
              Password updated. You can now sign in.
            </p>
          ) : null}
          <button
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#f43f5e] px-4 py-3 text-sm font-bold text-white transition hover:bg-[#e11d48] disabled:opacity-60"
            type="submit"
            disabled={!token || done || pending}
          >
            {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            Update Password
          </button>
        </form>
        <p className="mt-5 text-center text-sm">
          <Link className="font-bold text-[#e11d48] hover:underline" href="/salons/login">
            Sign In
          </Link>
        </p>
      </div>
    </div>
  );
}

export default function Page() {
  return (
    <Suspense>
      <ResetForm />
    </Suspense>
  );
}

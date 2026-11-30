"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { api } from "@/lib/api-client";
import { useToasts } from "@/components/ui/toast";

function safeRedirectPath(raw: string | null): string | null {
  if (!raw) return null;
  if (raw.startsWith("/") && !raw.startsWith("//")) return raw;
  return null;
}

function ForgotPasswordContent() {
  const push = useToasts((state) => state.push);
  const searchParams = useSearchParams();
  const redirectTarget = safeRedirectPath(searchParams.get("redirect") || searchParams.get("next"));
  const [link, setLink] = useState("");
  const [pending, setPending] = useState(false);

  return (
    <>
      <h1 className="text-2xl font-semibold text-[var(--navy)]">Forgot password</h1>
      <p className="mt-1 text-sm text-[var(--text-gray)]">
        Enter your registered email address and we will send you a password reset link.
      </p>
      <form
        className="mt-4 grid gap-3"
        onSubmit={async (event) => {
          event.preventDefault();
          if (pending) return;
          const email = new FormData(event.currentTarget).get("email");
          setPending(true);
          try {
            const result = await api<{ devResetUrl?: string }>("/api/auth/forgot-password", {
              method: "POST",
              body: JSON.stringify({ email }),
            });
            push("If an account exists, a reset message was created.", "ok");
            if (result.devResetUrl) setLink(result.devResetUrl);
          } catch (error) {
            push(error instanceof Error ? error.message : "Could not continue.", "err");
          } finally {
            setPending(false);
          }
        }}
      >
        <label className="grid gap-1 text-sm">
          <span>Email</span>
          <input name="email" type="email" required className="rounded-xl border border-line px-3 py-2" />
        </label>
        <button className="bg-brand w-full justify-center min-h-[44px] text-sm font-semibold" disabled={pending} type="submit">
          {pending ? "Sending…" : "Send reset link"}
        </button>
      </form>
      {link ? (
        <p className="mt-3 text-sm break-all">
          Development reset link: <a className="font-semibold text-[var(--primary-button)] underline" href={link}>{link}</a>
        </p>
      ) : null}
      <p className="mt-4 text-sm text-[var(--text-gray)]">
        Remembered your password?{" "}
        <Link href={redirectTarget || "/login"} className="font-semibold text-[var(--primary-button)] hover:underline">
          Back to Sign In
        </Link>
      </p>
    </>
  );
}

export default function ForgotPage() {
  return (
    <Suspense fallback={<div className="text-sm text-[var(--text-gray)]">Loading…</div>}>
      <ForgotPasswordContent />
    </Suspense>
  );
}

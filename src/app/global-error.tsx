"use client";

import { useState } from "react";
import Link from "next/link";
import { Home, RefreshCw, WifiOff } from "lucide-react";

export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const [isRetrying, setIsRetrying] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  async function handleRetry() {
    if (isRetrying) return;
    setIsRetrying(true);
    setStatusMessage(null);

    try {
      const response = await fetch("/api/ready", {
        method: "GET",
        cache: "no-store",
      });
      if (response.ok) {
        reset();
        window.location.reload();
        return;
      }
      setStatusMessage("Our services are still reconnecting. Please try again in a moment.");
    } catch {
      setStatusMessage("Unable to reach the server right now. Please try again in a moment.");
    } finally {
      setIsRetrying(false);
    }
  }

  return (
    <html lang="en">
      <body className="min-h-screen bg-[#F8FAFC] font-sans text-[#0F172A] antialiased">
        <main className="flex min-h-screen items-center justify-center px-4 py-12 sm:px-6">
          <section
            aria-live="polite"
            className="w-full max-w-lg rounded-3xl border border-[#FECDD3] bg-white p-6 text-center shadow-[0_10px_30px_-10px_rgba(15,23,42,0.08)] sm:p-10"
            role="alert"
          >
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl border border-[#FECDD3] bg-[#FFF1F2] text-[#E11D48]">
              <WifiOff aria-hidden="true" className="h-8 w-8" />
            </div>

            <p className="mt-5 text-xs font-semibold uppercase tracking-[0.16em] text-[#F43F5E]">
              Service Status
            </p>

            <h1 className="mt-2 text-2xl font-bold tracking-tight text-[#0F172A] sm:text-3xl">
              We&apos;re temporarily experiencing a connection issue
            </h1>

            <p className="mt-3 text-sm leading-relaxed text-[#475569] sm:text-base">
              Our services are temporarily unavailable. Please try again.
            </p>

            {statusMessage ? (
              <p className="mt-4 rounded-xl border border-[#FECDD3] bg-[#FFF1F2] px-4 py-2.5 text-sm font-medium text-[#BE123C]">
                {statusMessage}
              </p>
            ) : null}

            <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:justify-center">
              <button
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full bg-[#E11D48] px-6 py-2.5 text-sm font-semibold text-white shadow-[0_4px_14px_rgba(225,29,72,0.25)] transition hover:bg-[#BE123C] disabled:cursor-not-allowed disabled:opacity-70"
                disabled={isRetrying}
                onClick={handleRetry}
                type="button"
              >
                <RefreshCw
                  aria-hidden="true"
                  className={`h-4 w-4 ${isRetrying ? "animate-spin" : ""}`}
                />
                {isRetrying ? "Reconnecting..." : "Try Again"}
              </button>

              <Link
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full border border-[#E2E8F0] bg-white px-6 py-2.5 text-sm font-semibold text-[#0F172A] transition hover:border-[#FECDD3] hover:bg-[#FFF1F2]"
                href="/"
              >
                <Home aria-hidden="true" className="h-4 w-4 text-[#E11D48]" />
                Return to Home
              </Link>
            </div>
          </section>
        </main>
      </body>
    </html>
  );
}

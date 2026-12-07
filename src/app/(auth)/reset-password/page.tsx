"use client";

import { Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { api } from "@/lib/api-client";
import { useToasts } from "@/components/ui/toast";

function ResetForm() {
  const params = useSearchParams();
  const router = useRouter();
  const push = useToasts((state) => state.push);
  return (
    <>
      <h1 className="text-2xl font-semibold">Reset password</h1>
      <form
        className="mt-4 grid gap-3"
        method="post"
        onSubmit={async (event) => {
          event.preventDefault();
          const password = new FormData(event.currentTarget).get("password");
          try {
            await api("/api/auth/reset-password", { method: "POST", body: JSON.stringify({ token: params.get("token"), password }) });
            push("Password updated. Sign in again.");
            router.push("/login");
          } catch (error) {
            push(error instanceof Error ? error.message : "Reset failed.", "err");
          }
        }}
      >
        <label className="grid gap-1 text-sm">
          <span>New password</span>
          <input
            name="password"
            type="password"
            minLength={6}
            required
            placeholder="Min 6 chars (upper, lower, number)"
            className="rounded-xl border border-line px-3 py-2"
          />
        </label>
        <button className="rounded-full bg-brand px-5 py-2 text-white" type="submit">Update password</button>
      </form>
    </>
  );
}

export default function ResetPage() {
  return <Suspense><ResetForm /></Suspense>;
}

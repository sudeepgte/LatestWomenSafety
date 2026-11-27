"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { api } from "@/lib/api-client";
import { useToasts } from "@/components/ui/toast";

export function ProposalForm() {
  const router = useRouter();
  const push = useToasts((state) => state.push);
  const [pending, setPending] = useState(false);
  const fields = ["title", "summary", "problem", "solution", "targetMarket", "businessModel", "revenueModel", "useOfFunds", "projections", "team"] as const;
  return (
    <form
      className="grid gap-3 rounded-2xl bg-white p-4"
      onSubmit={async (event) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        const body: Record<string, string | boolean> = {};
        for (const field of fields) body[field] = String(form.get(field) || "");
        body.stage = String(form.get("stage") || "");
        body.funding = String(form.get("funding") || "");
        body.visibility = String(form.get("visibility") || "PUBLIC");
        body.submit = form.get("submit") === "on";
        setPending(true);
        try {
          await api("/api/entrepreneur/proposals", { method: "POST", body: JSON.stringify(body) });
          push(body.submit ? "Proposal submitted." : "Draft saved.");
          router.push("/entrepreneur/dashboard");
          router.refresh();
        } catch (error) {
          push(error instanceof Error ? error.message : "Could not save the proposal.", "err");
        } finally {
          setPending(false);
        }
      }}
    >
      {fields.map((name) => (
        <label key={name} className="grid gap-1 text-sm">{name}
          {["summary", "problem", "solution", "useOfFunds", "projections", "team"].includes(name)
            ? <textarea name={name} required className="min-h-20 rounded-xl border border-line px-3 py-2" />
            : <input name={name} required className="rounded-xl border border-line px-3 py-2" />}
        </label>
      ))}
      <label className="grid gap-1 text-sm">Stage
        <select name="stage" className="rounded-xl border border-line px-3 py-2"><option>IDEA</option><option>EARLY</option><option>GROWTH</option><option>ESTABLISHED</option></select>
      </label>
      <label className="grid gap-1 text-sm">Funding required (INR)<input name="funding" required className="rounded-xl border border-line px-3 py-2" /></label>
      <label className="grid gap-1 text-sm">Visibility
        <select name="visibility" className="rounded-xl border border-line px-3 py-2"><option>PUBLIC</option><option>RESTRICTED</option></select>
      </label>
      <label className="flex items-center gap-2 text-sm"><input name="submit" type="checkbox" /> Submit for admin review</label>
      <button className="rounded-full bg-brand px-5 py-2 text-white" disabled={pending} type="submit">{pending ? "Saving…" : "Save proposal"}</button>
    </form>
  );
}

"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { api } from "@/lib/api-client";
import { useToasts } from "@/components/ui/toast";

export function InvestorActions({ proposalId, restricted }: { proposalId: string; restricted: boolean }) {
  const router = useRouter();
  const push = useToasts((state) => state.push);
  const [pending, setPending] = useState(false);

  async function send(path: string, body: Record<string, string>) {
    setPending(true);
    try {
      const result = await api<{ id?: string }>(path, { method: "POST", body: JSON.stringify(body) });
      push("Saved.");
      if (result && "id" in result && path.includes("create-order") && result.id) {
        router.push(`/payments/checkout?orderId=${result.id}`);
      } else {
        router.refresh();
      }
    } catch (error) {
      push(error instanceof Error ? error.message : "Request failed.", "err");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="grid gap-4">
      <form className="grid gap-2 rounded-2xl bg-white p-4" onSubmit={(event) => { event.preventDefault(); const form = new FormData(event.currentTarget); void send("/api/investor/interest", { proposalId, message: String(form.get("message") || "") }); }}>
        <label className="grid gap-1 text-sm">Express interest<textarea name="message" required minLength={2} className="min-h-20 rounded-xl border border-line px-3 py-2" /></label>
        <button className="rounded-full bg-brand px-4 py-2 text-white" disabled={pending} type="submit">Send interest</button>
      </form>
      <form className="grid gap-2 rounded-2xl bg-white p-4" onSubmit={(event) => { event.preventDefault(); const form = new FormData(event.currentTarget); void send("/api/investor/questions", { proposalId, question: String(form.get("question") || "") }); }}>
        <label className="grid gap-1 text-sm">Ask a question<textarea name="question" required minLength={5} className="min-h-20 rounded-xl border border-line px-3 py-2" /></label>
        <button className="rounded-full border border-line px-4 py-2" disabled={pending} type="submit">Ask</button>
      </form>
      <form className="grid gap-2 rounded-2xl bg-white p-4" onSubmit={(event) => { event.preventDefault(); const form = new FormData(event.currentTarget); void send("/api/investor/meetings", { proposalId, startsAt: new Date(String(form.get("startsAt"))).toISOString(), note: String(form.get("note") || "") }); }}>
        <label className="grid gap-1 text-sm">Meeting time<input name="startsAt" type="datetime-local" required className="rounded-xl border border-line px-3 py-2" /></label>
        <label className="grid gap-1 text-sm">Note<input name="note" className="rounded-xl border border-line px-3 py-2" /></label>
        <button className="rounded-full border border-line px-4 py-2" disabled={pending} type="submit">Request meeting</button>
      </form>
      <form className="grid gap-2 rounded-2xl bg-white p-4" onSubmit={(event) => { event.preventDefault(); const form = new FormData(event.currentTarget); void send("/api/investor/invest", { proposalId, amount: String(form.get("amount") || ""), note: String(form.get("note") || "") }); }}>
        <p className="text-sm text-muted">This records a non-binding sandbox pledge. No money moves.</p>
        <label className="grid gap-1 text-sm">Amount in rupees<input name="amount" required className="rounded-xl border border-line px-3 py-2" /></label>
        <label className="grid gap-1 text-sm">Note<input name="note" required minLength={2} className="rounded-xl border border-line px-3 py-2" /></label>
        <button className="rounded-full border border-line px-4 py-2" disabled={pending} type="submit">Record sandbox pledge</button>
      </form>
      <button className="rounded-full border border-line px-4 py-2 text-sm" disabled={pending} type="button" onClick={() => void send(`/api/investor/proposals/${proposalId}/save`, {})}>Save proposal</button>
      {restricted ? <button className="rounded-full bg-brand px-4 py-2 text-sm text-white" disabled={pending} type="button" onClick={() => void send(`/api/investor/proposals/${proposalId}/create-order`, {})}>Pay to unlock restricted sections</button> : null}
    </div>
  );
}

"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/lib/api-client";
import { GlowModal, SuccessDialog } from "@/components/glow/glow-ui";

export function MemberGlowActions({
  bookingId,
  status,
  canReview,
  paymentOrderId,
  providerName,
  serviceName,
}: {
  bookingId: string;
  status: string;
  canReview: boolean;
  paymentOrderId: string | null;
  providerName: string;
  serviceName: string;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  return (
    <div className="flex flex-wrap gap-2">
      {paymentOrderId ? <a className="rounded-xl border px-3 py-2 text-xs font-bold" href={`/api/payments/orders/${paymentOrderId}/invoice`}>Download Invoice</a> : null}
      {["PENDING", "CONFIRMED", "PENDING_PAYMENT"].includes(status) ? <button className="rounded-xl border px-3 py-2 text-xs font-bold" type="button" onClick={async () => {
        const reason = window.prompt("Why are you cancelling?") || "";
        await api(`/api/bookings/${bookingId}/cancel`, { method: "POST", body: JSON.stringify({ reason }) });
        router.refresh();
      }}>Cancel</button> : null}
      {canReview ? <button className="rounded-xl bg-[#f43f5e] px-3 py-2 text-xs font-bold text-white" type="button" onClick={() => setOpen(true)}>Write Review</button> : null}
      <GlowModal open={open} title="Write a review" onClose={() => setOpen(false)}>
        <p className="text-sm">{providerName} · {serviceName}</p>
        <div className="mt-3 flex gap-1">{[1, 2, 3, 4, 5].map((star) => <button key={star} type="button" className={`h-9 w-9 rounded-full ${rating >= star ? "bg-[#f43f5e] text-white" : "border"}`} onClick={() => setRating(star)}>{star}</button>)}</div>
        <textarea className="mt-3 min-h-24 w-full rounded-xl border px-3 py-2" maxLength={1000} value={comment} onChange={(event) => setComment(event.target.value)} placeholder="What should future customers know?" />
        <p className="text-xs text-[#64748b]">{comment.length}/1000</p>
        {error ? <p className="text-sm text-[#dc2626]">{error}</p> : null}
        <button className="mt-3 rounded-xl bg-[#0f172a] px-4 py-2 text-sm font-bold text-white" type="button" onClick={async () => {
          try {
            await api("/api/reviews", { method: "POST", body: JSON.stringify({ bookingId, rating, comment }) });
            setOpen(false);
            setDone(true);
          } catch (err) {
            setError(err instanceof Error ? err.message : "Review could not be saved.");
          }
        }}>Submit Review</button>
      </GlowModal>
      <SuccessDialog open={done} title="Review Submitted Successfully" action="Close" onAction={() => { setDone(false); router.refresh(); }} body={<p>Your rating is now part of this studio&apos;s review record.</p>} />
    </div>
  );
}

"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { api } from "@/lib/api-client";
import { useToasts } from "@/components/ui/toast";

export function ReviewForm({ bookingId }: { bookingId: string }) {
  const router = useRouter();
  const push = useToasts((state) => state.push);
  const [pending, setPending] = useState(false);
  return (
    <form
      className="mt-3 grid gap-3 rounded-xl border border-line bg-[#f8fafc] p-4"
      onSubmit={async (event) => {
        event.preventDefault();
        if (pending) return;
        const form = new FormData(event.currentTarget);
        const comment = String(form.get("comment") || "").trim();
        if (comment.length < 10) {
          push("Written feedback must be at least 10 characters.", "err");
          return;
        }
        setPending(true);
        try {
          await api("/api/reviews", {
            method: "POST",
            body: JSON.stringify({
              bookingId,
              rating: Number(form.get("rating")),
              communicationRating: Number(form.get("communicationRating")),
              professionalismRating: Number(form.get("professionalismRating")),
              experienceRating: Number(form.get("experienceRating")),
              title: String(form.get("title") || "").trim(),
              comment,
            }),
          });
          push("Review saved.", "ok");
          router.refresh();
        } catch (error) {
          push(error instanceof Error ? error.message : "Could not save the review.", "err");
        } finally {
          setPending(false);
        }
      }}
    >
      <div className="grid gap-3 sm:grid-cols-4">
        <label className="grid gap-1 text-xs font-semibold">
          Overall Rating *
          <select name="rating" required defaultValue="5" className="rounded-xl border border-line bg-white px-3 py-2 text-sm">
            {[5, 4, 3, 2, 1].map((value) => <option key={value} value={value}>{value} ★</option>)}
          </select>
        </label>
        <label className="grid gap-1 text-xs font-semibold">
          Communication
          <select name="communicationRating" defaultValue="5" className="rounded-xl border border-line bg-white px-3 py-2 text-sm">
            {[5, 4, 3, 2, 1].map((value) => <option key={value} value={value}>{value} ★</option>)}
          </select>
        </label>
        <label className="grid gap-1 text-xs font-semibold">
          Professionalism
          <select name="professionalismRating" defaultValue="5" className="rounded-xl border border-line bg-white px-3 py-2 text-sm">
            {[5, 4, 3, 2, 1].map((value) => <option key={value} value={value}>{value} ★</option>)}
          </select>
        </label>
        <label className="grid gap-1 text-xs font-semibold">
          Experience
          <select name="experienceRating" defaultValue="5" className="rounded-xl border border-line bg-white px-3 py-2 text-sm">
            {[5, 4, 3, 2, 1].map((value) => <option key={value} value={value}>{value} ★</option>)}
          </select>
        </label>
      </div>
      <label className="grid gap-1 text-xs font-semibold">
        Review Title (Optional)
        <input name="title" maxLength={100} placeholder="e.g. Very attentive and clear guidance" className="rounded-xl border border-line bg-white px-3 py-2 text-sm" />
      </label>
      <label className="grid gap-1 text-xs font-semibold">
        Written Feedback * (min 10 characters)
        <textarea name="comment" required minLength={10} maxLength={1000} className="min-h-20 rounded-xl border border-line bg-white px-3 py-2 text-sm" />
      </label>
      <button className="bg-brand w-fit rounded-full px-5 py-2 text-xs font-bold text-white" disabled={pending} type="submit">
        {pending ? "Submitting…" : "Submit review"}
      </button>
    </form>
  );
}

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
      className="mt-3 grid gap-2"
      onSubmit={async (event) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        setPending(true);
        try {
          await api("/api/reviews", {
            method: "POST",
            body: JSON.stringify({
              bookingId,
              rating: Number(form.get("rating")),
              comment: String(form.get("comment") || ""),
            }),
          });
          push("Review saved.");
          router.refresh();
        } catch (error) {
          push(error instanceof Error ? error.message : "Could not save the review.", "err");
        } finally {
          setPending(false);
        }
      }}
    >
      <label className="grid gap-1 text-sm">Rating
        <select name="rating" required className="rounded-xl border border-line px-3 py-2">
          {[5, 4, 3, 2, 1].map((value) => <option key={value} value={value}>{value}</option>)}
        </select>
      </label>
      <label className="grid gap-1 text-sm">Comment
        <textarea name="comment" required minLength={2} className="min-h-20 rounded-xl border border-line px-3 py-2" />
      </label>
      <button className="rounded-full bg-brand px-4 py-2 text-white" disabled={pending} type="submit">Submit review</button>
    </form>
  );
}

"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { api } from "@/lib/api-client";
import { useToasts } from "@/components/ui/toast";
import { generateUniqueId } from "@/lib/id";

export function ClassBookButton({ classId }: { classId: string }) {
  const router = useRouter();
  const push = useToasts((state) => state.push);
  const [pending, setPending] = useState(false);
  return (
    <button
      className="rounded-full bg-brand px-3 py-1 text-white disabled:opacity-60"
      disabled={pending}
      type="button"
      onClick={async () => {
        setPending(true);
        try {
          const result = await api<{ payment?: { id: string } | null }>("/api/fitness/classes/book", {
            method: "POST",
            headers: { "idempotency-key": generateUniqueId() },
            body: JSON.stringify({ classId }),
          });
          if (result.payment?.id) router.push(`/payments/checkout?orderId=${result.payment.id}`);
          else {
            push("Class booked.");
            router.push("/fitness/my-bookings");
          }
        } catch (error) {
          push(error instanceof Error ? error.message : "Could not book the class.", "err");
        } finally {
          setPending(false);
        }
      }}
    >
      Book
    </button>
  );
}

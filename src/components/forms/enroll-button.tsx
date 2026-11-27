"use client";

import { useRouter } from "next/navigation";
import { api } from "@/lib/api-client";
import { useToasts } from "@/components/ui/toast";

export function EnrollButton({ batchId, label }: { batchId: string; label: string }) {
  const router = useRouter();
  const push = useToasts((state) => state.push);
  return (
    <button
      className="rounded-full bg-brand px-3 py-1 text-sm text-white"
      type="button"
      onClick={async () => {
        try {
          const result = await api<{ payment?: { id: string } | null }>("/api/martial-arts/enroll", { method: "POST", body: JSON.stringify({ batchId }) });
          if (result.payment?.id) router.push(`/payments/checkout?orderId=${result.payment.id}`);
          else router.push("/centres/my-enrollments");
        } catch (error) {
          push(error instanceof Error ? error.message : "Could not enroll.", "err");
        }
      }}
    >
      {label}
    </button>
  );
}

"use client";

import { useRouter } from "next/navigation";
import { api } from "@/lib/api-client";
import { useToasts } from "@/components/ui/toast";

export function MessageComposer({ conversationId }: { conversationId: string }) {
  const router = useRouter();
  const push = useToasts((state) => state.push);
  return (
    <form
      className="mt-4 flex gap-2"
      onSubmit={async (event) => {
        event.preventDefault();
        const form = event.currentTarget;
        const body = String(new FormData(form).get("body") || "");
        try {
          await api(`/api/conversations/${conversationId}/messages`, { method: "POST", body: JSON.stringify({ body }) });
          form.reset();
          router.refresh();
        } catch (error) {
          push(error instanceof Error ? error.message : "Could not send.", "err");
        }
      }}
    >
      <input name="body" required className="flex-1 rounded-xl border border-line px-3 py-2" placeholder="Write a message" />
      <button className="rounded-full bg-brand px-4 py-2 text-white" type="submit">Send</button>
    </form>
  );
}

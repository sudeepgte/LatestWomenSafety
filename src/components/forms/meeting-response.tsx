"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { api } from "@/lib/api-client";
import { useToasts } from "@/components/ui/toast";

export function MeetingResponse({ meetingId }: { meetingId: string }) {
  const router = useRouter();
  const push = useToasts((state) => state.push);
  const [pending, setPending] = useState(false);
  async function respond(status: "ACCEPTED" | "DECLINED") {
    setPending(true);
    try {
      await api(`/api/meetings/${meetingId}`, { method: "POST", body: JSON.stringify({ status }) });
      push(`Meeting ${status.toLowerCase()}.`);
      router.refresh();
    } catch (error) {
      push(error instanceof Error ? error.message : "Could not update the meeting.", "err");
    } finally {
      setPending(false);
    }
  }
  return (
    <div className="mt-2 flex gap-2">
      <button className="rounded-full bg-brand px-3 py-1 text-white" disabled={pending} type="button" onClick={() => void respond("ACCEPTED")}>Accept</button>
      <button className="rounded-full border border-line px-3 py-1" disabled={pending} type="button" onClick={() => void respond("DECLINED")}>Decline</button>
    </div>
  );
}

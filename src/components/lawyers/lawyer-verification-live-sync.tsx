"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useRealtimeCall } from "@/components/chat/realtime-call-provider";

export function LawyerVerificationLiveSync() {
  const router = useRouter();
  const { socket } = useRealtimeCall();

  useEffect(() => {
    if (!socket) return;
    const onUpdate = (ev: { kind?: string; module?: string }) => {
      if (ev?.kind === "notification" && (!ev.module || ev.module === "LAWYERS")) {
        router.refresh();
      }
    };
    socket.on("update", onUpdate);
    return () => {
      socket.off("update", onUpdate);
    };
  }, [socket, router]);

  return null;
}

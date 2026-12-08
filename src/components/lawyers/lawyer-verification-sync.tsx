"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

/**
 * Listens to the user's SSE stream so that when an administrator approves or
 * updates verification status while the lawyer has the portal open, the
 * server-rendered workspace unlocks immediately without requiring re-login.
 */
export function LawyerVerificationSync({ unlocked }: { unlocked: boolean }) {
  const router = useRouter();

  useEffect(() => {
    if (unlocked) return;

    let es: EventSource | null = null;
    try {
      es = new EventSource("/api/notifications/stream");
      es.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data) as {
            kind?: string;
            type?: string;
            notificationType?: string;
            status?: string;
          };
          const eventType = data.notificationType || data.type;
          if (
            data.kind === "verification" ||
            eventType === "APPROVED" ||
            eventType === "CHANGES_REQUESTED" ||
            eventType === "REJECTED"
          ) {
            router.refresh();
          }
        } catch {
          // ignore keepalive / non-JSON chunks
        }
      };
    } catch {
      // ignore if EventSource is unavailable
    }

    return () => {
      es?.close();
    };
  }, [unlocked, router]);

  return null;
}

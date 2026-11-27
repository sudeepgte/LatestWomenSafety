"use client";

import { useState } from "react";
import { api } from "@/lib/api-client";

export function CheckInButton({ subjectType, subjectId }: { subjectType: string; subjectId: string }) {
  const [code, setCode] = useState("");
  return (
    <button
      className="mt-2 text-sm text-brand"
      type="button"
      onClick={async () => {
        const result = await api<{ token: string; qrDataUrl: string }>("/api/fitness/qr/check-in", {
          method: "POST",
          body: JSON.stringify({ subjectType, subjectId }),
        });
        setCode(result.token);
      }}
    >
      {code ? `Show this code for 2 minutes: ${code}` : "Get check-in code"}
    </button>
  );
}

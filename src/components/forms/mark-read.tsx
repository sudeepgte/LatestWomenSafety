"use client";

import { useRouter } from "next/navigation";
import { api } from "@/lib/api-client";

export function MarkRead() {
  const router = useRouter();
  return <button className="text-sm text-brand" type="button" onClick={async () => { await api("/api/notifications/read", { method: "POST", body: JSON.stringify({ all: true }) }); router.refresh(); }}>Mark all read</button>;
}

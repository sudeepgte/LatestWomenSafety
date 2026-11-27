"use client";

import { useState } from "react";
import { api } from "@/lib/api-client";
import { useToasts } from "@/components/ui/toast";

export function ProfileSettings({ name, phone, timezone }: { name: string; phone: string; timezone: string }) {
  const push = useToasts((state) => state.push);
  const [pending, setPending] = useState(false);
  return (
    <form
      className="grid gap-3"
      onSubmit={async (event) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        setPending(true);
        try {
          await api("/api/auth/me", { method: "PUT", body: JSON.stringify({ name: form.get("name"), phone: form.get("phone"), timezone: form.get("timezone"), city: form.get("city"), bio: form.get("bio") }) });
          push("Profile saved.");
        } catch (error) {
          push(error instanceof Error ? error.message : "Could not save.", "err");
        } finally {
          setPending(false);
        }
      }}
    >
      <label className="grid gap-1 text-sm">Name<input name="name" defaultValue={name} className="rounded-xl border border-line px-3 py-2" /></label>
      <label className="grid gap-1 text-sm">Phone<input name="phone" defaultValue={phone} className="rounded-xl border border-line px-3 py-2" /></label>
      <label className="grid gap-1 text-sm">City<input name="city" className="rounded-xl border border-line px-3 py-2" /></label>
      <label className="grid gap-1 text-sm">Bio<textarea name="bio" className="rounded-xl border border-line px-3 py-2" /></label>
      <label className="grid gap-1 text-sm">Timezone<input name="timezone" defaultValue={timezone} className="rounded-xl border border-line px-3 py-2" /></label>
      <button className="rounded-full bg-brand px-4 py-2 text-white" disabled={pending} type="submit">Save</button>
    </form>
  );
}

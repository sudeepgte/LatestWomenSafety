"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { api } from "@/lib/api-client";
import { useToasts } from "@/components/ui/toast";

type Field = { name: string; label: string; type?: string; options?: string[] };

export function JsonForm({ endpoint, fields, submitEndpoint }: { endpoint: string; fields: Field[]; submitEndpoint?: string }) {
  const router = useRouter();
  const push = useToasts((state) => state.push);
  const [pending, setPending] = useState(false);
  return (
    <form
      className="grid gap-3"
      method="post"
      onSubmit={async (event) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        const body: Record<string, string | number> = {};
        for (const field of fields) {
          const value = String(form.get(field.name) || "");
          body[field.name] = field.type === "number" ? Number(value) : value;
        }
        setPending(true);
        try {
          await api(endpoint, { method: "POST", body: JSON.stringify(body) });
          const file = form.get("document");
          if (file instanceof File && file.size > 0 && submitEndpoint) {
            const upload = new FormData();
            upload.set("file", file);
            upload.set("purpose", "verification");
            upload.set("kind", "identity");
            await api("/api/uploads", { method: "POST", body: upload });
            await api(submitEndpoint, { method: "POST" });
          }
          push("Saved.");
          router.refresh();
        } catch (error) {
          push(error instanceof Error ? error.message : "Could not save.", "err");
        } finally {
          setPending(false);
        }
      }}
    >
      {fields.map((field) => (
        <label key={field.name} className="grid gap-1 text-sm">
          {field.label}
          {field.options ? (
            <select name={field.name} required className="rounded-xl border border-line px-3 py-2">
              {field.options.map((option) => <option key={option} value={option}>{option}</option>)}
            </select>
          ) : field.type === "textarea" ? <textarea name={field.name} required className="min-h-24 rounded-xl border border-line px-3 py-2" /> : <input name={field.name} type={field.type === "number" ? "number" : "text"} required className="rounded-xl border border-line px-3 py-2" />}
        </label>
      ))}
      {submitEndpoint ? <label className="grid gap-1 text-sm">Verification document (PDF or image)<input name="document" type="file" accept="application/pdf,image/png,image/jpeg,image/webp" /></label> : null}
      <button className="rounded-full bg-brand px-5 py-2 text-white" disabled={pending} type="submit">{pending ? "Saving…" : "Save profile"}</button>
    </form>
  );
}

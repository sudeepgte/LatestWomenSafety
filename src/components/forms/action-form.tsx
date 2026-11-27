"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { api } from "@/lib/api-client";
import { useToasts } from "@/components/ui/toast";

type Field = { name: string; label: string; type?: string; options?: string[]; optional?: boolean };

export function ActionForm({ endpoint, fields, label = "Save" }: { endpoint: string; fields: Field[]; label?: string }) {
  const router = useRouter();
  const push = useToasts((state) => state.push);
  const [pending, setPending] = useState(false);
  return (
    <form
      className="grid gap-3 rounded-2xl bg-white p-4"
      method="post"
      onSubmit={async (event) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        const body: Record<string, string | number | boolean> = {};
        for (const field of fields) {
          if (field.type === "checkbox") {
            body[field.name] = form.get(field.name) === "on";
            continue;
          }
          const value = String(form.get(field.name) || "");
          if (!value) continue;
          body[field.name] = field.type === "number" ? Number(value) : value;
        }
        setPending(true);
        try {
          await api(endpoint, { method: "POST", body: JSON.stringify(body) });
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
          {field.type === "checkbox" ? <input name={field.name} type="checkbox" /> : field.options ? (
            <select name={field.name} required className="rounded-xl border border-line px-3 py-2">
              {field.options.map((option) => <option key={option} value={option}>{option}</option>)}
            </select>
          ) : field.type === "textarea" ? <textarea name={field.name} required className="min-h-24 rounded-xl border border-line px-3 py-2" /> : (
            <input name={field.name} required={!field.optional} type={field.type === "number" ? "number" : field.type === "datetime-local" ? "datetime-local" : "text"} className="rounded-xl border border-line px-3 py-2" />
          )}
        </label>
      ))}
      <button className="rounded-full bg-brand px-5 py-2 text-white" disabled={pending} type="submit">{pending ? "Saving…" : label}</button>
    </form>
  );
}

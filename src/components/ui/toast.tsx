"use client";

import { create } from "zustand";

type Toast = { id: number; message: string; tone: "ok" | "err" };

export const useToasts = create<{
  toasts: Toast[];
  push: (message: string, tone?: Toast["tone"]) => void;
  dismiss: (id: number) => void;
}>((set) => ({
  toasts: [],
  push: (message, tone = "ok") => {
    const id = Date.now() + Math.random();
    set((state) => ({ toasts: [...state.toasts, { id, message, tone }] }));
    if (typeof window !== "undefined") {
      window.setTimeout(() => {
        set((state) => ({ toasts: state.toasts.filter((toast) => toast.id !== id) }));
      }, 4000);
    }
  },
  dismiss: (id) => set((state) => ({ toasts: state.toasts.filter((toast) => toast.id !== id) })),
}));

export function ToastViewport() {
  const toasts = useToasts((state) => state.toasts);
  const dismiss = useToasts((state) => state.dismiss);
  return (
    <div className="pointer-events-none fixed right-4 top-4 z-50 grid gap-2" aria-live="polite">
      {toasts.map((toast) => (
        <button
          key={toast.id}
          type="button"
          onClick={() => dismiss(toast.id)}
          className={`pointer-events-auto max-w-sm rounded-xl px-4 py-3 text-left text-sm text-white shadow ${toast.tone === "err" ? "bg-red-700" : "bg-ink"}`}
        >
          {toast.message}
        </button>
      ))}
    </div>
  );
}

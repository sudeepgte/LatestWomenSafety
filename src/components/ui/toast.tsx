"use client";

import { create } from "zustand";

type Toast = { id: number; message: string; tone: "ok" | "err" };

export const useToasts = create<{
  toasts: Toast[];
  push: (message: string, tone?: Toast["tone"]) => void;
  dismiss: (id: number) => void;
}>((set) => ({
  toasts: [],
  push: (message, tone = "ok") =>
    set((state) => ({ toasts: [...state.toasts, { id: Date.now() + Math.random(), message, tone }] })),
  dismiss: (id) => set((state) => ({ toasts: state.toasts.filter((toast) => toast.id !== id) })),
}));

export function ToastViewport() {
  const toasts = useToasts((state) => state.toasts);
  const dismiss = useToasts((state) => state.dismiss);
  return (
    <div className="fixed right-4 bottom-4 z-50 grid gap-2" aria-live="polite">
      {toasts.map((toast) => (
        <button
          key={toast.id}
          type="button"
          onClick={() => dismiss(toast.id)}
          className={`max-w-sm rounded-xl px-4 py-3 text-left text-sm text-white shadow ${toast.tone === "err" ? "bg-red-700" : "bg-ink"}`}
        >
          {toast.message}
        </button>
      ))}
    </div>
  );
}

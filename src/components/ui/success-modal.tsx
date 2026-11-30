"use client";

import React, { useEffect, useRef } from "react";
import { Check } from "lucide-react";

export interface SuccessModalProps {
  isOpen: boolean;
  onClose?: () => void;
  heading: string;
  message: string;
  supportingMessage?: string;
  primaryButtonText: string;
  onPrimaryClick: () => void;
  primaryButtonDisabled?: boolean;
}

export function SuccessModal({
  isOpen,
  onClose,
  heading,
  message,
  supportingMessage,
  primaryButtonText,
  onPrimaryClick,
  primaryButtonDisabled = false,
}: SuccessModalProps) {
  const modalRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (isOpen) {
      // Focus management
      buttonRef.current?.focus();

      // Keyboard navigation (Escape key and trap)
      const handleKeyDown = (e: KeyboardEvent) => {
        if (e.key === "Escape" && onClose) {
          onClose();
        }
      };

      window.addEventListener("keydown", handleKeyDown);
      return () => window.removeEventListener("keydown", handleKeyDown);
    }
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="success-modal-heading"
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
    >
      {/* Soft background overlay */}
      <div
        className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs transition-opacity duration-300"
        aria-hidden="true"
      />

      {/* Centered Modal */}
      <div
        ref={modalRef}
        className="relative z-10 w-full max-w-md transform overflow-hidden rounded-2xl bg-white p-6 sm:p-8 text-center shadow-2xl transition-all duration-300 animate-in fade-in zoom-in-95"
      >
        {/* Animated Green Checkmark */}
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-100 ring-8 ring-emerald-50">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-emerald-500 text-white shadow-sm transition-transform duration-500 hover:scale-105">
            <Check className="h-7 w-7 stroke-[3] animate-in zoom-in-75 duration-300" />
          </div>
        </div>

        {/* Navy Heading */}
        <h3
          id="success-modal-heading"
          className="mt-5 text-xl font-bold tracking-tight text-[var(--navy)] sm:text-2xl"
        >
          {heading}
        </h3>

        {/* Message */}
        <p className="mt-2.5 text-sm text-[var(--text-dark)] leading-relaxed">
          {message}
        </p>

        {/* Supporting Message */}
        {supportingMessage && (
          <p className="mt-2 text-xs text-muted leading-relaxed">
            {supportingMessage}
          </p>
        )}

        {/* Primary Action Button (Rose) */}
        <div className="mt-6">
          <button
            ref={buttonRef}
            type="button"
            onClick={onPrimaryClick}
            disabled={primaryButtonDisabled}
            className="w-full justify-center rounded-xl bg-[var(--primary-button)] px-5 py-3 text-sm font-bold text-white shadow-md transition-all hover:bg-[var(--primary-button-hover)] focus:outline-none focus:ring-2 focus:ring-[var(--primary-button)] focus:ring-offset-2 disabled:opacity-50"
          >
            {primaryButtonText}
          </button>
        </div>
      </div>
    </div>
  );
}

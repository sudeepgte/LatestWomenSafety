"use client";

import Link from "next/link";
import { useState } from "react";
import { Eye, X } from "lucide-react";
import { BookingPill, modeLabel } from "@/components/doctors/ui";

export type UpcomingVisitItem = {
  id: string;
  patientName: string;
  patientPhone?: string | null;
  patientEmail?: string | null;
  canSeeContact: boolean;
  mode?: string | null;
  dateLabel: string;
  timeLabel: string;
  feeLabel: string;
  paymentStatus: string;
  status: string;
  bookedOnLabel: string;
};

export function UpcomingVisitDetailsButton({ visit }: { visit: UpcomingVisitItem }) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex items-center gap-1 rounded-lg border border-line bg-white px-2.5 py-1.5 text-xs font-semibold text-[var(--navy)] transition hover:bg-[var(--bg-page)]"
      >
        <Eye className="h-3.5 w-3.5" aria-hidden="true" />
        <span>View Details</span>
      </button>

      {open ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby={`visit-details-title-${visit.id}`}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
        >
          <div className="surface relative max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-6 shadow-xl">
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close"
              className="absolute right-4 top-4 rounded-lg p-1.5 text-muted hover:bg-[var(--bg-page)] hover:text-[var(--navy)]"
            >
              <X className="h-4 w-4" />
            </button>

            <div className="flex items-center gap-3.5 pr-8">
              <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-[var(--navy)] text-sm font-bold text-white">
                {visit.patientName.slice(0, 2).toUpperCase()}
              </span>
              <div>
                <h2
                  id={`visit-details-title-${visit.id}`}
                  className="text-lg font-bold text-[var(--navy)]"
                >
                  {visit.patientName}
                </h2>
                <p className="font-mono text-xs text-muted">Appointment ID: {visit.id}</p>
              </div>
            </div>

            <div className="mt-5 grid gap-3 rounded-xl border border-line bg-[#f8fafc] p-4 text-xs sm:grid-cols-2">
              <div>
                <p className="text-muted">Consultation Mode</p>
                <p className="mt-0.5 font-semibold text-[var(--navy)]">{modeLabel(visit.mode)}</p>
              </div>
              <div>
                <p className="text-muted">Appointment Status</p>
                <div className="mt-0.5">
                  <BookingPill status={visit.status} />
                </div>
              </div>
              <div>
                <p className="text-muted">Date</p>
                <p className="mt-0.5 font-semibold text-[var(--navy)]">{visit.dateLabel}</p>
              </div>
              <div>
                <p className="text-muted">Time</p>
                <p className="mt-0.5 font-semibold text-[var(--navy)]">{visit.timeLabel}</p>
              </div>
              <div>
                <p className="text-muted">Consultation Fee</p>
                <p className="mt-0.5 font-semibold text-[var(--navy)]">{visit.feeLabel}</p>
              </div>
              <div>
                <p className="text-muted">Payment Status</p>
                <p className="mt-0.5 font-semibold text-[var(--navy)]">{visit.paymentStatus}</p>
              </div>
              <div>
                <p className="text-muted">Patient Phone</p>
                <p className="mt-0.5 font-semibold text-[var(--navy)]">
                  {visit.canSeeContact ? visit.patientPhone || "Not provided" : "Available after confirmation"}
                </p>
              </div>
              <div>
                <p className="text-muted">Patient Email</p>
                <p className="mt-0.5 font-semibold text-[var(--navy)] break-all">
                  {visit.canSeeContact ? visit.patientEmail || "Not provided" : "Available after confirmation"}
                </p>
              </div>
              <div className="sm:col-span-2">
                <p className="text-muted">Booked On</p>
                <p className="mt-0.5 font-semibold text-[var(--navy)]">{visit.bookedOnLabel}</p>
              </div>
            </div>

            <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap gap-2">
                <Link
                  href="/doctors/dashboard/appointments"
                  className="btn-secondary text-xs font-semibold"
                  onClick={() => setOpen(false)}
                >
                  Open in Appointments
                </Link>
                {visit.canSeeContact ? (
                  <Link
                    href="/doctors/dashboard/messages"
                    className="btn-secondary text-xs font-semibold"
                    onClick={() => setOpen(false)}
                  >
                    Message Patient
                  </Link>
                ) : null}
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="bg-brand text-xs font-bold"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}

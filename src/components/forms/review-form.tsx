"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { CheckCircle2, ShieldAlert, Star, ThumbsDown, ThumbsUp, X } from "lucide-react";
import { api } from "@/lib/api-client";
import { useToasts } from "@/components/ui/toast";
import { modeLabel } from "@/components/doctors/ui";

const STAR_LABELS: Record<number, string> = {
  1: "1 Star — Very Dissatisfied",
  2: "2 Stars — Dissatisfied",
  3: "3 Stars — Satisfied",
  4: "4 Stars — Very Satisfied",
  5: "5 Stars — Excellent",
};

function StarPicker({
  label,
  value,
  onChange,
  required = false,
  showDescriptors = false,
}: {
  label: string;
  value: number;
  onChange: (val: number) => void;
  required?: boolean;
  showDescriptors?: boolean;
}) {
  const [hovered, setHovered] = useState<number>(0);
  const activeVal = hovered || value;

  return (
    <div className="space-y-1.5">
      <span className="block text-xs font-semibold text-[var(--navy)]">
        {label} {required ? <span className="text-[var(--primary-button)]">*</span> : "(Optional)"}
      </span>
      <div className="flex flex-wrap items-center gap-1" role="radiogroup" aria-label={label}>
        {[1, 2, 3, 4, 5].map((star) => (
          <button
            key={star}
            type="button"
            role="radio"
            onClick={() => onChange(star)}
            onMouseEnter={() => setHovered(star)}
            onMouseLeave={() => setHovered(0)}
            onKeyDown={(e) => {
              if (e.key === "ArrowRight" || e.key === "ArrowUp") {
                e.preventDefault();
                onChange(Math.min(5, (value || 0) + 1));
              } else if (e.key === "ArrowLeft" || e.key === "ArrowDown") {
                e.preventDefault();
                onChange(Math.max(1, (value || 2) - 1));
              }
            }}
            aria-label={STAR_LABELS[star]}
            aria-checked={value === star}
            className="touch-manipulation rounded-lg p-1.5 transition hover:scale-110 focus-visible:outline-2 focus-visible:outline-[#F43F5E]"
          >
            <Star
              className={`h-6 w-6 transition-colors ${
                star <= activeVal ? "fill-amber-400 text-amber-400" : "text-slate-300"
              }`}
            />
          </button>
        ))}
        <span className="ml-1.5 text-xs font-semibold text-[#334155]">
          {showDescriptors && activeVal > 0
            ? STAR_LABELS[activeVal]
            : value > 0
              ? `${value}/5`
              : "Not rated"}
        </span>
      </div>
    </div>
  );
}

export function ReviewForm({
  bookingId,
  doctorName,
  doctorSpecialization,
  doctorAvatarFileId,
  consultationDate,
  consultationMode,
  patientName,
  providerLabel = "Doctor",
  defaultExpanded = false,
  onCancel,
  onSuccess,
}: {
  bookingId: string;
  doctorName?: string;
  doctorSpecialization?: string;
  doctorAvatarFileId?: string | null;
  consultationDate?: string;
  consultationMode?: string | null;
  patientName?: string;
  providerLabel?: "Doctor" | "Lawyer";
  defaultExpanded?: boolean;
  onCancel?: () => void;
  onSuccess?: (review: { id: string; rating: number; title: string | null; comment: string }) => void;
}) {
  const router = useRouter();
  const push = useToasts((state) => state.push);

  const [expanded, setExpanded] = useState(defaultExpanded);
  const [rating, setRating] = useState(5);
  const [communicationRating, setCommunicationRating] = useState(5);
  const [professionalismRating, setProfessionalismRating] = useState(5);
  const [listeningRating, setListeningRating] = useState(5);
  const [experienceRating, setExperienceRating] = useState(5);
  const [title, setTitle] = useState("");
  const [comment, setComment] = useState("");
  const [wouldRecommend, setWouldRecommend] = useState(true);
  const [pending, setPending] = useState(false);
  const [errors, setErrors] = useState<{ rating?: string; title?: string; comment?: string; form?: string }>({});
  const [successModal, setSuccessModal] = useState(false);

  if (!expanded && !successModal) {
    return (
      <div className="mt-3">
        <button
          type="button"
          onClick={() => setExpanded(true)}
          className="bg-brand inline-flex items-center gap-1.5 text-xs font-bold"
        >
          <Star className="h-3.5 w-3.5" />
          <span>Write a Review</span>
        </button>
      </div>
    );
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (pending) return;

    const nextErrs: typeof errors = {};
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      nextErrs.rating = "Please select an overall rating from 1 to 5 stars.";
    }
    if (title.trim().length > 100) {
      nextErrs.title = "Review title must be 100 characters or fewer.";
    }
    const cleanComment = comment.trim();
    if (!cleanComment) {
      nextErrs.comment = "Please write your consultation feedback (minimum 10 characters).";
    } else if (cleanComment.length < 10) {
      nextErrs.comment = "Please write at least 10 characters for your review.";
    } else if (cleanComment.length > 1000) {
      nextErrs.comment = "Review text must be 1,000 characters or fewer.";
    } else if (/<\s*script\b|javascript:|on\w+\s*=|<\s*iframe\b/i.test(cleanComment)) {
      nextErrs.comment = "Review text cannot contain HTML scripts or unsafe markup.";
    }

    if (Object.keys(nextErrs).length > 0) {
      setErrors(nextErrs);
      return;
    }

    setErrors({});
    setPending(true);
    try {
      const created = await api<{ id: string; rating: number; title: string | null; comment: string }>("/api/reviews", {
        method: "POST",
        body: JSON.stringify({
          bookingId,
          rating,
          communicationRating: communicationRating || undefined,
          professionalismRating: professionalismRating || undefined,
          listeningRating: listeningRating || undefined,
          experienceRating: experienceRating || undefined,
          title: title.trim() || undefined,
          comment: cleanComment,
          wouldRecommend,
        }),
      });
      setSuccessModal(true);
      setExpanded(false);
      onSuccess?.(created);
      router.refresh();
    } catch (error) {
      const msg = error instanceof Error ? error.message : "Could not submit review.";
      setErrors({ form: msg });
      push(msg, "err");
    } finally {
      setPending(false);
    }
  }

  return (
    <>
      {expanded ? (
        <form
          onSubmit={(e) => void handleSubmit(e)}
          noValidate
          className="mt-3 space-y-4 rounded-2xl border border-[var(--rose-border)] bg-[#f8fafc] p-4 sm:p-5"
        >
          <div className="flex items-center justify-between border-b border-line pb-3">
            <h3 className="text-sm font-bold text-[var(--navy)]">Write a Review</h3>
            <button
              type="button"
              onClick={() => setExpanded(false)}
              className="rounded-lg p-1 text-muted hover:bg-white hover:text-[var(--navy)]"
              aria-label="Close review form"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {errors.form ? (
            <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
              {errors.form}
            </div>
          ) : null}

          {/* A. Read-only Appointment Details */}
          {doctorName ? (
            <div className="grid gap-3 rounded-xl border border-line bg-white p-3.5 text-xs sm:grid-cols-2">
              <div className="flex items-center gap-2.5">
                {doctorAvatarFileId ? (
                  <img
                    src={`/api/files/${doctorAvatarFileId}`}
                    alt={doctorName}
                    className="h-10 w-10 rounded-xl border border-line object-cover"
                  />
                ) : (
                  <span className="grid h-10 w-10 place-items-center rounded-xl bg-[var(--navy)] text-xs font-bold text-white">
                    {doctorName.slice(0, 2).toUpperCase()}
                  </span>
                )}
                <div>
                  <p className="font-bold text-[var(--navy)]">{doctorName}</p>
                  {doctorSpecialization ? (
                    <p className="text-[11px] font-semibold text-[#F43F5E]">{doctorSpecialization}</p>
                  ) : null}
                  <p className="text-muted">Mode: {modeLabel(consultationMode)}</p>
                </div>
              </div>
              <div className="space-y-0.5 sm:text-right">
                {patientName ? <p><span className="text-muted">{providerLabel === "Lawyer" ? "Client" : "Patient"}:</span> <span className="font-semibold">{patientName}</span></p> : null}
                {consultationDate ? <p><span className="text-muted">Date:</span> <span className="font-semibold">{consultationDate}</span></p> : null}
                <p className="font-mono text-[11px] text-muted">Appt ID: {bookingId}</p>
              </div>
            </div>
          ) : null}

          {/* B. Review and Rating */}
          <div className="rounded-xl border border-line bg-white p-3.5">
            <StarPicker label="Overall Rating" value={rating} onChange={setRating} required showDescriptors />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <StarPicker label="Communication" value={communicationRating} onChange={setCommunicationRating} />
            <StarPicker label="Professionalism" value={professionalismRating} onChange={setProfessionalismRating} />
            <StarPicker label="Listening & Understanding" value={listeningRating} onChange={setListeningRating} />
            <StarPicker label={providerLabel === "Lawyer" ? "Legal Guidance" : "Consultation Experience"} value={experienceRating} onChange={setExperienceRating} />
          </div>
          {errors.rating ? <p className="text-xs text-red-600">{errors.rating}</p> : null}

          <div>
            <label className="grid gap-1 text-xs font-semibold text-[var(--navy)]">
              Review Title (Optional)
              <input
                name="title"
                maxLength={100}
                value={title}
                onChange={(e) => {
                  setTitle(e.target.value);
                  setErrors((p) => ({ ...p, title: undefined }));
                }}
                placeholder="e.g. Very attentive and clear guidance"
                className="bg-white text-sm font-normal"
              />
            </label>
            {errors.title ? <p className="mt-1 text-xs text-red-600">{errors.title}</p> : null}
          </div>

          <div>
            <div className="flex items-center justify-between">
              <label htmlFor={`review-comment-${bookingId}`} className="text-xs font-semibold text-[var(--navy)]">
                Write Your Review <span className="text-[var(--primary-button)]">*</span>
              </label>
              <span className="text-[11px] text-muted">{comment.trim().length} / 1000</span>
            </div>
            <textarea
              id={`review-comment-${bookingId}`}
              name="comment"
              required
              minLength={10}
              maxLength={1000}
              value={comment}
              onChange={(e) => {
                setComment(e.target.value.slice(0, 1000));
                setErrors((p) => ({ ...p, comment: undefined }));
              }}
              placeholder="Share your experience with the doctor. How was your consultation, communication and overall experience?"
              className={`mt-1 min-h-24 bg-white text-sm font-normal ${errors.comment ? "border-red-400" : ""}`}
            />
            {errors.comment ? <p className="mt-1 text-xs text-red-600">{errors.comment}</p> : null}
            <p className="mt-1.5 flex items-start gap-1.5 text-[11px] text-[#64748B]">
              <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-500" />
              <span>Please do not include sensitive medical records, personal contact numbers, or confidential information.</span>
            </p>
          </div>

          {/* Would You Recommend */}
          <div className="space-y-1.5">
            <span className="block text-xs font-semibold text-[var(--navy)]">
              Would You Recommend This Doctor?
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setWouldRecommend(true)}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold ${wouldRecommend
                  ? "border-emerald-300 bg-emerald-50 text-emerald-700"
                  : "border-line bg-white text-[var(--text-gray)]"
                  }`}
              >
                <ThumbsUp className="h-3.5 w-3.5" />
                <span>Yes</span>
              </button>
              <button
                type="button"
                onClick={() => setWouldRecommend(false)}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold ${!wouldRecommend
                  ? "border-red-300 bg-red-50 text-red-700"
                  : "border-line bg-white text-[var(--text-gray)]"
                  }`}
              >
                <ThumbsDown className="h-3.5 w-3.5" />
                <span>No</span>
              </button>
            </div>
          </div>

          {/* C. Form Actions */}
          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="submit"
              disabled={pending}
              className="bg-brand text-xs font-bold disabled:opacity-60"
            >
              {pending ? "Submitting…" : "Submit Review"}
            </button>
            <button
              type="button"
              disabled={pending}
              onClick={() => {
                setExpanded(false);
                onCancel?.();
              }}
              className="btn-secondary text-xs font-semibold"
            >
              Cancel
            </button>
          </div>
        </form>
      ) : null}

      {successModal ? (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs animate-in fade-in duration-150"
        >
          <div className="surface relative w-full max-w-md rounded-2xl border border-emerald-200 bg-white p-6 text-center shadow-xl animate-in zoom-in-95 duration-200">
            <button
              type="button"
              onClick={() => {
                setSuccessModal(false);
                onCancel?.();
              }}
              aria-label="Close"
              className="absolute right-4 top-4 rounded-lg p-1.5 text-muted hover:bg-[var(--bg-page)]"
            >
              <X className="h-4 w-4" />
            </button>
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-50 text-emerald-600 ring-8 ring-emerald-50/70">
              <CheckCircle2 className="h-8 w-8" />
            </div>
            <h2 className="mt-4 text-lg font-extrabold text-[var(--navy)]">
              Review Submitted Successfully!
            </h2>
            <p className="mt-2 text-xs leading-relaxed text-[var(--text-gray)]">
              Thank you for sharing your experience. Your feedback has been recorded successfully.
            </p>
            <div className="mt-4 inline-flex items-center gap-2 rounded-full border border-amber-200 bg-amber-50 px-3.5 py-1.5 text-xs font-bold text-amber-800">
              <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
              <span>{rating} / 5 Stars{doctorName ? ` · ${doctorName}` : ""}</span>
            </div>
            <div className="mt-5">
              <button
                type="button"
                onClick={() => {
                  setSuccessModal(false);
                  onCancel?.();
                }}
                className="w-full rounded-xl bg-[#059669] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#047857]"
              >
                Continue
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}

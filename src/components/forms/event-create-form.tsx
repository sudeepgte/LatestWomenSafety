"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Plus, Trash2, CalendarDays, MapPin, Ticket, ShieldCheck, Save, Send, Loader2 } from "lucide-react";
import { api } from "@/lib/api-client";
import { useToasts } from "@/components/ui/toast";

const EVENT_CATEGORIES = [
  "Women Empowerment",
  "Professional Networking",
  "Entrepreneurship",
  "Career Development",
  "Leadership",
  "Health & Wellness",
  "Self-Defence",
  "Financial Literacy",
  "Arts & Culture",
];

export function EventCreateForm() {
  const router = useRouter();
  const push = useToasts((state) => state.push);
  const [pending, setPending] = useState(false);

  // Event State
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("Women Empowerment");
  const [description, setDescription] = useState("");
  const [organizerName, setOrganizerName] = useState("");
  const [startsAt, setStartsAt] = useState("");
  const [endsAt, setEndsAt] = useState("");
  const [mode, setMode] = useState<"IN_PERSON" | "ONLINE" | "HYBRID">("IN_PERSON");
  const [venue, setVenue] = useState("");
  const [meetingLink, setMeetingLink] = useState("");
  const [registrationDeadline, setRegistrationDeadline] = useState("");
  const [cancellationPolicy, setCancellationPolicy] = useState("Free cancellation up to 24 hours prior to event start.");

  // Multiple Ticket Categories
  const [tickets, setTickets] = useState([
    { name: "General Admission", price: "0", capacity: 100 },
  ]);

  const addTicket = () => {
    setTickets([...tickets, { name: "VIP / Workshop Pass", price: "500", capacity: 30 }]);
  };

  const removeTicket = (idx: number) => {
    if (tickets.length <= 1) return;
    setTickets(tickets.filter((_, i) => i !== idx));
  };

  const updateTicket = (idx: number, field: string, val: string | number) => {
    const updated = [...tickets];
    updated[idx] = { ...updated[idx], [field]: val };
    setTickets(updated);
  };

  const handleSubmit = async (submitForReview: boolean) => {
    if (!title || !category || !organizerName || !startsAt || !endsAt || !description) {
      push("Please fill in all mandatory event details.", "err");
      return;
    }

    const payload = {
      title,
      category,
      description,
      organizerName,
      startsAt: new Date(startsAt).toISOString(),
      endsAt: new Date(endsAt).toISOString(),
      mode,
      venue: mode !== "ONLINE" ? venue : undefined,
      meetingLink: mode !== "IN_PERSON" ? meetingLink : undefined,
      registrationDeadline: new Date(registrationDeadline || startsAt).toISOString(),
      cancellationPolicy,
      tickets: tickets.map((t) => ({
        name: t.name,
        price: t.price,
        capacity: Number(t.capacity) || 1,
      })),
      submit: submitForReview,
    };

    setPending(true);
    try {
      await api("/api/women-events/host/events", {
        method: "POST",
        body: JSON.stringify(payload),
      });
      push(submitForReview ? "Event submitted for admin review." : "Event draft saved successfully.");
      router.push("/women-events/organizer/dashboard");
      router.refresh();
    } catch (error) {
      push(error instanceof Error ? error.message : "Could not save the event.", "err");
    } finally {
      setPending(false);
    }
  };

  return (
    <form
      className="space-y-6 text-xs"
      onSubmit={(e) => {
        e.preventDefault();
        handleSubmit(true);
      }}
    >
      {/* Basic Event Information */}
      <div className="surface rounded-2xl border border-line p-6 space-y-4">
        <h2 className="text-base font-bold text-[var(--navy)] flex items-center gap-2">
          <CalendarDays className="h-4 w-4 text-[var(--primary-button)]" /> Basic Event Information
        </h2>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="block font-bold text-[var(--navy)] uppercase text-[10px]">Event Title *</label>
            <input
              required
              className="mt-1.5 w-full rounded-xl border border-line p-2.5 text-xs"
              placeholder="e.g. Women Founders & Leadership Conclave 2026"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </div>

          <div>
            <label className="block font-bold text-[var(--navy)] uppercase text-[10px]">Category *</label>
            <select
              required
              className="mt-1.5 w-full rounded-xl border border-line p-2.5 text-xs bg-white"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
            >
              {EVENT_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label className="block font-bold text-[var(--navy)] uppercase text-[10px]">Host / Organizer Display Name *</label>
          <input
            required
            className="mt-1.5 w-full rounded-xl border border-line p-2.5 text-xs"
            placeholder="e.g. Fight D Fear Empowerment Initiative"
            value={organizerName}
            onChange={(e) => setOrganizerName(e.target.value)}
          />
        </div>

        <div>
          <label className="block font-bold text-[var(--navy)] uppercase text-[10px]">About the Event / Description *</label>
          <textarea
            required
            rows={4}
            minLength={10}
            className="mt-1.5 w-full rounded-xl border border-line p-2.5 text-xs"
            placeholder="Provide comprehensive details about speakers, agenda, learning outcomes, and expectations..."
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </div>
      </div>

      {/* Schedule & Location */}
      <div className="surface rounded-2xl border border-line p-6 space-y-4">
        <h2 className="text-base font-bold text-[var(--navy)] flex items-center gap-2">
          <MapPin className="h-4 w-4 text-[var(--primary-button)]" /> Schedule & Format Configuration
        </h2>

        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label className="block font-bold text-[var(--navy)] uppercase text-[10px]">Event Format *</label>
            <select
              className="mt-1.5 w-full rounded-xl border border-line p-2.5 text-xs bg-white"
              value={mode}
              onChange={(e) => setMode(e.target.value as "IN_PERSON" | "ONLINE" | "HYBRID")}
            >
              <option value="IN_PERSON">In-Person Gathering</option>
              <option value="ONLINE">Online Video Webinar</option>
              <option value="HYBRID">Hybrid (In-Person + Online)</option>
            </select>
          </div>

          <div>
            <label className="block font-bold text-[var(--navy)] uppercase text-[10px]">Starts At *</label>
            <input
              type="datetime-local"
              required
              className="mt-1.5 w-full rounded-xl border border-line p-2.5 text-xs"
              value={startsAt}
              onChange={(e) => setStartsAt(e.target.value)}
            />
          </div>

          <div>
            <label className="block font-bold text-[var(--navy)] uppercase text-[10px]">Ends At *</label>
            <input
              type="datetime-local"
              required
              className="mt-1.5 w-full rounded-xl border border-line p-2.5 text-xs"
              value={endsAt}
              onChange={(e) => setEndsAt(e.target.value)}
            />
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          {mode === "IN_PERSON" || mode === "HYBRID" ? (
            <div>
              <label className="block font-bold text-[var(--navy)] uppercase text-[10px]">Venue Location / Address *</label>
              <input
                required={mode === "IN_PERSON"}
                className="mt-1.5 w-full rounded-xl border border-line p-2.5 text-xs"
                placeholder="e.g. World Trade Centre, Cuffe Parade, Mumbai"
                value={venue}
                onChange={(e) => setVenue(e.target.value)}
              />
            </div>
          ) : null}

          {mode === "ONLINE" || mode === "HYBRID" ? (
            <div>
              <label className="block font-bold text-[var(--navy)] uppercase text-[10px]">Online Meeting Access Link</label>
              <input
                className="mt-1.5 w-full rounded-xl border border-line p-2.5 text-xs"
                placeholder="e.g. https://meet.google.com/xyz-abc-def"
                value={meetingLink}
                onChange={(e) => setMeetingLink(e.target.value)}
              />
            </div>
          ) : null}
        </div>

        <div>
          <label className="block font-bold text-[var(--navy)] uppercase text-[10px]">Registration Deadline</label>
          <input
            type="datetime-local"
            className="mt-1.5 w-full sm:w-1/2 rounded-xl border border-line p-2.5 text-xs"
            value={registrationDeadline}
            onChange={(e) => setRegistrationDeadline(e.target.value)}
          />
        </div>
      </div>

      {/* Tickets & Passes Configuration */}
      <div className="surface rounded-2xl border border-line p-6 space-y-4">
        <div className="flex items-center justify-between border-b border-line pb-3">
          <div>
            <h2 className="text-base font-bold text-[var(--navy)] flex items-center gap-2">
              <Ticket className="h-4 w-4 text-[var(--primary-button)]" /> Multiple Ticket Categories & Pricing
            </h2>
            <p className="text-[11px] text-muted">Configure free entry passes or priced admission tiers.</p>
          </div>
          <button
            type="button"
            onClick={addTicket}
            className="inline-flex items-center gap-1.5 rounded-xl border border-line bg-white px-3 py-1.5 font-bold text-[var(--primary-button)] hover:bg-[var(--rose-soft)] transition"
          >
            <Plus className="h-3.5 w-3.5" /> Add Ticket Tier
          </button>
        </div>

        <div className="space-y-3">
          {tickets.map((t, idx) => (
            <div key={idx} className="flex flex-col sm:flex-row items-center gap-3 rounded-xl border border-line p-3.5 bg-slate-50/50">
              <div className="flex-1 w-full sm:w-auto">
                <label className="block text-[10px] font-bold text-muted uppercase">Ticket Name</label>
                <input
                  required
                  className="mt-1 w-full rounded-lg border border-line bg-white p-2 text-xs"
                  placeholder="General / VIP"
                  value={t.name}
                  onChange={(e) => updateTicket(idx, "name", e.target.value)}
                />
              </div>

              <div className="w-full sm:w-36">
                <label className="block text-[10px] font-bold text-muted uppercase">Price (₹ INR, 0 for free)</label>
                <input
                  required
                  className="mt-1 w-full rounded-lg border border-line bg-white p-2 text-xs"
                  placeholder="0"
                  value={t.price}
                  onChange={(e) => updateTicket(idx, "price", e.target.value)}
                />
              </div>

              <div className="w-full sm:w-32">
                <label className="block text-[10px] font-bold text-muted uppercase">Max Capacity</label>
                <input
                  type="number"
                  required
                  min={1}
                  className="mt-1 w-full rounded-lg border border-line bg-white p-2 text-xs"
                  value={t.capacity}
                  onChange={(e) => updateTicket(idx, "capacity", Number(e.target.value))}
                />
              </div>

              {tickets.length > 1 && (
                <button
                  type="button"
                  onClick={() => removeTicket(idx)}
                  className="mt-4 p-2 text-rose-600 hover:bg-rose-50 rounded-lg transition"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Policies */}
      <div className="surface rounded-2xl border border-line p-6 space-y-3">
        <h2 className="text-base font-bold text-[var(--navy)] flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 text-emerald-600" /> Cancellation Policy & Terms
        </h2>
        <textarea
          required
          rows={3}
          className="mt-1.5 w-full rounded-xl border border-line p-2.5 text-xs"
          value={cancellationPolicy}
          onChange={(e) => setCancellationPolicy(e.target.value)}
        />
      </div>

      {/* Action Buttons */}
      <div className="flex items-center justify-end gap-3 pt-2">
        <button
          type="button"
          disabled={pending}
          onClick={() => handleSubmit(false)}
          className="inline-flex items-center gap-1.5 rounded-xl border border-line bg-white px-5 py-2.5 font-bold text-slate-700 hover:bg-slate-50 transition"
        >
          <Save className="h-4 w-4 text-muted" /> Save Draft
        </button>

        <button
          type="submit"
          disabled={pending}
          className="inline-flex items-center gap-2 rounded-xl bg-[var(--primary-button)] px-6 py-2.5 font-bold text-white shadow-xs hover:bg-[var(--primary-button-hover)] disabled:opacity-50 transition"
        >
          {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
          Submit Event for Admin Review
        </button>
      </div>
    </form>
  );
}

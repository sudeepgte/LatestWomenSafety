"use client";

import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import QRCode from "qrcode";
import {
  Calendar as CalendarIcon,
  Plus,
  Search,
  Filter,
  Clock,
  Users,
  Play,
  CheckSquare,
  XCircle,
  X,
  RefreshCw,
  Dumbbell,
  MapPin,
  FileText,
  ChevronRight,
  AlertCircle,
  QrCode as QrIcon,
  Copy,
  Check,
  Edit3,
  Trash2,
} from "lucide-react";
import { formatWhen } from "@/lib/time";
import { api } from "@/lib/api-client";
import { useToasts } from "@/components/ui/toast";
import { FITNESS_CATEGORIES, DELIVERY_MODES } from "@/components/fitness/create-package-modal";

interface SessionItem {
  id: string;
  title: string;
  category: string;
  description: string;
  deliveryMode: string;
  startsAt: string;
  endsAt: string;
  capacity: number;
  bookedCount: number;
  priceMinor?: number;
  status: string;
  location?: string | null;
  instructions?: string | null;
}

interface UpcomingSessionsViewProps {
  initialSessions: SessionItem[];
}

export function UpcomingSessionsView({ initialSessions }: UpcomingSessionsViewProps) {
  const router = useRouter();
  const push = useToasts((state) => state.push);
  const [sessions, setSessions] = useState<SessionItem[]>(initialSessions);
  const [isPending, startTransition] = useTransition();

  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  // New session modal form state
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<string>(FITNESS_CATEGORIES[0]);
  const [description, setDescription] = useState("");
  const [deliveryMode, setDeliveryMode] = useState<string>("STUDIO");
  const [date, setDate] = useState(() => new Date(Date.now() + 86400000).toISOString().slice(0, 10));
  const [startTime, setStartTime] = useState("09:00");
  const [endTime, setEndTime] = useState("10:00");
  const [capacity, setCapacity] = useState(1);
  const [location, setLocation] = useState("");
  const [price, setPrice] = useState("");
  const [sessionCode, setSessionCode] = useState(() => `SES-FIT-${Math.random().toString(36).slice(2, 8).toUpperCase()}`);
  const [qrDataUrl, setQrDataUrl] = useState("");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    void QRCode.toDataURL(sessionCode, {
      width: 240,
      margin: 1,
      color: { dark: "#0f172a", light: "#ffffff" },
    }).then(setQrDataUrl);
  }, [sessionCode]);
  const [formError, setFormError] = useState("");

  const totalCount = sessions.length;
  const scheduledCount = sessions.filter((s) => s.status === "SCHEDULED").length;
  const inProgressCount = sessions.filter((s) => s.status === "IN_PROGRESS").length;
  const completedCount = sessions.filter((s) => s.status === "COMPLETED").length;

  const filtered = sessions.filter((s) => {
    if (statusFilter !== "ALL" && s.status !== statusFilter) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      if (!s.title.toLowerCase().includes(q) && !s.category.toLowerCase().includes(q)) return false;
    }
    return true;
  });

  const handleAction = (sessionId: string, action: "start" | "complete" | "cancel" | "delete") => {
    startTransition(async () => {
      try {
        await api(`/api/fitness/trainer/sessions/${sessionId}`, {
          method: "POST",
          body: JSON.stringify({ action, reason: action === "cancel" ? "Trainer cancelled session" : undefined }),
        });
        if (action === "delete") {
          setSessions((prev) => prev.filter((s) => s.id !== sessionId));
          push("Session deleted.", "ok");
          return;
        }
        setSessions((prev) =>
          prev.map((s) =>
            s.id === sessionId
              ? {
                  ...s,
                  status: action === "start" ? "IN_PROGRESS" : action === "complete" ? "COMPLETED" : "CANCELLED",
                }
              : s
          )
        );
        push(`Session ${action === "start" ? "started" : action === "complete" ? "completed" : "cancelled"}.`, "ok");
      } catch (err: unknown) {
        push((err instanceof Error ? err.message : null) || `Failed to ${action} session.`, "err");
      }
    });
  };

  const openEditModal = (s: SessionItem) => {
    const startDt = new Date(s.startsAt);
    const endDt = new Date(s.endsAt);
    const istDate = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(startDt);
    const istTime = (dt: Date) =>
      new Intl.DateTimeFormat("en-GB", {
        timeZone: "Asia/Kolkata",
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
      }).format(dt);
    setEditingId(s.id);
    setTitle(s.title);
    setCategory(s.category);
    setDescription(s.description);
    setDeliveryMode(s.deliveryMode);
    setDate(istDate);
    setStartTime(istTime(startDt));
    setEndTime(istTime(endDt));
    setCapacity(s.capacity);
    setPrice(s.priceMinor && s.priceMinor > 0 ? String(s.priceMinor / 100) : "");
    setLocation(s.location || "");
    setFormError("");
    setIsModalOpen(true);
  };

  const handleCreateSession = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setFormError("Session title is required.");
      return;
    }
    const todayIso = new Intl.DateTimeFormat("en-CA", { year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
    if (!date || date < todayIso) {
      setFormError("Please select today or a future date.");
      return;
    }
    const startDt = new Date(`${date}T${startTime}:00`);
    const endDt = new Date(`${date}T${endTime}:00`);
    if (Number.isNaN(startDt.getTime()) || startDt.getTime() <= Date.now()) {
      setFormError("The session start time must be in the future.");
      return;
    }
    if (Number.isNaN(endDt.getTime()) || endDt <= startDt) {
      setFormError("End time must be after the start time.");
      return;
    }
    setFormError("");

    startTransition(async () => {
      try {
        const created = await api<SessionItem>("/api/fitness/trainer/sessions", {
          method: "POST",
          body: JSON.stringify({
            id: editingId || undefined,
            title: title.trim(),
            category,
            description: description.trim() || `${title.trim()} personal training slot.`,
            sessionType: "PERSONAL",
            deliveryMode,
            date,
            startTime,
            endTime,
            capacity: Number(capacity),
            price: price.trim() || "0",
            location: location.trim() || undefined,
            bookable: true,
          }),
        });

        setSessions((prev) =>
          editingId ? prev.map((item) => (item.id === editingId ? created : item)) : [created, ...prev]
        );
        setEditingId(null);
        setIsModalOpen(false);
        push(
          editingId ? "Coaching session updated successfully!" : "Coaching session scheduled successfully!",
          "ok"
        );
      } catch (err: unknown) {
        setFormError((err instanceof Error ? err.message : null) || "Failed to schedule session.");
      }
    });
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-500 mb-1">
            <span>Trainer Studio</span>
            <span>/</span>
            <span className="text-[var(--primary-button)] font-bold">Upcoming Sessions</span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Coaching Sessions & Batches
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Schedule future personal training slots, live coaching batches, and track session status.
          </p>
        </div>

        <button
          onClick={() => setIsModalOpen(true)}
          className="inline-flex items-center gap-1.5 self-start sm:self-auto rounded-xl bg-[var(--primary-button)] px-4 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-[var(--primary-button-hover)] transition"
        >
          <Plus className="h-4 w-4" />
          Schedule Session
        </button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <span className="text-[10px] uppercase font-bold text-slate-500 block">Total Scheduled</span>
          <span className="text-2xl font-black text-slate-900 mt-1 block">{totalCount}</span>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <span className="text-[10px] uppercase font-bold text-rose-600 block">Upcoming Slots</span>
          <span className="text-2xl font-black text-rose-700 mt-1 block">{scheduledCount}</span>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <span className="text-[10px] uppercase font-bold text-blue-700 block">In Progress</span>
          <span className="text-2xl font-black text-blue-800 mt-1 block">{inProgressCount}</span>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <span className="text-[10px] uppercase font-bold text-emerald-700 block">Completed</span>
          <span className="text-2xl font-black text-emerald-800 mt-1 block">{completedCount}</span>
        </div>
      </div>

      {/* Search and Filter */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs flex flex-col md:flex-row items-stretch md:items-center gap-3">
        <div className="relative flex-1 min-w-0">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by session title or category..."
            className="w-full rounded-xl border border-slate-200 pl-9 pr-3 py-2 text-xs font-medium focus:border-[var(--primary-button)] focus:outline-none"
          />
        </div>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="w-full md:w-auto shrink-0 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 focus:border-[var(--primary-button)] focus:outline-none"
        >
          <option value="ALL">All Statuses</option>
          <option value="SCHEDULED">Upcoming / Scheduled</option>
          <option value="IN_PROGRESS">In Progress</option>
          <option value="COMPLETED">Completed</option>
        </select>
      </div>

      {/* Sessions Grid */}
      {filtered.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-slate-200 bg-white p-12 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-50 text-[var(--primary-button)] mb-3">
            <CalendarIcon className="h-6 w-6" />
          </div>
          <h3 className="text-sm font-bold text-slate-900">No Coaching Sessions Found</h3>
          <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
            {sessions.length === 0
              ? "You haven't scheduled any upcoming coaching slots yet. Click 'Schedule Session' to open available times."
              : "No sessions match your filter criteria."}
          </p>
          {sessions.length === 0 && (
            <button
              onClick={() => setIsModalOpen(true)}
              className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-[var(--primary-button)] px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-[var(--primary-button-hover)] transition"
            >
              <Plus className="h-4 w-4" />
              Schedule First Session
            </button>
          )}
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {filtered.map((s) => (
            <div
              key={s.id}
              className="flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs transition hover:shadow-sm"
            >
              <div>
                <div className="flex items-center justify-between gap-2 mb-2">
                  <span className="rounded-full bg-rose-50 px-2.5 py-0.5 text-[10px] font-bold text-[var(--primary-button)] uppercase tracking-wider border border-rose-100">
                    {s.category}
                  </span>
                  <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                    s.status === "SCHEDULED"
                      ? "bg-rose-50 text-rose-700 border border-rose-200"
                      : s.status === "IN_PROGRESS"
                      ? "bg-blue-50 text-blue-700 border border-blue-200"
                      : "bg-slate-100 text-slate-600 border border-slate-200"
                  }`}>
                    {s.status}
                  </span>
                </div>

                <h3 className="text-base font-bold text-slate-900 line-clamp-1">{s.title}</h3>
                <p className="text-xs text-slate-500 mt-1 line-clamp-2">{s.description}</p>

                <div className="mt-4 rounded-xl bg-slate-50 p-2.5 text-xs border border-slate-100 space-y-1">
                  <div className="flex justify-between">
                    <span className="text-slate-400">Scheduled Time</span>
                    <span className="font-semibold text-slate-800">{formatWhen(s.startsAt)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Delivery Mode</span>
                    <span className="font-semibold text-slate-800">{s.deliveryMode}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Capacity</span>
                    <span className="font-semibold text-slate-800">
                      {s.bookedCount} / {s.capacity} booked
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Price</span>
                    <span className="font-bold text-slate-900">
                      {s.priceMinor && s.priceMinor > 0 ? `₹${(s.priceMinor / 100).toFixed(0)}` : "Free"}
                    </span>
                  </div>
                </div>
              </div>

              <div className="mt-5 pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  {s.status === "SCHEDULED" && (
                    <>
                      <button
                        onClick={() => handleAction(s.id, "start")}
                        disabled={isPending}
                        className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-700 transition"
                      >
                        <Play className="h-3 w-3" />
                        Start
                      </button>
                      <button
                        type="button"
                        onClick={() => openEditModal(s)}
                        disabled={isPending}
                        className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition"
                      >
                        <Edit3 className="h-3 w-3" />
                        Edit
                      </button>
                      <button
                        onClick={() => handleAction(s.id, "cancel")}
                        disabled={isPending}
                        className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-500 hover:bg-rose-50 hover:text-rose-600 transition"
                      >
                        Cancel
                      </button>
                    </>
                  )}

                  {s.status === "IN_PROGRESS" && (
                    <button
                      onClick={() => handleAction(s.id, "complete")}
                      disabled={isPending}
                      className="inline-flex items-center justify-center gap-1 rounded-xl bg-blue-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-blue-700 transition"
                    >
                      <CheckSquare className="h-3.5 w-3.5" />
                      Complete Session
                    </button>
                  )}

                  {s.status === "COMPLETED" && (
                    <span className="text-xs text-slate-400 italic">Session marked complete</span>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => handleAction(s.id, "delete")}
                  disabled={isPending}
                  className="inline-flex items-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-bold text-rose-600 hover:bg-rose-100 transition"
                  title="Delete Session"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Schedule Session Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
          <div className="relative w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-3xl bg-white p-5 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  {editingId ? "Edit Coaching Session" : "Schedule Coaching Session"}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">Create a bookable personal training slot or session batch.</p>
              </div>
              <button
                onClick={() => setIsModalOpen(false)}
                className="rounded-xl p-1.5 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleCreateSession} className="mt-4 space-y-3.5 text-xs">
              {formError && (
                <div className="rounded-xl bg-rose-50 border border-rose-200 p-2.5 text-rose-700 flex items-center gap-2">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  <span>{formError}</span>
                </div>
              )}

              <div>
                <label className="font-bold text-slate-700 block mb-1">Session Title *</label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. 1-on-1 Strength & Conditioning"
                  className="w-full rounded-xl border border-slate-200 p-2.5 text-xs font-medium focus:border-[var(--primary-button)] focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Category</label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-white p-2.5 text-xs font-medium focus:border-[var(--primary-button)] focus:outline-none"
                  >
                    {FITNESS_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="font-bold text-slate-700 block mb-1">Delivery Mode</label>
                  <select
                    value={deliveryMode}
                    onChange={(e) => setDeliveryMode(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-white p-2.5 text-xs font-medium focus:border-[var(--primary-button)] focus:outline-none"
                  >
                    <option value="STUDIO">Studio / Training Space</option>
                    <option value="ONLINE">Online 1-on-1</option>
                    <option value="AT_HOME">At-Home Training</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Date</label>
                  <input
                    type="date"
                    min={new Intl.DateTimeFormat("en-CA", { year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date())}
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 p-2 text-xs font-medium focus:border-[var(--primary-button)] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Start Time</label>
                  <input
                    type="time"
                    value={startTime}
                    onChange={(e) => setStartTime(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 p-2 text-xs font-medium focus:border-[var(--primary-button)] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">End Time</label>
                  <input
                    type="time"
                    value={endTime}
                    onChange={(e) => setEndTime(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 p-2 text-xs font-medium focus:border-[var(--primary-button)] focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Max Capacity (Participants)</label>
                  <input
                    type="number"
                    min={1}
                    max={50}
                    value={capacity}
                    onChange={(e) => setCapacity(Number(e.target.value))}
                    className="w-full rounded-xl border border-slate-200 p-2.5 text-xs font-medium focus:border-[var(--primary-button)] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Price (₹)</label>
                  <input
                    type="number"
                    min={0}
                    value={price}
                    onChange={(e) => setPrice(e.target.value)}
                    placeholder="e.g. 500"
                    className="w-full rounded-xl border border-slate-200 p-2.5 text-xs font-medium focus:border-[var(--primary-button)] focus:outline-none"
                  />
                </div>
              </div>

              {deliveryMode.toLowerCase().includes("online") ? (
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Meeting Link</label>
                  <input
                    type="url"
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    placeholder="https://meet.google.com/..."
                    className="w-full rounded-xl border border-slate-200 p-2.5 text-xs font-medium focus:border-[var(--primary-button)] focus:outline-none"
                  />
                </div>
              ) : null}

              <div className="rounded-2xl border border-slate-200/90 bg-gradient-to-br from-slate-50/80 to-slate-100/40 p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-700 flex items-center gap-1.5">
                    <QrIcon className="h-4 w-4 text-[var(--primary-button)]" />
                    Auto-Generated Session Code & Attendance QR
                  </span>
                  <span className="rounded-md bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700 border border-emerald-200">
                    Auto-Generated
                  </span>
                </div>

                <div className="flex flex-col sm:flex-row items-center gap-4 bg-white rounded-xl border border-slate-200 p-4">
                  <div className="flex flex-col items-center justify-center rounded-xl border border-slate-200 bg-slate-50 p-2.5 shrink-0 shadow-xs">
                    {qrDataUrl ? (
                      <img
                        src={qrDataUrl}
                        alt={`QR Code for ${sessionCode}`}
                        className="h-28 w-28 rounded-lg object-contain"
                      />
                    ) : (
                      <div className="h-28 w-28 flex items-center justify-center text-slate-400">
                        <RefreshCw className="h-6 w-6 animate-spin" />
                      </div>
                    )}
                    <span className="mt-1.5 text-[9px] font-mono text-slate-400">Stable Payload</span>
                  </div>

                  <div className="space-y-2 flex-1 w-full text-center sm:text-left">
                    <div>
                      <p className="text-[11px] text-slate-500">Unique Session Attendance Code</p>
                      <p className="font-mono text-lg font-black tracking-wider text-[var(--navy)]">
                        {sessionCode}
                      </p>
                    </div>
                    <p className="text-[11px] text-slate-500 leading-relaxed">
                      This permanent code and QR are embedded into the session. Members will scan this QR or type the code to mark attendance.
                    </p>

                    <div className="flex flex-wrap items-center gap-2 pt-1 justify-center sm:justify-start">
                      <button
                        type="button"
                        onClick={() => {
                          void navigator.clipboard.writeText(sessionCode);
                          setCopied(true);
                          setTimeout(() => setCopied(false), 1800);
                        }}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-100 transition"
                      >
                        {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                        {copied ? "Copied!" : "Copy Code"}
                      </button>

                      <button
                        type="button"
                        onClick={() => setSessionCode(`SES-FIT-${Math.random().toString(36).slice(2, 8).toUpperCase()}`)}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-100 transition"
                      >
                        <RefreshCw className="h-3.5 w-3.5 text-slate-500" />
                        Generate New
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              <div className="mt-5 pt-3 border-t border-slate-100 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isPending}
                  className="rounded-xl bg-[var(--primary-button)] px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-[var(--primary-button-hover)] transition disabled:opacity-50"
                >
                  {isPending ? "Submitting..." : "Submit Class"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

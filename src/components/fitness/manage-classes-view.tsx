"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Dumbbell,
  Plus,
  Search,
  Filter,
  Users,
  Calendar,
  Clock,
  XCircle,
  X,
  AlertCircle,
  Play,
  RotateCcw,
} from "lucide-react";
import { formatPaise } from "@/lib/money";
import { formatWhen } from "@/lib/time";
import { api } from "@/lib/api-client";
import { useToasts } from "@/components/ui/toast";
import { FITNESS_CATEGORIES } from "@/components/fitness/create-package-modal";

interface FitnessClassItem {
  id: string;
  title: string;
  category: string;
  description: string;
  mode: string;
  startsAt: string;
  endsAt: string;
  capacity: number;
  bookedCount: number;
  feeMinor: number;
  status: string;
  active: boolean;
  location?: string | null;
  instructions?: string | null;
}

interface ManageClassesViewProps {
  initialClasses: FitnessClassItem[];
}

export function ManageClassesView({ initialClasses }: ManageClassesViewProps) {
  const router = useRouter();
  const push = useToasts((state) => state.push);
  const [classes, setClasses] = useState<FitnessClassItem[]>(initialClasses);
  const [isPending, startTransition] = useTransition();

  const [searchQuery, setSearchQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("ALL");
  const [isModalOpen, setIsModalOpen] = useState(false);

  // Modal form state
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<string>(FITNESS_CATEGORIES[0]);
  const [description, setDescription] = useState("");
  const [deliveryMode, setDeliveryMode] = useState("STUDIO");
  const [startDate, setStartDate] = useState(() => new Date(Date.now() + 86400000).toISOString().slice(0, 10));
  const [startTime, setStartTime] = useState("07:00");
  const [endTime, setEndTime] = useState("08:00");
  const [capacity, setCapacity] = useState(15);
  const [price, setPrice] = useState("499");
  const [location, setLocation] = useState("");
  const [instructions, setInstructions] = useState("");
  const [formError, setFormError] = useState("");

  const totalClasses = classes.length;
  const activeClasses = classes.filter((c) => c.active && c.status === "SCHEDULED").length;
  const totalEnrolled = classes.reduce((sum, c) => sum + c.bookedCount, 0);

  const filtered = classes.filter((c) => {
    if (categoryFilter !== "ALL" && c.category !== categoryFilter) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      if (!c.title.toLowerCase().includes(q) && !c.description.toLowerCase().includes(q)) return false;
    }
    return true;
  });

  const handleCancelClass = (classId: string) => {
    if (!confirm("Are you sure you want to cancel this class? All enrolled members will be refunded.")) return;
    startTransition(async () => {
      try {
        await api(`/api/fitness/trainer/classes/${classId}`, {
          method: "POST",
          body: JSON.stringify({ action: "cancel", reason: "Trainer cancelled schedule" }),
        });
        setClasses((prev) =>
          prev.map((c) => (c.id === classId ? { ...c, status: "CANCELLED", active: false } : c))
        );
        push("Class occurrence cancelled and enrolled seats refunded.", "ok");
      } catch (err: unknown) {
        push((err instanceof Error ? err.message : null) || "Failed to cancel class.", "err");
      }
    });
  };

  const handleCreateClass = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setFormError("Class name is required.");
      return;
    }
    const todayIso = new Intl.DateTimeFormat("en-CA", { year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
    if (!startDate || startDate < todayIso) {
      setFormError("Please select today or a future date.");
      return;
    }
    const startDt = new Date(`${startDate}T${startTime}:00`);
    const endDt = new Date(`${startDate}T${endTime}:00`);
    if (Number.isNaN(startDt.getTime()) || startDt.getTime() <= Date.now()) {
      setFormError("The class start time must be in the future.");
      return;
    }
    if (Number.isNaN(endDt.getTime()) || endDt <= startDt) {
      setFormError("End time must be after the start time.");
      return;
    }
    setFormError("");

    startTransition(async () => {
      try {
        const res = await api<{ count: number; items: FitnessClassItem[] }>("/api/fitness/trainer/classes", {
          method: "POST",
          body: JSON.stringify({
            title: title.trim(),
            category,
            description: description.trim() || `${title.trim()} group workout session.`,
            difficulty: "ALL_LEVELS",
            audience: "ADULTS",
            deliveryMode,
            startDate,
            startTime,
            endTime,
            capacity: Number(capacity),
            price: price.trim(),
            location: location.trim() || undefined,
            instructions: instructions.trim() || undefined,
          }),
        });

        if (res.items) {
          setClasses((prev) => [...res.items, ...prev]);
        }
        setIsModalOpen(false);
        push("Group fitness class scheduled successfully!", "ok");
      } catch (err: unknown) {
        setFormError((err instanceof Error ? err.message : null) || "Failed to schedule class.");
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
            <span className="text-[var(--primary-button)] font-bold">Manage Classes</span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Group Classes & Bootcamps
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Schedule recurring multi-seat fitness classes, manage capacity limits, and organize workouts.
          </p>
        </div>

        <button
          onClick={() => setIsModalOpen(true)}
          className="inline-flex items-center gap-1.5 self-start sm:self-auto rounded-xl bg-[var(--primary-button)] px-4 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-[var(--primary-button-hover)] transition"
        >
          <Plus className="h-4 w-4" />
          Create New Class
        </button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-3 gap-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <span className="text-[10px] uppercase font-bold text-slate-500 block">Total Classes</span>
          <span className="text-2xl font-black text-slate-900 mt-1 block">{totalClasses}</span>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <span className="text-[10px] uppercase font-bold text-[var(--primary-button)] block">Scheduled Upcoming</span>
          <span className="text-2xl font-black text-[var(--primary-button)] mt-1 block">{activeClasses}</span>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <span className="text-[10px] uppercase font-bold text-emerald-700 block">Enrolled Members</span>
          <span className="text-2xl font-black text-emerald-800 mt-1 block">{totalEnrolled}</span>
        </div>
      </div>

      {/* Search and Filters */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs flex flex-col md:flex-row items-stretch md:items-center gap-3">
        <div className="relative flex-1 min-w-0">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search classes by name or description..."
            className="w-full rounded-xl border border-slate-200 pl-9 pr-3 py-2 text-xs font-medium focus:border-[var(--primary-button)] focus:outline-none"
          />
        </div>

        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="w-full md:w-auto shrink-0 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 focus:border-[var(--primary-button)] focus:outline-none"
        >
          <option value="ALL">All Categories</option>
          {FITNESS_CATEGORIES.map((cat) => (
            <option key={cat} value={cat}>
              {cat}
            </option>
          ))}
        </select>
      </div>

      {/* Classes Grid */}
      {filtered.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-slate-200 bg-white p-12 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-50 text-[var(--primary-button)] mb-3">
            <Dumbbell className="h-6 w-6" />
          </div>
          <h3 className="text-sm font-bold text-slate-900">No Group Classes Found</h3>
          <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
            {classes.length === 0
              ? "You haven't scheduled any group workout classes yet. Click 'Create New Class' to open registrations."
              : "No classes match your filter criteria."}
          </p>
          {classes.length === 0 && (
            <button
              onClick={() => setIsModalOpen(true)}
              className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-[var(--primary-button)] px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-[var(--primary-button-hover)] transition"
            >
              <Plus className="h-4 w-4" />
              Schedule First Class
            </button>
          )}
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {filtered.map((c) => (
            <div
              key={c.id}
              className="flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs transition hover:shadow-sm"
            >
              <div>
                <div className="flex items-center justify-between gap-2 mb-2">
                  <span className="rounded-full bg-rose-50 px-2.5 py-0.5 text-[10px] font-bold text-[var(--primary-button)] uppercase tracking-wider border border-rose-100">
                    {c.category}
                  </span>
                  <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                    c.status === "SCHEDULED"
                      ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                      : "bg-slate-100 text-slate-600 border border-slate-200"
                  }`}>
                    {c.status}
                  </span>
                </div>

                <h3 className="text-base font-bold text-slate-900 line-clamp-1">{c.title}</h3>
                <p className="text-xs text-slate-500 mt-1 line-clamp-2">{c.description}</p>

                <div className="mt-4 rounded-xl bg-slate-50 p-2.5 text-xs border border-slate-100 space-y-1">
                  <div className="flex justify-between">
                    <span className="text-slate-400">Class Fee</span>
                    <span className="font-bold text-slate-900">{formatPaise(c.feeMinor)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Start Schedule</span>
                    <span className="font-semibold text-slate-800">{formatWhen(c.startsAt)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Mode</span>
                    <span className="font-semibold text-slate-800">{c.mode}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Enrolment</span>
                    <span className="font-semibold text-slate-800">
                      {c.bookedCount} / {c.capacity} enrolled
                    </span>
                  </div>
                </div>
              </div>

              <div className="mt-5 pt-3 border-t border-slate-100 flex items-center justify-between">
                <span className="text-xs text-slate-400 font-medium">
                  {Math.max(0, c.capacity - c.bookedCount)} seats available
                </span>

                {c.status === "SCHEDULED" && (
                  <button
                    onClick={() => handleCancelClass(c.id)}
                    disabled={isPending}
                    className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-500 hover:bg-rose-50 hover:text-rose-600 transition"
                  >
                    Cancel Class
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Create Class Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
          <div className="relative w-full max-w-lg rounded-3xl bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-base font-bold text-slate-900">Create Group Class</h3>
                <p className="text-xs text-slate-500 mt-0.5">Open multi-seat group fitness registrations.</p>
              </div>
              <button
                onClick={() => setIsModalOpen(false)}
                className="rounded-xl p-1.5 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleCreateClass} className="mt-4 space-y-3.5 text-xs">
              {formError && (
                <div className="rounded-xl bg-rose-50 border border-rose-200 p-2.5 text-rose-700 flex items-center gap-2">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  <span>{formError}</span>
                </div>
              )}

              <div>
                <label className="font-bold text-slate-700 block mb-1">Class Name *</label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Morning High-Intensity Bootcamp"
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
                    <option value="STUDIO">Studio Space</option>
                    <option value="ONLINE">Online Group Stream</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Date</label>
                  <input
                    type="date"
                    min={new Intl.DateTimeFormat("en-CA", { year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date())}
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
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
                  <label className="font-bold text-slate-700 block mb-1">Capacity (Max Seats)</label>
                  <input
                    type="number"
                    min={2}
                    max={100}
                    value={capacity}
                    onChange={(e) => setCapacity(Number(e.target.value))}
                    className="w-full rounded-xl border border-slate-200 p-2.5 text-xs font-medium focus:border-[var(--primary-button)] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="font-bold text-slate-700 block mb-1">Price per Seat (₹)</label>
                  <input
                    type="text"
                    value={price}
                    onChange={(e) => setPrice(e.target.value)}
                    placeholder="499"
                    className="w-full rounded-xl border border-slate-200 p-2.5 text-xs font-medium focus:border-[var(--primary-button)] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Location Details (Optional)</label>
                <input
                  type="text"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder="Studio hall name or online meeting link"
                  className="w-full rounded-xl border border-slate-200 p-2.5 text-xs font-medium focus:border-[var(--primary-button)] focus:outline-none"
                />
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
                  {isPending ? "Scheduling..." : "Create Class Schedule"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, CalendarX2, MapPin } from "lucide-react";
import { AppError } from "@/lib/errors";
import { getSalon } from "@/server/services/glow-service";
import { GlowBooker } from "@/components/glow/glow-public";

export const dynamic = "force-dynamic";

export default async function SalonBookPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams?: Promise<{ serviceId?: string; offerId?: string; packageId?: string }>;
}) {
  try {
    const { id } = await params;
    const query = searchParams ? await searchParams : {};
    const salon = await getSalon(id);
    const independent = salon.providerType === "INDEPENDENT";
    const selectedPackage = query.packageId ? salon.packages.find((p) => p.id === query.packageId) : undefined;
    const packageServiceId =
      selectedPackage && Array.isArray(selectedPackage.included) && selectedPackage.included[0] && typeof selectedPackage.included[0] === "object"
        ? (selectedPackage.included[0] as { serviceId?: string }).serviceId
        : undefined;
    const initialServiceId = query.serviceId || packageServiceId;

    return (
      <section className="mx-auto max-w-4xl space-y-6 px-4 py-8">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-[#fecdd3] bg-gradient-to-r from-[#fff1f2] via-white to-[#f5f0fa]/60 p-6 shadow-xs">
          <div className="space-y-1">
            <Link
              href={`/user/salon/view/${salon.id}/services`}
              className="inline-flex items-center gap-1.5 text-xs font-bold text-[#e11d48] hover:underline"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Services
            </Link>
            <h1 className="text-2xl font-black text-[#0f172a] sm:text-3xl">Book Appointment — {salon.name}</h1>
            <p className="inline-flex items-center gap-1 text-xs text-[#64748b]">
              <MapPin className="h-3.5 w-3.5 text-[#f43f5e]" />
              {salon.address}, {salon.city}
            </p>
          </div>
          <Link
            href={`/user/salon/view/${salon.id}`}
            className="rounded-xl border border-[#e2e8f0] bg-white px-4 py-2 text-xs font-bold text-[#0f172a] hover:border-[#fecdd3]"
          >
            {independent ? "View Stylist Profile" : "View Salon Profile"}
          </Link>
        </div>

        {!salon.acceptingBookings ? (
          <div className="rounded-3xl border border-[#fecdd3] bg-[#fff1f2]/60 p-8 text-center">
            <CalendarX2 className="mx-auto h-8 w-8 text-[#e11d48]" />
            <h2 className="mt-3 text-lg font-black text-[#0f172a]">Studio Currently Closed for Bookings</h2>
            <p className="mt-1 text-sm text-[#64748b]">
              {salon.name} is not accepting online appointments right now. Please check back later.
            </p>
          </div>
        ) : salon.services.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-[#e2e8f0] bg-white p-8 text-center">
            <p className="text-sm font-bold text-[#0f172a]">No active services available for booking.</p>
          </div>
        ) : (
          <GlowBooker
            salonId={salon.id}
            salonName={salon.name}
            initialServiceId={initialServiceId}
            initialOfferId={query.offerId}
            services={salon.services.map((service) => ({
              id: service.id,
              name: service.name,
              priceMinor: service.priceMinor,
              durationMin: service.durationMin,
              mode: service.mode,
              description: service.description,
              stylistId: service.stylistId,
            }))}
            stylists={salon.stylists.map((item) => ({ id: item.id, name: item.name, specialization: item.specialization }))}
            offers={salon.liveOffers.map((item) => ({
              id: item.id,
              title: item.title,
              percentOff: item.percentOff,
              discountKind: item.discountKind,
              discountMinor: item.discountMinor,
            }))}
          />
        )}
      </section>
    );
  } catch (error) {
    if (error instanceof AppError) notFound();
    throw error;
  }
}

import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Clock, MapPin, Scissors } from "lucide-react";
import { AppError } from "@/lib/errors";
import { formatPaise } from "@/lib/money";
import { normalizeImageIds } from "@/lib/glow-profile";
import { getSalon } from "@/server/services/glow-service";
import { GlowImageCarousel } from "@/components/glow/glow-image-carousel";

export const dynamic = "force-dynamic";

export default async function SalonServicesPage({ params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const salon = await getSalon(id);

    return (
      <section className="mx-auto max-w-6xl space-y-6 px-4 py-8">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-[#fecdd3] bg-gradient-to-r from-[#fff1f2] via-white to-[#f5f0fa]/60 p-6 shadow-xs">
          <div className="space-y-1">
            <Link
              href={salon.providerType === "INDEPENDENT" ? "/user/salons?providerType=INDEPENDENT" : "/user/salons"}
              className="inline-flex items-center gap-1.5 text-xs font-bold text-[#e11d48] hover:underline"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              {salon.providerType === "INDEPENDENT" ? "Back to Independent Stylists" : "Back to Salons"}
            </Link>
            <h1 className="text-2xl font-black text-[#0f172a] sm:text-3xl">{salon.name} — Beauty Services</h1>
            <p className="inline-flex items-center gap-1 text-xs text-[#64748b]">
              <MapPin className="h-3.5 w-3.5 text-[#f43f5e]" />
              {salon.address}, {salon.city}
            </p>
          </div>
          <Link
            href={`/user/salon/view/${salon.id}`}
            className="rounded-xl border border-[#e2e8f0] bg-white px-4 py-2 text-xs font-bold text-[#0f172a] hover:border-[#fecdd3]"
          >
            View Full Profile
          </Link>
        </div>

        {salon.services.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-[#e2e8f0] bg-white p-10 text-center">
            <Scissors className="mx-auto h-6 w-6 text-[#94a3b8]" />
            <p className="mt-2 text-sm font-bold text-[#0f172a]">No active services listed yet</p>
          </div>
        ) : (
          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {salon.services.map((service) => {
              const serviceImages = normalizeImageIds(service.imageFileIds, service.imageFileId);
              return (
                <article
                  key={service.id}
                  className="flex flex-col overflow-hidden rounded-3xl border border-[#e2e8f0] bg-white p-4 shadow-xs transition hover:border-[#fecdd3]"
                >
                  {serviceImages.length > 0 ? (
                    <GlowImageCarousel fileIds={serviceImages} alt={service.name} heightClass="h-44" className="mb-3" />
                  ) : null}
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="rounded-full bg-[#fff1f2] px-2.5 py-0.5 text-[10px] font-bold text-[#e11d48]">
                      {service.category}
                    </span>
                    <span className="rounded-full border border-[#e2e8f0] bg-[#f8fafc] px-2.5 py-0.5 text-[10px] font-semibold text-[#475569]">
                      {service.mode === "AT_HOME" ? "At-Home Service" : "In-Salon Service"}
                    </span>
                  </div>
                  <h2 className="mt-2 text-base font-black text-[#0f172a]">{service.name}</h2>
                  <p className="mt-1.5 line-clamp-3 text-xs text-[#64748b]">{service.description}</p>
                  <div className="mt-auto pt-4">
                    <div className="flex items-center justify-between border-t border-[#f1f5f9] pt-3 text-xs">
                      <span className="inline-flex items-center gap-1 font-semibold text-[#475569]">
                        <Clock className="h-3.5 w-3.5 text-[#f43f5e]" /> {service.durationMin} min
                      </span>
                      <span className="text-base font-black text-[#e11d48]">{formatPaise(service.priceMinor)}</span>
                    </div>
                    <Link
                      href={`/user/salon/view/${salon.id}/book?serviceId=${service.id}`}
                      className="mt-3 block w-full rounded-xl bg-[#f43f5e] px-3 py-2.5 text-center text-xs font-bold text-white transition hover:bg-[#e11d48]"
                    >
                      Book Appointment
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    );
  } catch (error) {
    if (error instanceof AppError) notFound();
    throw error;
  }
}

import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, MapPin, Package } from "lucide-react";
import { AppError } from "@/lib/errors";
import { formatPaise } from "@/lib/money";
import { normalizeImageIds } from "@/lib/glow-profile";
import { getSalon } from "@/server/services/glow-service";
import { GlowImageCarousel } from "@/components/glow/glow-image-carousel";

export const dynamic = "force-dynamic";

export default async function SalonPackagesPage({ params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const salon = await getSalon(id);
    const activePackages = salon.packages.filter((p) => p.validityDays > 0);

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
            <h1 className="text-2xl font-black text-[#0f172a] sm:text-3xl">{salon.name} — Beauty Packages</h1>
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

        {activePackages.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-[#e2e8f0] bg-white p-10 text-center">
            <Package className="mx-auto h-6 w-6 text-[#94a3b8]" />
            <p className="mt-2 text-sm font-bold text-[#0f172a]">No active packages listed yet</p>
          </div>
        ) : (
          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {activePackages.map((pack) => {
              const pkgImages = normalizeImageIds(pack.imageFileIds, pack.imageFileId);
              return (
                <article
                  key={pack.id}
                  className="flex flex-col overflow-hidden rounded-3xl border border-[#e2e8f0] bg-white p-4 shadow-xs transition hover:border-[#fecdd3]"
                >
                  {pkgImages.length > 0 ? (
                    <GlowImageCarousel fileIds={pkgImages} alt={pack.name} heightClass="h-44" className="mb-3" />
                  ) : null}
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded-full bg-[#f5f0fa] px-2.5 py-0.5 text-[10px] font-bold text-[#581c47]">
                      Valid for {pack.validityDays} days
                    </span>
                    <span className="text-base font-black text-[#e11d48]">{formatPaise(pack.priceMinor)}</span>
                  </div>
                  <h2 className="mt-2 text-base font-black text-[#0f172a]">{pack.name}</h2>
                  <p className="mt-1.5 line-clamp-3 text-xs text-[#64748b]">{pack.description}</p>
                  {pack.terms ? <p className="mt-1.5 text-[11px] text-[#64748b]">Terms: {pack.terms}</p> : null}
                  <div className="mt-auto pt-4">
                    <Link
                      href={`/user/salon/view/${salon.id}/book?packageId=${pack.id}`}
                      className="block w-full rounded-xl bg-[#f43f5e] px-3 py-2.5 text-center text-xs font-bold text-white transition hover:bg-[#e11d48]"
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

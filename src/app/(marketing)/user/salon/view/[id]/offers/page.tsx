import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, MapPin, Tag } from "lucide-react";
import { AppError } from "@/lib/errors";
import { normalizeImageIds } from "@/lib/glow-profile";
import { getSalon } from "@/server/services/glow-service";
import { GlowImageCarousel } from "@/components/glow/glow-image-carousel";

export const dynamic = "force-dynamic";

export default async function SalonOffersPage({ params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const salon = await getSalon(id);
    const now = Date.now();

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
            <h1 className="text-2xl font-black text-[#0f172a] sm:text-3xl">{salon.name} — Promotional Offers</h1>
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

        {salon.offers.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-[#e2e8f0] bg-white p-10 text-center">
            <Tag className="mx-auto h-6 w-6 text-[#94a3b8]" />
            <p className="mt-2 text-sm font-bold text-[#0f172a]">No promotional offers listed yet</p>
          </div>
        ) : (
          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {salon.offers.map((offer) => {
              const offerImages = normalizeImageIds(offer.imageFileIds, offer.imageFileId);
              const upcoming = Boolean(offer.startsAt && offer.startsAt.getTime() > now);
              const expired = Boolean(offer.endsAt && offer.endsAt.getTime() < now);
              const maxed = offer.usageLimit != null && offer.usedCount >= offer.usageLimit;
              const isClosed = expired || maxed || !offer.active;

              return (
                <article
                  key={offer.id}
                  className="flex flex-col overflow-hidden rounded-3xl border border-[#fecdd3] bg-[#fffbf8] p-4 shadow-xs"
                >
                  {offerImages.length > 0 ? (
                    <GlowImageCarousel fileIds={offerImages} alt={offer.title} heightClass="h-44" className="mb-3" />
                  ) : null}
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded-full bg-[#f43f5e] px-2.5 py-0.5 text-[11px] font-bold text-white">
                      {offer.percentOff}% OFF
                    </span>
                    {isClosed ? (
                      <span className="rounded-full bg-slate-200 px-2.5 py-0.5 text-[10px] font-bold text-slate-700 uppercase">Closed</span>
                    ) : upcoming ? (
                      <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[10px] font-bold text-amber-800 uppercase">Upcoming</span>
                    ) : (
                      <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[10px] font-bold text-emerald-800 uppercase">Active</span>
                    )}
                  </div>
                  <h2 className="mt-2 text-base font-black text-[#0f172a]">{offer.title}</h2>
                  <p className="mt-1.5 line-clamp-3 text-xs text-[#64748b]">{offer.description || "Limited-time studio promotion"}</p>
                  {offer.endsAt ? (
                    <p className="mt-1.5 text-[11px] font-semibold text-[#64748b]">
                      {isClosed ? "Ended on " : "Valid until "}
                      {new Date(offer.endsAt).toLocaleDateString("en-IN")}
                    </p>
                  ) : null}
                  <div className="mt-auto pt-4">
                    {isClosed ? (
                      <button
                        type="button"
                        disabled
                        className="w-full cursor-not-allowed rounded-xl bg-slate-200 px-3 py-2.5 text-xs font-bold text-slate-500"
                      >
                        Offer Closed
                      </button>
                    ) : (
                      <Link
                        href={`/user/salon/view/${salon.id}/book?offerId=${offer.id}`}
                        className="block w-full rounded-xl bg-[#f43f5e] px-3 py-2.5 text-center text-xs font-bold text-white transition hover:bg-[#e11d48]"
                      >
                        Book Appointment
                      </Link>
                    )}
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

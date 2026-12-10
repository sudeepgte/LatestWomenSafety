import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  Award,
  CheckCircle2,
  Clock,
  MapPin,
  Package,
  Scissors,
  ShieldCheck,
  Sparkles,
  Star,
  Tag,
  Users,
} from "lucide-react";
import { AppError } from "@/lib/errors";
import { formatPaise } from "@/lib/money";
import { getSalon } from "@/server/services/glow-service";

export const dynamic = "force-dynamic";

export default async function SalonPage({ params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const salon = await getSalon(id);
    const profile = salon.profile;
    const isDemo = salon.owner.isDemo || salon.isDemo;
    const independent = salon.providerType === "INDEPENDENT";
    const backHref = independent ? "/user/salons?providerType=INDEPENDENT" : "/user/salons";

    return (
      <section className="mx-auto w-full max-w-5xl space-y-6 px-4 py-8 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link href={backHref} className="inline-flex items-center gap-1.5 text-xs font-bold text-[#e11d48] hover:underline">
            <ArrowLeft className="h-3.5 w-3.5" />
            {independent ? "Back to Independent Stylists" : "Back to Salons"}
          </Link>
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href={`/user/salon/view/${salon.id}/services`}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#fecdd3] bg-white px-3.5 py-2 text-xs font-bold text-[#0f172a] shadow-xs transition hover:bg-[#fff1f2]"
            >
              <Scissors className="h-3.5 w-3.5 text-[#e11d48]" />
              Services ({salon.services.length})
            </Link>
            <Link
              href={`/user/salon/view/${salon.id}/offers`}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#fecdd3] bg-white px-3.5 py-2 text-xs font-bold text-[#0f172a] shadow-xs transition hover:bg-[#fff1f2]"
            >
              <Tag className="h-3.5 w-3.5 text-[#f43f5e]" />
              Offers ({salon.liveOffers.length})
            </Link>
            <Link
              href={`/user/salon/view/${salon.id}/packages`}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#fecdd3] bg-white px-3.5 py-2 text-xs font-bold text-[#0f172a] shadow-xs transition hover:bg-[#f5f0fa]"
            >
              <Package className="h-3.5 w-3.5 text-[#581c47]" />
              Packages ({salon.packages.length})
            </Link>
          </div>
        </div>

        {/* Hero Storefront Card */}
        <article className="overflow-hidden rounded-3xl border border-[#fecdd3]/80 bg-white shadow-sm">
          {salon.coverFileId ? (
            <div className="h-64 w-full overflow-hidden bg-[#f8fafc] sm:h-72">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`/api/files/${salon.coverFileId}`} alt={salon.name} className="h-full w-full object-cover" />
            </div>
          ) : (
            <div className="h-32 bg-gradient-to-r from-[#fff1f2] via-[#fffbf8] to-[#f5f0fa]" />
          )}
          <div className="p-6 sm:p-8">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`inline-flex items-center gap-1 rounded-full px-3 py-0.5 text-[11px] font-bold ${
                  independent ? "bg-[#f5f0fa] text-[#581c47]" : "bg-[#fff1f2] text-[#e11d48]"
                }`}
              >
                <Sparkles className="h-3 w-3" />
                {independent ? "Independent Stylist" : "Verified Salon"}
              </span>
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-[#059669]">
                <ShieldCheck className="h-3.5 w-3.5" /> Admin Approved
              </span>
              {isDemo ? (
                <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-bold text-amber-800">Demo Profile</span>
              ) : null}
              {profile.preferences.womenOnly ? (
                <span className="rounded-full border border-[#fecdd3] bg-[#fff1f2] px-2.5 py-0.5 text-[11px] font-bold text-[#9f1239]">
                  Women-Only Space
                </span>
              ) : null}
            </div>

            <h1 className="mt-3 text-3xl font-black tracking-tight text-[#0f172a] sm:text-4xl">{salon.name}</h1>
            <p className="mt-1 text-sm font-semibold text-[#475569]">
              {profile.identity.ownerName} · {profile.credentials.primary || salon.primarySpecialization || "Beauty & Wellness"}
            </p>

            <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-[#f1f5f9] pt-4 text-xs text-[#64748b]">
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="h-3.5 w-3.5 text-[#f43f5e]" />
                {salon.address}, {salon.city}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Award className="h-3.5 w-3.5 text-[#581c47]" />
                {salon.experienceYears} years experience
              </span>
              <span className="inline-flex items-center gap-1.5 font-semibold text-[#0f172a]">
                <Star className="h-3.5 w-3.5 text-amber-500" />
                {salon.ratingCount ? `${salon.ratingAverage} (${salon.ratingCount} reviews)` : "No reviews yet"}
              </span>
              <span className={salon.acceptingBookings ? "font-bold text-[#059669]" : "font-bold text-[#64748b]"}>
                {salon.acceptingBookings ? "● Accepting Bookings" : "● Currently Offline"}
              </span>
            </div>
          </div>
        </article>

        {/* About & Hygiene */}
        <article className="rounded-3xl border border-[#e2e8f0] bg-white p-6 shadow-xs sm:p-7">
          <h2 className="text-lg font-black text-[#0f172a]">About the Studio</h2>
          <p className="mt-2.5 whitespace-pre-wrap break-words text-sm leading-relaxed text-[#334155]">
            {profile.about.about || salon.description}
          </p>
          {profile.about.hygiene ? (
            <div className="mt-4 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 text-xs text-emerald-900">
              <p className="font-bold">Hygiene &amp; Safety Standards</p>
              <p className="mt-1 leading-relaxed">{profile.about.hygiene}</p>
            </div>
          ) : null}
        </article>

        {/* Services Menu */}
        <article className="rounded-3xl border border-[#e2e8f0] bg-white p-6 shadow-xs sm:p-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-black text-[#0f172a]">Services Menu ({salon.services.length})</h2>
            <Link href={`/user/salon/view/${salon.id}/services`} className="text-xs font-bold text-[#e11d48] hover:underline">
              View All Services →
            </Link>
          </div>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {salon.services.map((service) => (
              <div
                key={service.id}
                className="flex flex-col justify-between gap-3 rounded-2xl border border-[#e2e8f0] bg-[#f8fafc] p-4 transition hover:border-[#fecdd3]"
              >
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-extrabold text-[#0f172a]">{service.name}</p>
                    <span className="rounded-full bg-[#fff1f2] px-2.5 py-0.5 text-[10px] font-bold text-[#e11d48]">
                      {service.category}
                    </span>
                    <span className="rounded-full border border-[#e2e8f0] bg-white px-2.5 py-0.5 text-[10px] font-semibold text-[#475569]">
                      {service.mode === "AT_HOME" ? "At-Home Service" : "In-Salon Service"}
                    </span>
                  </div>
                  <p className="mt-1.5 break-words text-xs text-[#64748b]">{service.description}</p>
                </div>
                <div className="flex items-center justify-between border-t border-[#e2e8f0]/70 pt-2.5">
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#475569]">
                    <Clock className="h-3 w-3 text-[#f43f5e]" /> {service.durationMin} min
                  </span>
                  <span className="text-base font-black text-[#e11d48]">{formatPaise(service.priceMinor)}</span>
                </div>
              </div>
            ))}
          </div>
        </article>

        {/* Stylists */}
        {!independent && salon.stylists.length ? (
          <article className="rounded-3xl border border-[#e2e8f0] bg-white p-6 shadow-xs sm:p-7">
            <div className="flex items-center gap-2">
              <Users className="h-4 w-4 text-[#581c47]" />
              <h2 className="text-lg font-black text-[#0f172a]">Our Stylists</h2>
            </div>
            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {salon.stylists.map((item) => (
                <div key={item.id} className="flex items-center gap-3 rounded-2xl border border-[#e2e8f0] bg-[#f8fafc] p-3.5">
                  <div className="grid h-11 w-11 shrink-0 place-items-center overflow-hidden rounded-xl bg-[#ffe4e6] text-xs font-black text-[#e11d48]">
                    {item.photoFileId ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={`/api/files/${item.photoFileId}`} alt={item.name} className="h-full w-full object-cover" />
                    ) : (
                      item.name.slice(0, 1).toUpperCase()
                    )}
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-[#0f172a]">{item.name}</p>
                    <p className="truncate text-xs text-[#64748b]">
                      {item.specialization} · {item.experienceYears} yrs
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </article>
        ) : null}

        {/* Gallery */}
        {salon.gallery.length ? (
          <article className="rounded-3xl border border-[#e2e8f0] bg-white p-6 shadow-xs sm:p-7">
            <h2 className="text-lg font-black text-[#0f172a]">Portfolio Gallery</h2>
            <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
              {salon.gallery.map((image) => (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  key={image.id}
                  src={`/api/files/${image.fileId}`}
                  alt={image.caption || "Portfolio"}
                  className="h-40 w-full rounded-2xl border border-[#e2e8f0] object-cover"
                />
              ))}
            </div>
          </article>
        ) : null}

        {/* Studio Details */}
        <article className="rounded-3xl border border-[#e2e8f0] bg-white p-6 shadow-xs sm:p-7">
          <h2 className="text-lg font-black text-[#0f172a]">Studio Details</h2>
          <dl className="mt-4 grid gap-3 text-xs sm:grid-cols-3">
            <div className="rounded-2xl bg-[#f8fafc] p-4">
              <dt className="font-bold text-[#64748b] uppercase">Amenities</dt>
              <dd className="mt-1.5 font-semibold text-[#0f172a]">{profile.preferences.amenities.join(", ") || "Not listed"}</dd>
            </div>
            <div className="rounded-2xl bg-[#f8fafc] p-4">
              <dt className="font-bold text-[#64748b] uppercase">Payments Accepted</dt>
              <dd className="mt-1.5 font-semibold text-[#0f172a]">{profile.preferences.payments.join(", ") || "Not listed"}</dd>
            </div>
            <div className="rounded-2xl bg-[#f8fafc] p-4">
              <dt className="font-bold text-[#64748b] uppercase">Women-Only Policy</dt>
              <dd className="mt-1.5 flex items-center gap-1 font-semibold text-[#0f172a]">
                <CheckCircle2 className="h-3.5 w-3.5 text-[#059669]" />
                {profile.preferences.womenOnly ? "Yes — Women Only" : "Standard"}
              </dd>
            </div>
          </dl>
        </article>

        {/* Reviews */}
        <article className="rounded-3xl border border-[#e2e8f0] bg-white p-6 shadow-xs sm:p-7">
          <h2 className="text-lg font-black text-[#0f172a]">Verified Customer Reviews</h2>
          {salon.reviews.length === 0 ? (
            <p className="mt-2 text-sm text-[#64748b]">No verified reviews yet.</p>
          ) : (
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              {salon.reviews.map((review) => (
                <div key={review.id} className="rounded-2xl border border-[#e2e8f0] bg-[#f8fafc] p-4 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-[#0f172a]">{review.author}</span>
                    <span className="font-bold text-amber-600">{review.rating} ★</span>
                  </div>
                  <p className="mt-1.5 break-words text-[#334155]">{review.comment}</p>
                </div>
              ))}
            </div>
          )}
        </article>
      </section>
    );
  } catch (error) {
    if (error instanceof AppError) notFound();
    throw error;
  }
}

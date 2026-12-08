import { notFound } from "next/navigation";
import { Award, CheckCircle2, Clock, MapPin, Package, ShieldCheck, Sparkles, Star, Users } from "lucide-react";
import { AppError } from "@/lib/errors";
import { formatPaise } from "@/lib/money";
import { getSalon } from "@/server/services/glow-service";
import { GlowBooker } from "@/components/glow/glow-public";

export const dynamic = "force-dynamic";

export default async function SalonPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams?: Promise<{ serviceId?: string }>;
}) {
  try {
    const { id } = await params;
    const query = searchParams ? await searchParams : {};
    const salon = await getSalon(id);
    const profile = salon.profile;
    const isDemo = salon.owner.isDemo || salon.isDemo;
    const independent = salon.providerType === "INDEPENDENT";

    return (
      <section className="mx-auto w-full min-w-0 max-w-[1440px] px-4 py-6 sm:py-8 md:px-8">
        <div className="grid min-w-0 gap-6 lg:grid-cols-[minmax(0,1fr)_400px] lg:gap-8">
          {/* Left Storefront Details */}
          <div className="min-w-0 max-w-full space-y-5">
            {/* Hero Storefront Card */}
            <article className="overflow-hidden rounded-3xl border border-[#fecdd3]/80 bg-white shadow-xs">
              {salon.coverFileId ? (
                <div className="h-56 w-full overflow-hidden bg-[#f8fafc]">
                  <img src={`/api/files/${salon.coverFileId}`} alt={salon.name} className="h-full w-full object-cover" />
                </div>
              ) : (
                <div className="h-28 bg-gradient-to-r from-[#fff1f2] via-[#fffbf8] to-[#f5f0fa]" />
              )}
              <div className="p-6">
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

                <h1 className="mt-3 text-3xl font-black tracking-tight text-[#0f172a]">{salon.name}</h1>
                <p className="mt-1 text-sm font-medium text-[#475569]">
                  {profile.identity.ownerName} · {profile.credentials.primary || salon.primarySpecialization || "Beauty & Wellness"}
                </p>

                <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-[#64748b]">
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5 text-[#f43f5e]" />
                    {salon.address}, {salon.city}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Award className="h-3.5 w-3.5 text-[#581c47]" />
                    {salon.experienceYears} years experience
                  </span>
                  <span className="inline-flex items-center gap-1 font-semibold text-[#0f172a]">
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
            <article className="rounded-3xl border border-[#e2e8f0] bg-white p-6 shadow-xs">
              <h2 className="text-lg font-black text-[#0f172a]">About the Studio</h2>
              <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-relaxed text-[#334155]">
                {profile.about.about || salon.description}
              </p>
              {profile.about.hygiene ? (
                <div className="mt-4 rounded-2xl border border-emerald-200 bg-emerald-50/60 p-3.5 text-xs text-emerald-900">
                  <p className="font-bold">Hygiene &amp; Safety Standards</p>
                  <p className="mt-1">{profile.about.hygiene}</p>
                </div>
              ) : null}
            </article>

            {/* Services Menu */}
            <article className="rounded-3xl border border-[#e2e8f0] bg-white p-6 shadow-xs">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-black text-[#0f172a]">Services Menu ({salon.services.length})</h2>
              </div>
              <div className="mt-4 grid gap-3">
                {salon.services.map((service) => (
                  <div
                    key={service.id}
                    className="flex flex-wrap items-start justify-between gap-3 rounded-2xl border border-[#e2e8f0] bg-[#f8fafc] p-4 transition hover:border-[#fecdd3]"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-sm font-extrabold text-[#0f172a]">{service.name}</p>
                        <span className="rounded-full bg-[#fff1f2] px-2.5 py-0.5 text-[10px] font-bold text-[#e11d48]">
                          {service.category}
                        </span>
                        <span className="rounded-full bg-white px-2.5 py-0.5 text-[10px] font-semibold text-[#475569] border border-[#e2e8f0]">
                          {service.mode === "AT_HOME" ? "At-Home Service" : "In-Salon Service"}
                        </span>
                      </div>
                      <p className="mt-1 break-words text-xs text-[#64748b]">{service.description}</p>
                      <p className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-semibold text-[#475569]">
                        <Clock className="h-3 w-3 text-[#f43f5e]" /> {service.durationMin} min
                      </p>
                    </div>
                    <p className="shrink-0 text-base font-black text-[#e11d48]">{formatPaise(service.priceMinor)}</p>
                  </div>
                ))}
              </div>
            </article>

            {/* Packages & Offers */}
            {salon.packages.length || salon.liveOffers.length ? (
              <div className="grid gap-4 sm:grid-cols-2">
                {salon.packages.length ? (
                  <article className="rounded-3xl border border-[#e2e8f0] bg-white p-5 shadow-xs">
                    <div className="flex items-center gap-2">
                      <Package className="h-4 w-4 text-[#581c47]" />
                      <h2 className="text-base font-black text-[#0f172a]">Beauty Packages</h2>
                    </div>
                    <div className="mt-3 space-y-2.5">
                      {salon.packages.map((item) => (
                        <div key={item.id} className="rounded-2xl border border-[#e2e8f0] bg-[#f8fafc] p-3 text-xs">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-bold text-[#0f172a]">{item.name}</span>
                            <span className="font-black text-[#e11d48]">{formatPaise(item.priceMinor)}</span>
                          </div>
                          <p className="mt-0.5 text-[#64748b]">Valid for {item.validityDays} days</p>
                        </div>
                      ))}
                    </div>
                  </article>
                ) : null}

                {salon.liveOffers.length ? (
                  <article className="rounded-3xl border border-[#fecdd3] bg-[#fffbf8] p-5 shadow-xs">
                    <div className="flex items-center gap-2">
                      <Sparkles className="h-4 w-4 text-[#f43f5e]" />
                      <h2 className="text-base font-black text-[#0f172a]">Active Offers</h2>
                    </div>
                    <div className="mt-3 space-y-2.5">
                      {salon.liveOffers.map((item) => (
                        <div key={item.id} className="flex items-center justify-between gap-2 rounded-2xl border border-[#fecdd3] bg-white p-3 text-xs">
                          <span className="font-bold text-[#0f172a]">{item.title}</span>
                          <span className="rounded-full bg-[#f43f5e] px-2.5 py-0.5 text-[11px] font-bold text-white">
                            {item.percentOff}% OFF
                          </span>
                        </div>
                      ))}
                    </div>
                  </article>
                ) : null}
              </div>
            ) : null}

            {/* Stylists */}
            {!independent && salon.stylists.length ? (
              <article className="rounded-3xl border border-[#e2e8f0] bg-white p-6 shadow-xs">
                <div className="flex items-center gap-2">
                  <Users className="h-4 w-4 text-[#581c47]" />
                  <h2 className="text-lg font-black text-[#0f172a]">Our Stylists</h2>
                </div>
                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  {salon.stylists.map((item) => (
                    <div key={item.id} className="flex items-center gap-3 rounded-2xl border border-[#e2e8f0] bg-[#f8fafc] p-3">
                      <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#ffe4e6] text-xs font-black text-[#e11d48]">
                        {item.name.slice(0, 1).toUpperCase()}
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
              <article className="rounded-3xl border border-[#e2e8f0] bg-white p-6 shadow-xs">
                <h2 className="text-lg font-black text-[#0f172a]">Portfolio Gallery</h2>
                <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
                  {salon.gallery.map((image) => (
                    <img key={image.id} src={`/api/files/${image.fileId}`} alt={image.caption || "Portfolio"} className="h-36 w-full rounded-2xl object-cover" />
                  ))}
                </div>
              </article>
            ) : null}

            {/* Studio Details */}
            <article className="rounded-3xl border border-[#e2e8f0] bg-white p-6 shadow-xs">
              <h2 className="text-lg font-black text-[#0f172a]">Studio Details</h2>
              <dl className="mt-3 grid gap-3 text-xs sm:grid-cols-3">
                <div className="rounded-2xl bg-[#f8fafc] p-3.5">
                  <dt className="font-bold text-[#64748b] uppercase">Amenities</dt>
                  <dd className="mt-1 font-semibold text-[#0f172a]">{profile.preferences.amenities.join(", ") || "Not listed"}</dd>
                </div>
                <div className="rounded-2xl bg-[#f8fafc] p-3.5">
                  <dt className="font-bold text-[#64748b] uppercase">Payments Accepted</dt>
                  <dd className="mt-1 font-semibold text-[#0f172a]">{profile.preferences.payments.join(", ") || "Not listed"}</dd>
                </div>
                <div className="rounded-2xl bg-[#f8fafc] p-3.5">
                  <dt className="font-bold text-[#64748b] uppercase">Women-Only Policy</dt>
                  <dd className="mt-1 flex items-center gap-1 font-semibold text-[#0f172a]">
                    <CheckCircle2 className="h-3.5 w-3.5 text-[#059669]" />
                    {profile.preferences.womenOnly ? "Yes — Women Only" : "Standard"}
                  </dd>
                </div>
              </dl>
            </article>

            {/* Reviews */}
            <article className="rounded-3xl border border-[#e2e8f0] bg-white p-6 shadow-xs">
              <h2 className="text-lg font-black text-[#0f172a]">Verified Customer Reviews</h2>
              {salon.reviews.length === 0 ? (
                <p className="mt-2 text-sm text-[#64748b]">No verified reviews yet.</p>
              ) : (
                <div className="mt-3 space-y-3">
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
          </div>

          {/* Right Sticky Booker */}
          <div id="book" className="min-w-0 max-w-full scroll-mt-24 lg:sticky lg:top-20 lg:self-start">
            <GlowBooker
              salonId={salon.id}
              salonName={salon.name}
              initialServiceId={query.serviceId}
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
            />
          </div>
        </div>
      </section>
    );
  } catch (error) {
    if (error instanceof AppError) notFound();
    throw error;
  }
}

import { notFound } from "next/navigation";
import { AppError } from "@/lib/errors";
import { formatPaise } from "@/lib/money";
import { SalonBooker } from "@/components/forms/salon-booker";
import { getSalon } from "@/server/services/glow-service";

export const dynamic = "force-dynamic";

export default async function SalonPage({ params }: { params: Promise<{ id: string }> }) {
  try {
    const salon = await getSalon((await params).id);
    return (
      <section className="mx-auto grid max-w-6xl gap-6 px-4 py-10 lg:grid-cols-[1.3fr_1fr]">
        <article className="rounded-2xl bg-white p-6">
          <h1 className="text-3xl font-semibold">{salon.name} {salon.isDemo ? <span className="text-sm text-accent">Demo</span> : null}</h1>
          <p className="mt-2 text-muted">{salon.address}, {salon.city}</p>
          <p className="mt-4">{salon.description}</p>
          <p className="mt-3 text-sm">Hygiene: {salon.hygieneNotes}</p>
          <h2 className="mt-6 font-semibold">Services</h2>
          <ul className="mt-2 grid gap-2 text-sm">
            {salon.services.map((service) => <li key={service.id}>{service.name} · {service.category} · {service.durationMin} min · {formatPaise(service.priceMinor)}{service.stylist ? ` · ${service.stylist.name}` : ""}</li>)}
          </ul>
          {salon.offers.length ? <p className="mt-4 text-sm">Offer: {salon.offers.map((offer) => `${offer.title} (${offer.percentOff}% )`).join(", ")}</p> : null}
        </article>
        <SalonBooker salonId={salon.id} services={salon.services.map((service) => ({ id: service.id, name: service.name, stylistId: service.stylistId }))} />
      </section>
    );
  } catch (error) {
    if (error instanceof AppError) notFound();
    throw error;
  }
}

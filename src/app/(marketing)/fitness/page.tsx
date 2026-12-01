import Link from "next/link";
import { COACHING_CATEGORIES } from "@/lib/fitness-profile";
import { formatPaise } from "@/lib/money";
import { listTrainers } from "@/server/services/fitness-service";
import { prisma } from "@/server/database/prisma";

export const dynamic = "force-dynamic";
export const metadata = { title: "Fitness & Wellness" };

export default async function FitnessPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const raw = await searchParams;
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(raw)) if (value) query.set(key, value);
  const trainers = await listTrainers(query);
  const reviews = await prisma.review.groupBy({
    by: ["subjectUserId"],
    where: { module: "FITNESS", subjectUserId: { in: trainers.items.map((item) => item.userId) } },
    _avg: { rating: true },
    _count: true,
  });
  const ratingFor = new Map(reviews.map((row) => [row.subjectUserId, row]));

  return (
    <section className="mx-auto max-w-6xl px-4 py-10">
      <div className="rounded-3xl bg-[var(--rose-soft)] p-8">
        <p className="text-xs font-bold tracking-[0.16em] text-[var(--primary-button)]">FITNESS & WELLNESS</p>
        <h1 className="mt-2 text-4xl font-black text-[var(--navy)]">Find a verified coach</h1>
        <p className="mt-2 max-w-2xl text-sm text-[var(--text-dark)]">Browse approved Coach Studio profiles. Ratings appear only after a completed client review.</p>
      </div>
      <form className="mt-6 grid gap-3 md:grid-cols-3 lg:grid-cols-6" action="/fitness">
        <input className="rounded-xl border border-line px-3 py-2" name="q" placeholder="Search coaches" defaultValue={query.get("q") || ""} />
        <select className="rounded-xl border border-line px-3 py-2" name="specialization" defaultValue={query.get("specialization") || ""}>
          <option value="">All categories</option>
          {COACHING_CATEGORIES.map((item) => <option key={item}>{item}</option>)}
        </select>
        <input className="rounded-xl border border-line px-3 py-2" name="city" placeholder="City" defaultValue={query.get("city") || ""} />
        <select className="rounded-xl border border-line px-3 py-2" name="mode" defaultValue={query.get("mode") || ""}>
          <option value="">Any delivery</option>
          <option value="ONLINE">Online</option>
          <option value="IN_PERSON">In studio</option>
          <option value="BOTH">Hybrid</option>
        </select>
        <select className="rounded-xl border border-line px-3 py-2" name="experienceMin" defaultValue={query.get("experienceMin") || ""}>
          <option value="">Any experience</option>
          <option value="1">1+ years</option>
          <option value="3">3+ years</option>
          <option value="5">5+ years</option>
        </select>
        <select className="rounded-xl border border-line px-3 py-2" name="sort" defaultValue={query.get("sort") || ""}>
          <option value="">Name</option>
          <option value="price">Starting price</option>
          <option value="experience">Experience</option>
        </select>
        <input className="rounded-xl border border-line px-3 py-2" name="feeMax" placeholder="Max session fee in paise" defaultValue={query.get("feeMax") || ""} />
        <button className="bg-brand" type="submit">Search</button>
        <Link className="grid place-items-center rounded-xl border border-line text-sm font-semibold" href="/fitness">Clear filters</Link>
      </form>
      <p className="mt-4 text-sm text-muted">{trainers.total} approved coaches</p>
      <div className="mt-4 grid gap-4 md:grid-cols-3">
        {trainers.items.length === 0 ? <p className="text-sm text-muted">No approved coaches match these filters.</p> : trainers.items.map((trainer) => {
          const rating = ratingFor.get(trainer.userId);
          const photo = trainer.publicProfile.photoFileId ? `/api/media/${trainer.publicProfile.photoFileId}` : null;
          return (
            <article key={trainer.id} className="rounded-2xl border border-line bg-white p-5">
              <div className="flex gap-3">
                {photo ? <img src={photo} alt="" className="h-16 w-16 rounded-xl object-cover" /> : <div className="grid h-16 w-16 place-items-center rounded-xl bg-[var(--rose-soft)] font-bold text-[var(--primary-button)]">{trainer.user.name.slice(0, 1)}</div>}
                <div>
                  <h2 className="font-bold text-[var(--navy)]">{trainer.publicProfile.fullName || trainer.user.name}</h2>
                  <p className="text-sm text-muted">{trainer.publicProfile.designation}</p>
                  <p className="text-xs font-semibold text-emerald-700">Approved coach</p>
                </div>
              </div>
              <p className="mt-3 text-sm">{trainer.publicProfile.categories.slice(0, 3).join(" · ") || trainer.specializations}</p>
              <p className="mt-1 text-sm text-muted">{trainer.experienceYears} years · {trainer.publicProfile.location?.city || trainer.city} · {trainer.publicProfile.delivery.slice(0, 2).join(", ")}</p>
              <p className="mt-2 text-sm font-semibold">{formatPaise(trainer.startingPriceMinor)} starting</p>
              <p className="text-xs text-muted">{rating?._count ? `${rating._avg.rating?.toFixed(1)} from ${rating._count} reviews` : "No client reviews yet"}</p>
              <div className="mt-3 flex gap-3 text-sm font-semibold">
                <Link className="text-[var(--primary-button)]" href={`/fitness/trainer/${trainer.userId}`}>View profile</Link>
                <Link href={`/fitness/trainer/${trainer.userId}#book`}>Explore packages</Link>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}

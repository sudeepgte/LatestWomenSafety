import Link from "next/link";
import { requirePageUser } from "@/server/auth/page-guard";
import { listPublicCentres } from "@/server/services/martial-ops-service";
import { MARTIAL_DISCIPLINES } from "@/lib/martial-arts";
import { formatPaise } from "@/lib/money";

export const dynamic = "force-dynamic";
export const metadata = { title: "Martial Arts Centres | Fight D Fear" };

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requirePageUser(["MEMBER", "ADMIN", "SUPER_ADMIN"]);
  const params = await searchParams;
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) if (value) query.set(key, value);
  const data = await listPublicCentres(query);
  return (
    <section className="mx-auto max-w-6xl space-y-6 px-4 py-8">
      <div>
        <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#e11d48]">Martial Arts</p>
        <h1 className="mt-1 text-3xl font-black text-[#0f172a]">Find a centre</h1>
        <p className="mt-1 text-sm text-[#64748b]">Approved centres only. Ratings and fees come from recorded programs.</p>
      </div>
      <form className="grid gap-3 rounded-3xl bg-white p-4 md:grid-cols-4" action="/centres/allcentres">
        <input className="rounded-xl border px-3 py-2" name="q" placeholder="Centre or discipline" defaultValue={query.get("q") || ""} />
        <input className="rounded-xl border px-3 py-2" name="city" placeholder="City" defaultValue={query.get("city") || ""} />
        <select className="rounded-xl border px-3 py-2" name="discipline" defaultValue={query.get("discipline") || ""}><option value="">All disciplines</option>{MARTIAL_DISCIPLINES.map((item) => <option key={item}>{item}</option>)}</select>
        <select className="rounded-xl border px-3 py-2" name="mode" defaultValue={query.get("mode") || ""}><option value="">Any mode</option><option value="OFFLINE">Offline</option><option value="ONLINE">Online</option></select>
        <select className="rounded-xl border px-3 py-2" name="age" defaultValue={query.get("age") || ""}><option value="">Any age group</option><option value="ADULT_WOMEN">Adult women 18+</option><option value="WOMEN_ALL">Women only</option></select>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="womenOnly" value="1" defaultChecked={query.get("womenOnly") === "1"} /> Women-only</label>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="femaleInstructor" value="1" defaultChecked={query.get("femaleInstructor") === "1"} /> Female instructor reported</label>
        <button className="rounded-xl bg-[#f43f5e] px-4 py-2 text-sm font-semibold text-white" type="submit">Apply filters</button>
      </form>
      <div className="grid gap-4 md:grid-cols-3">
        {data.items.length === 0 ? <p className="text-sm text-[#64748b]">No approved centres match these filters.</p> : data.items.map((centre) => (
          <article key={centre.id} className="overflow-hidden rounded-3xl border border-[#e2e8f0] bg-white">
            <div className="h-36 bg-[linear-gradient(135deg,#fff1f2,#ffe4e6)]">
              {centre.coverFileId ? <img alt="" src={`/api/media/${centre.coverFileId}`} className="h-full w-full object-cover" /> : null}
            </div>
            <div className="space-y-2 p-4">
              <div className="flex items-center gap-3">
                <div className="grid h-12 w-12 place-items-center overflow-hidden rounded-xl bg-[#fff1f2] font-bold text-[#f43f5e]">{centre.logoFileId ? <img alt="" src={`/api/media/${centre.logoFileId}`} className="h-full w-full object-cover" /> : centre.name.slice(0, 1)}</div>
                <div>
                  <h2 className="font-bold text-[#0f172a]">{centre.name}</h2>
                  <p className="text-xs text-[#64748b]">{centre.city}{centre.state ? `, ${centre.state}` : ""} · Verified</p>
                </div>
              </div>
              <p className="text-xs text-[#334155]">{centre.disciplines.slice(0, 4).join(" · ") || "Disciplines listed on the profile"}</p>
              <p className="text-sm">{centre.rating === null ? "No reviews yet" : `${centre.rating} (${centre.reviewCount})`} · {centre.startingFeeMinor === null ? "Fee on request" : `From ${formatPaise(centre.startingFeeMinor)}`}</p>
              <div className="flex gap-2">
                <Link className="rounded-xl bg-[#f43f5e] px-3 py-2 text-xs font-bold text-white" href={`/centres/details/${centre.id}`}>View centre</Link>
                <Link className="rounded-xl border px-3 py-2 text-xs font-bold" href={`/centres/details/${centre.id}#programs`}>Explore programs</Link>
              </div>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}

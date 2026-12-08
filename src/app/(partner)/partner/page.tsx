import Link from "next/link";
import { MODULES } from "@/config/modules";
import { PARTNER_COPY } from "@/config/partners";
import { isPartner } from "@/lib/rbac";
import { getCurrentUser } from "@/server/auth/session";
import { resolveUserWorkspaceHref } from "@/server/auth/workspace-nav";
import { PublicChrome } from "@/components/layout/public-chrome";
import { ModuleIcon } from "@/components/common/module-icon";

export const dynamic = "force-dynamic";

export default async function PartnerHomePage() {
  const user = await getCurrentUser();
  const isSignedInPartner = Boolean(user && isPartner(user.role));
  const studioHref = user && isSignedInPartner ? await resolveUserWorkspaceHref(user) : "";

  return (
    <PublicChrome user={user}>
      <section className="bg-[var(--rose-soft)]">
        <div className="mx-auto max-w-3xl px-4 py-14 text-center md:px-8">
          <p className="text-xs font-bold tracking-[0.16em] text-[var(--primary-button)]">
            FIGHT D FEAR PARTNER PROGRAM
          </p>
          <h1 className="mt-3 text-3xl font-extrabold md:text-4xl">
            Grow Your Impact with Fight D Fear
          </h1>
          <p className="mt-4 text-sm text-[var(--text-dark)] md:text-base">
            Join a trusted community of professionals and businesses working together to empower women through healthcare, legal guidance, wellness, self-defense, events, and entrepreneurship.
          </p>
          {isSignedInPartner && studioHref ? (
            <div className="mt-6">
              <Link className="bg-brand inline-flex" href={studioHref}>
                Go to Partner Studio
              </Link>
            </div>
          ) : null}
        </div>
      </section>

      <section className="mx-auto grid max-w-[1440px] gap-4 px-4 py-12 md:grid-cols-2 md:px-8 xl:grid-cols-4">
        {MODULES.map((module) => {
          const copy = PARTNER_COPY[module.key];
          return (
            <article key={module.key} className="surface flex h-full flex-col overflow-hidden">
              <div className={`px-5 py-5 ${module.key === "DOCTORS" ? "bg-[var(--rose-soft)]" : "bg-[var(--bg-page)]"}`}>
                <span className="icon-tile">
                  <ModuleIcon moduleKey={module.key} />
                </span>
              </div>
              <div className="flex flex-1 flex-col p-5">
                <h2 className="text-lg font-semibold">{module.title}</h2>
                <p className="mt-2 flex-1 text-sm leading-6 text-muted">{copy.description}</p>
                <div className="mt-4 grid gap-2">
                  <Link className="bg-brand" href={module.registerHref}>
                    {copy.registerLabel}
                  </Link>
                  <Link className="btn-secondary" href={module.loginHref}>
                    {copy.loginLabel}
                  </Link>
                </div>
              </div>
            </article>
          );
        })}
      </section>
    </PublicChrome>
  );
}

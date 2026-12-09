import Link from "next/link";
import { ArrowRight, Briefcase, CalendarDays, Dumbbell, Scale, Shield, Sparkles, Stethoscope, TrendingUp } from "lucide-react";
import { MODULES, type ModuleKey } from "@/config/modules";
import { PARTNER_COPY } from "@/config/partners";
import { isPartner } from "@/lib/rbac";
import { getCurrentUser } from "@/server/auth/session";
import { resolveUserWorkspaceHref } from "@/server/auth/workspace-nav";
import { PublicChrome } from "@/components/layout/public-chrome";

export const dynamic = "force-dynamic";

const ROWS: Record<ModuleKey, { description: string; icon: typeof Stethoscope }> = {
  DOCTORS: { description: "Medical consultations and healthcare services.", icon: Stethoscope },
  LAWYERS: { description: "Legal consultations and professional guidance.", icon: Scale },
  FITNESS: { description: "Fitness coaching and wellness programs.", icon: Dumbbell },
  GLOW_SPACE: { description: "Beauty, salon and personal care services.", icon: Sparkles },
  MARTIAL_ARTS: { description: "Self-defense and confidence-building programs.", icon: Shield },
  EVENTS: { description: "Professional events and workshops.", icon: CalendarDays },
  ENTREPRENEURS: { description: "Business proposals and entrepreneurial opportunities.", icon: Briefcase },
  INVESTORS: { description: "Private investor program and eligible business proposals.", icon: TrendingUp },
};

export default async function PartnerHomePage() {
  const user = await getCurrentUser();
  const isSignedInPartner = Boolean(user && isPartner(user.role));
  const studioHref = user && isSignedInPartner ? await resolveUserWorkspaceHref(user) : "";

  return (
    <PublicChrome user={user}>
      <div className="fh fh-partner">
        <header className="fh-partner-hero">
          <div className="fh-partner-hero-inner">
            <p className="fh-partner-kicker">Fight D Fear Partner Program</p>
            <h1>Your Expertise. <em>Her Empowerment.</em></h1>
            <p>Choose your profession to register or access your existing account.</p>
            {isSignedInPartner && studioHref ? (
              <p><Link href={studioHref}>Open your professional workspace</Link></p>
            ) : null}
          </div>
        </header>

        <section className="fh-partner-wrap" aria-labelledby="partner-directory">
          <h2 id="partner-directory" className="sr-only">Professional registration directory</h2>
          <div className="fh-directory">
            {MODULES.map((module) => {
              const row = ROWS[module.key];
              const Icon = row.icon;
              const copy = PARTNER_COPY[module.key];
              return (
                <div key={module.key} className="fh-prow">
                  <span className="fh-prow-icon" aria-hidden="true"><Icon size={18} strokeWidth={1.75} /></span>
                  <div className="fh-prow-copy">
                    <h3>{module.title}</h3>
                    <p>{row.description}</p>
                  </div>
                  <div className="fh-prow-actions">
                    <Link className="fh-prow-in" href={module.loginHref} aria-label={copy.loginLabel}>
                      Sign In
                    </Link>
                    <Link className="fh-prow-reg" href={module.registerHref} aria-label={copy.registerLabel}>
                      Register <ArrowRight size={14} aria-hidden="true" />
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section className="fh-journey" aria-label="Begin your journey">
          <ol>
            <li><b>01</b><span>Create Account</span></li>
            <li><b>02</b><span>Complete Profile &amp; Applicable Verification</span></li>
            <li><b>03</b><span>Access Professional Workspace</span></li>
          </ol>
        </section>
      </div>
    </PublicChrome>
  );
}

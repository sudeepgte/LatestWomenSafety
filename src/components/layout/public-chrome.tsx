import Link from "next/link";
import { MODULES } from "@/config/modules";
import { PublicNavbar } from "@/components/navigation/public-navbar";
import { BrandLogo } from "@/components/common/brand-logo";
import type { PublicUser } from "@/server/auth/session";

export function PublicChrome({ user, children }: { user: PublicUser | null; children: React.ReactNode }) {
  return (
    <div className="min-h-screen">
      {process.env.APP_ENV === "development" ? (
        <div className="bg-[var(--navy)] px-4 py-2 text-center text-xs font-medium text-white/90">
          Development environment. Profiles marked Demo are fictional and are not licensed practitioners.
        </div>
      ) : null}
      <PublicNavbar user={user} />
      <main>{children}</main>
      <footer className="mt-20 bg-[var(--navy)] text-white">
        <div className="mx-auto grid max-w-[1440px] gap-8 px-4 py-14 md:grid-cols-4 md:px-8">
          <div>
            <BrandLogo variant="footer" />
            <p className="mt-3 text-sm text-white/75 leading-relaxed">Dedicated women healthcare, safety dispatch, legal advocacy, and leadership opportunities.</p>
          </div>
          <div>
            <p className="text-sm font-semibold text-white">Services</p>
            <div className="mt-3 grid gap-2 text-sm text-white/80">
              {MODULES.map((module) => <Link key={module.key} href={module.href}>{module.title}</Link>)}
            </div>
          </div>
          <div>
            <p className="text-sm font-semibold text-white">Partners</p>
            <div className="mt-3 grid gap-2 text-sm text-white/80">
              <Link href="/partner">Join as a partner</Link>
              <Link href="/doctors/login">Doctor login</Link>
              <Link href="/lawyer/login">Lawyer login</Link>
              <Link href="/salons/login">Provider login</Link>
            </div>
          </div>
          <div>
            <p className="text-sm font-semibold text-white">Company</p>
            <div className="mt-3 grid gap-2 text-sm text-white/80">
              <Link href="/about">About</Link>
              <Link href="/faq">FAQ</Link>
              <Link href="/support">Support</Link>
              <Link href="/contact">Contact</Link>
              <Link href="/terms">Terms and Conditions</Link>
              <Link href="/privacy">Privacy Policy</Link>
            </div>
          </div>
        </div>
        <p className="border-t border-white/10 px-4 py-4 text-center text-xs text-white/60">© {new Date().getFullYear()} Fight D Fear</p>
      </footer>
    </div>
  );
}

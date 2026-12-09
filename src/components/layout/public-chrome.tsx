import Link from "next/link";
import { PublicNavbar } from "@/components/navigation/public-navbar";
import type { PublicUser } from "@/server/auth/session";
import { resolveUserWorkspaceHref } from "@/server/auth/workspace-nav";

export async function PublicChrome({
  user,
  children,
  fontClass = "",
}: {
  user: PublicUser | null;
  children: React.ReactNode;
  fontClass?: string;
}) {
  const dashboardHref = user ? await resolveUserWorkspaceHref(user) : "";
  const year = new Date().getFullYear();
  return (
    <div className={`min-h-screen flex flex-col bg-[#fff8f7] ${fontClass}`} style={{ fontFamily: "var(--font-fh-sans), Outfit, sans-serif" }}>
      <PublicNavbar user={user} dashboardHref={dashboardHref} />
      <main className="flex-1">{children}</main>
      <footer className="fh-footer">
        <div className="fh-container">
          <div className="fh-footer-top">
            <div>
              <Link href="/" className="fh-footer-brand">
                <img src="/images/home/ref/logo.png" alt="FightDFear logo" />
                <strong>FightDFear</strong>
              </Link>
              <p className="fh-footer-tag">FightDFear · Empowering Every Woman</p>
            </div>
          </div>
          <div className="fh-footer-grid">
            <div>
              <h4>Platform</h4>
              <ul>
                <li><Link href="/">Home</Link></li>
                <li><Link href="/#fh-ecosystem">Services</Link></li>
                <li><Link href="/women-events">Events</Link></li>
                <li><Link href="/#android-app">Safety App</Link></li>
              </ul>
            </div>
            <div>
              <h4>Providers</h4>
              <ul>
                <li><Link href="/doctors">Women Doctors</Link></li>
                <li><Link href="/lawyers">Women Lawyers</Link></li>
                <li><Link href="/fitness">Fitness Trainers</Link></li>
                <li><Link href="/centres/allcentres">Self-Defense Centres</Link></li>
                <li><Link href="/user/salons">Glow Space Salons</Link></li>
                <li><Link href="/women-events/host/register">Event Hosts</Link></li>
              </ul>
            </div>
            <div>
              <h4>Company</h4>
              <ul>
                <li><Link href="/about">About Us</Link></li>
                <li><Link href="/contact">Contact Us</Link></li>
                <li><Link href="/entrepreneur">Women Entrepreneurs</Link></li>
                <li><Link href="/investor/register">Private Investor Registration</Link></li>
                <li><Link href="/privacy">Privacy Policy</Link></li>
              </ul>
            </div>
            <div>
              <h4>Stay Connected</h4>
              <div className="fh-news">
                <span style={{ flex: 1, padding: "12px 14px", fontSize: ".9rem" }}>Write to the Fight D Fear team</span>
                <Link href="/contact">Contact</Link>
              </div>
              <p className="fh-helplines">Helplines: <a href="tel:112">112</a> Emergency · <a href="tel:1091">1091</a> Women</p>
            </div>
          </div>
          <div className="fh-footer-bottom">
            <div>© {year} FightDFear. All rights reserved.</div>
            <div>
              <Link href="/privacy">Privacy Policy</Link>
              <Link href="/terms">Terms of Service</Link>
              <Link href="/contact">Contact Us</Link>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}

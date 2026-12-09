"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { OurPromiseSection } from "@/components/marketing/home/our-promise";

const HEART = "M12 21s-7.5-4.6-10-9.3C.4 8.4 2.3 4.5 6 4.5c2 0 3.3 1.1 4 2.3.7-1.2 2-2.3 4-2.3 3.7 0 5.6 3.9 4 7.2C19.5 16.4 12 21 12 21z";
const PLAN_KEY = "fdf.protectionPlan";
const SLIDES = [
  "Women's Safety & Empowerment Platform",
  "Healthcare, legal guidance and wellness designed around women.",
  "Build confidence, stay active and grow with a supportive community.",
];

const CHIPS = [
  { key: "selfdefense", label: "Self-Defense", href: "/centres/allcentres", group: "Safety" },
  { key: "legal", label: "Legal Help", href: "/lawyers", group: "Safety" },
  { key: "safety", label: "Safety App Information", href: "/#android-app", group: "Safety" },
  { key: "doctors", label: "Women Doctors", href: "/doctors", group: "Wellness" },
  { key: "fitness", label: "Fitness & Wellness", href: "/fitness", group: "Wellness" },
  { key: "salon", label: "Salon & Self-Care", href: "/user/salons", group: "Wellness" },
  { key: "community", label: "Women Events", href: "/women-events", group: "Wellness" },
  { key: "entrepreneur", label: "Entrepreneur Registration", href: "/entrepreneur/register", group: "Business" },
  { key: "proposals", label: "Business Proposals", href: "/entrepreneur", group: "Business" },
  { key: "eventsbiz", label: "Entrepreneurship Events", href: "/women-events", group: "Business" },
];

function HeartIcon() {
  return <svg viewBox="0 0 24 24" fill="currentColor"><path d={HEART} /></svg>;
}

function Arrow({ dir }: { dir: "prev" | "next" }) {
  return (
    <button type="button" className={`fh-arrow fh-arrow--${dir}`} aria-label={dir === "prev" ? "Previous" : "Next"}>
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
        <path d={dir === "prev" ? "M15 18l-6-6 6-6" : "M9 18l6-6-6-6"} />
      </svg>
    </button>
  );
}

function CalIcon() {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M16 3v4M8 3v4M3 10h18" /></svg>;
}

export function OriginalHome() {
  const rootRef = useRef<HTMLDivElement>(null);
  const [slide, setSlide] = useState(0);
  const [selected, setSelected] = useState<string[]>([]);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    try {
      const raw = JSON.parse(localStorage.getItem(PLAN_KEY) || "[]");
      if (Array.isArray(raw)) setSelected(raw.filter((key) => CHIPS.some((chip) => chip.key === key)));
    } catch { /* keep an empty plan if storage cannot be read */ }
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    try { localStorage.setItem(PLAN_KEY, JSON.stringify(selected)); } catch { /* preference lasts for this visit */ }
  }, [ready, selected]);

  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (media.matches) return;
    const timer = window.setInterval(() => setSlide((value) => (value + 1) % SLIDES.length), 5000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const nodes = [...root.querySelectorAll<HTMLElement>(".fh-reveal")];
    if (reduce || !("IntersectionObserver" in window)) {
      nodes.forEach((node) => node.classList.add("fh-in"));
      return;
    }
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("fh-in");
          observer.unobserve(entry.target);
        }
      });
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0.12 });
    nodes.forEach((node) => observer.observe(node));
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const cleanups: Array<() => void> = [];
    root.querySelectorAll<HTMLElement>(".fh-carousel").forEach((carousel) => {
      const track = carousel.querySelector<HTMLElement>(".fh-track");
      if (!track) return;
      const prev = carousel.querySelector<HTMLButtonElement>(".fh-arrow--prev");
      const next = carousel.querySelector<HTMLButtonElement>(".fh-arrow--next");
      const dotsBox = track.dataset.dots ? root.querySelector<HTMLElement>(`#${track.dataset.dots}`) : null;
      const progressBox = track.dataset.progress ? root.querySelector<HTMLElement>(`#${track.dataset.progress}`) : null;
      const visible = () => [...track.children].filter((child) => {
        const element = child as HTMLElement;
        return element.offsetParent !== null && !element.classList.contains("is-hidden");
      }) as HTMLElement[];
      const step = () => {
        const list = visible();
        if (!list.length) return track.clientWidth;
        const gap = parseFloat(getComputedStyle(track).columnGap || getComputedStyle(track).gap) || 0;
        return list[0].getBoundingClientRect().width + gap;
      };
      const update = () => {
        const max = track.scrollWidth - track.clientWidth - 2;
        if (prev) prev.disabled = track.scrollLeft <= 2;
        if (next) next.disabled = track.scrollLeft >= max;
        if (dotsBox) {
          const count = Math.max(1, Math.ceil((track.scrollWidth - 2) / Math.max(1, track.clientWidth)));
          if (dotsBox.children.length !== count) {
            dotsBox.replaceChildren(...Array.from({ length: count }, () => {
              const dot = document.createElement("span");
              dot.className = "fh-dot";
              return dot;
            }));
          }
          const current = max <= 0 ? 0 : Math.round((track.scrollLeft / max) * (count - 1));
          [...dotsBox.children].forEach((dot, index) => dot.classList.toggle("is-active", index === current));
        }
        if (progressBox) {
          const list = visible();
          if (progressBox.children.length !== list.length) {
            progressBox.replaceChildren(...Array.from({ length: list.length }, () => document.createElement("span")));
          }
          const mid = track.scrollLeft + track.clientWidth / 2;
          let best = 0;
          let bestDist = Infinity;
          list.forEach((element, index) => {
            const distance = Math.abs(element.offsetLeft + element.offsetWidth / 2 - mid);
            if (distance < bestDist) { bestDist = distance; best = index; }
          });
          [...progressBox.children].forEach((mark, index) => mark.classList.toggle("is-active", index === best));
        }
      };
      const onPrev = () => track.scrollBy({ left: -step(), behavior: reduce ? "auto" : "smooth" });
      const onNext = () => track.scrollBy({ left: step(), behavior: reduce ? "auto" : "smooth" });
      const onKey = (event: KeyboardEvent) => {
        if (event.key === "ArrowRight") { event.preventDefault(); track.scrollBy({ left: step(), behavior: reduce ? "auto" : "smooth" }); }
        if (event.key === "ArrowLeft") { event.preventDefault(); track.scrollBy({ left: -step(), behavior: reduce ? "auto" : "smooth" }); }
      };
      let frame = 0;
      const onScroll = () => { if (frame) return; frame = requestAnimationFrame(() => { frame = 0; update(); }); };
      prev?.addEventListener("click", onPrev);
      next?.addEventListener("click", onNext);
      track.addEventListener("keydown", onKey);
      track.addEventListener("scroll", onScroll, { passive: true });
      window.addEventListener("resize", update);
      update();
      cleanups.push(() => {
        prev?.removeEventListener("click", onPrev);
        next?.removeEventListener("click", onNext);
        track.removeEventListener("keydown", onKey);
        track.removeEventListener("scroll", onScroll);
        window.removeEventListener("resize", update);
        if (frame) cancelAnimationFrame(frame);
      });
    });
    const fund = root.querySelector<HTMLElement>(".fh-launch .fh-fund");
    const track = fund?.parentElement;
    if (fund && track) {
      const left = fund.offsetLeft - (track.clientWidth - fund.offsetWidth) / 2;
      if (left > 0) track.scrollLeft = left;
    }
    return () => cleanups.forEach((cleanup) => cleanup());
  }, []);

  function toggle(key: string) {
    setSelected((current) => current.includes(key) ? current.filter((item) => item !== key) : [...current, key]);
  }

  const chosen = CHIPS.filter((chip) => selected.includes(chip.key));

  return (
    <div className="fh" id="fhHome" ref={rootRef}>
      <section className="fh-hero" id="fh-hero" aria-label="FightDFear">
        <div className="fh-container">
          <div className="fh-hero-copy">
            <span className="fh-hero-kicker fh-reveal">Safety · Wellness · Growth</span>
            <h1 className="fh-reveal" data-delay="1"><span className="fh-shine">FightDFear</span></h1>
            <div className="fh-hero-slides fh-reveal" data-delay="2" aria-live="polite">
              {SLIDES.map((message, index) => (
                <p key={message} className={`fh-hero-slide${index === slide ? " is-active" : ""}`}>{message}</p>
              ))}
            </div>
            <div className="fh-hero-cta fh-reveal" data-delay="3">
              <a href="#fh-ecosystem" className="fh-btn fh-btn--primary">Explore Services</a>
              <Link href="/partner" className="fh-btn fh-btn--ghost">Join as Partner</Link>
            </div>
            <div className="fh-hero-dots fh-reveal" data-delay="4" role="tablist" aria-label="Hero messages">
              {SLIDES.map((message, index) => (
                <button key={message} type="button" className={`fh-dot${index === slide ? " is-active" : ""}`} aria-label={`Message ${index + 1}`} aria-selected={index === slide} onClick={() => setSlide(index)} />
              ))}
            </div>
          </div>
          <SilkArtwork />
        </div>
      </section>

      <section className="fh-section fh-eco" id="fh-ecosystem">
        <div className="fh-container">
          <h2 className="fh-title fh-reveal">Our Ecosystem of Care &amp; Protection</h2>
          <div className="fh-carousel fh-reveal" data-delay="1">
            <Arrow dir="prev" />
            <div className="fh-track" tabIndex={0} aria-label="Services">
              <ServiceCard plan="selfdefense" href="/centres/allcentres" image="/images/home/ref/self-defense.jpg" alt="Women practising self-defense" title="Self-Defense & Martial Arts" text="Verified centres and coaches for confidence-building self-defense." glow selected={selected.includes("selfdefense")} onHeart={() => toggle("selfdefense")} />
              <ServiceCard plan="fitness" href="/fitness" image="/images/home/ref/fitness.jpg" alt="Women training" title="Fitness & Wellness" text="Build strength, improve health and feel your best." selected={selected.includes("fitness")} onHeart={() => toggle("fitness")} />
              <article className="fh-card">
                <Link href="/doctors" className="fh-card-media"><img src="/images/home/ref/doctor.png" alt="Woman doctor" /></Link>
                <div className="fh-card-body">
                  <div className="fh-card-row">
                    <h3 className="fh-card-title">Women Doctors &amp; Lawyers</h3>
                    <HeartButton label="Add Women Doctors to my service preferences" on={selected.includes("doctors")} onClick={() => toggle("doctors")} />
                  </div>
                  <div className="fh-card-actions">
                    <Link className="fh-mini" href="/doctors">Doctors</Link>
                    <Link className="fh-mini" href="/lawyers">Lawyers</Link>
                    <Link className="fh-mini fh-mini--solid" href="/doctors">Consult</Link>
                  </div>
                </div>
              </article>
              <ServiceCard plan="salon" href="/user/salons" image="/images/home/ref/beauty.jpg" alt="Beauty and self-care" title="Glow Space" text="Discover beauty, grooming and personal care services." selected={selected.includes("salon")} onHeart={() => toggle("salon")} />
              <ServiceCard plan="community" href="/women-events" image="/images/home/ref/community.jpg" alt="Women at a community workshop" title="Women Events" text="Connect, learn and participate in meaningful experiences." selected={selected.includes("community")} onHeart={() => toggle("community")} />
              <ServiceCard plan="entrepreneur" href="/entrepreneur" image="/images/home/ref/investors.png" alt="Women building a business" title="Women Entrepreneurs" text="Build your business and turn your ideas into opportunities." selected={selected.includes("entrepreneur")} onHeart={() => toggle("entrepreneur")} />
              <ServiceCard plan="safety" href="/#android-app" image="/images/home/ref/safety.png" alt="Safety information" title="Safety App" text="Learn about the Android safety application and official helplines." selected={selected.includes("safety")} onHeart={() => toggle("safety")} />
            </div>
            <Arrow dir="next" />
          </div>
        </div>
      </section>

      <OurPromiseSection />

      <div className="fh-ticker" aria-hidden="true">
        <div className="fh-ticker-track">
          {[0, 1].flatMap((copy) => ["Empowerment", "Safety", "Self-Defense", "Community", "Support", "Wellness", "Confidence", "Independence"].map((word) => (
            <span key={`${copy}-${word}`}>{word}</span>
          )))}
        </div>
      </div>

      <section className="fh-section fh-events" id="fh-events">
        <div className="fh-container">
          <h2 className="fh-title fh-reveal">Upcoming Events &amp; Workshops</h2>
          <div className="fh-events-stage">
            <div className="fh-events-hero fh-reveal"><img src="/images/home/ref/community.jpg" alt="Women at a community workshop" /></div>
            <EventCard place="1" href="/women-events" image="/images/home/ref/self-defense.jpg" title="Self-Defense Bootcamps" />
            <EventCard place="2" href="/women-events" image="/images/home/ref/wellness.jpg" title="Women's Safety & Wellness Summits" />
            <EventCard place="3" href="/women-events" image="/images/home/ref/networking.jpg" title="EmpowerHER Networking" />
            <EventCard place="4" href="/women-events" image="/images/home/ref/lawyer.png" title="Legal Rights Awareness" />
          </div>
          <div className="fh-events-foot fh-reveal"><Link href="/women-events" className="fh-btn fh-btn--primary">View All Events</Link></div>
        </div>
      </section>

      <section className="fh-section fh-launch fh-reveal" id="fh-launchpad">
        <div className="fh-container">
          <h2 className="fh-title fh-title--light">Entrepreneurs Launchpad</h2>
          <div className="fh-launch-grid">
            <Rocket />
            <div className="fh-carousel">
              <div className="fh-track" tabIndex={0} aria-label="Entrepreneur programmes" data-progress="fhLaunchProgress">
                <Link className="fh-story" href="/entrepreneur/register">
                  <img src="/images/home/ref/networking.jpg" alt="" />
                  <div className="fh-story-top"><i /> Journey</div>
                  <div className="fh-story-bottom"><p className="fh-story-title">Start Your Entrepreneur Journey</p><div className="fh-story-meta"><span>Create your account</span><span>→</span></div></div>
                </Link>
                <div className="fh-fund">
                  <div className="fh-fund-head"><img src="/images/home/ref/logo.png" alt="" /> Business Proposal</div>
                  <div className="fh-bars" aria-hidden="true">
                    <span style={{ ["--h" as string]: "22%" }} /><span style={{ ["--h" as string]: "34%" }} /><span style={{ ["--h" as string]: "30%" }} /><span style={{ ["--h" as string]: "48%" }} /><span style={{ ["--h" as string]: "58%" }} /><span style={{ ["--h" as string]: "74%" }} /><span style={{ ["--h" as string]: "92%" }} />
                  </div>
                  <p className="fh-fund-note">Submit your business proposal. The bars are decorative. Investor engagement is reviewed by the Fight D Fear team.</p>
                  <Link href="/entrepreneur/register" className="fh-btn fh-btn--primary">Submit Your Business Proposal</Link>
                </div>
                <Link className="fh-story" href="/investor/register">
                  <img src="/images/home/ref/investors.png" alt="" />
                  <div className="fh-story-top"><i /> Partners</div>
                  <div className="fh-story-bottom"><p className="fh-story-title">Private Investor Partnership</p><div className="fh-story-meta"><span>Administrator-reviewed</span><span>→</span></div></div>
                </Link>
                <Link className="fh-story" href="/women-events">
                  <img src="/images/home/ref/community.jpg" alt="" />
                  <div className="fh-story-top"><i /> Events</div>
                  <div className="fh-story-bottom"><p className="fh-story-title">Entrepreneurship Events</p><div className="fh-story-meta"><span>See upcoming dates</span><span>→</span></div></div>
                </Link>
                <Link className="fh-story" href="/entrepreneur">
                  <img src="/images/home/ref/finance.png" alt="" />
                  <div className="fh-story-top"><i /> Growth</div>
                  <div className="fh-story-bottom"><p className="fh-story-title">Business Growth Opportunities</p><div className="fh-story-meta"><span>Explore proposals</span><span>→</span></div></div>
                </Link>
              </div>
              <div className="fh-progress" id="fhLaunchProgress" aria-hidden="true" />
            </div>
          </div>
        </div>
      </section>

      <section className="fh-section fh-plan fh-reveal" id="fh-plan">
        <div className="fh-plan-ribbon" aria-hidden="true">
          <svg viewBox="0 0 1440 700" preserveAspectRatio="none">
            <defs>
              <linearGradient id="fhHomeRibbon" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0" stopColor="#E4506E" stopOpacity="0" />
                <stop offset=".25" stopColor="#C9426A" stopOpacity=".35" />
                <stop offset=".7" stopColor="#5E1B3C" stopOpacity=".5" />
                <stop offset="1" stopColor="#5E1B3C" stopOpacity=".2" />
              </linearGradient>
            </defs>
            <path d="M-40,110 C220,-10 420,250 700,120 C980,-10 1160,210 1480,40" fill="none" stroke="url(#fhHomeRibbon)" strokeWidth="46" strokeLinecap="round" />
            <path d="M-40,620 C260,520 520,690 820,580 C1100,480 1260,620 1480,540" fill="none" stroke="url(#fhHomeRibbon)" strokeWidth="28" strokeLinecap="round" opacity=".6" />
          </svg>
        </div>
        <div className="fh-container">
          <h2 className="fh-title">Weave Your Protection Plan</h2>
          <p className="fh-sub">Select the services that matter to you and save your preferences on this device. This is a personal shortlist, not an emergency response.</p>
          <div className="fh-plan-grid">
            <PlanColumn title="Safety" icon={<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6l8-3z" /></svg>}>
              <PlanChip chip={CHIPS[0]} on={selected.includes("selfdefense")} onClick={() => toggle("selfdefense")} icon={<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6l8-3z" /></svg>} />
              <PlanChip chip={CHIPS[1]} on={selected.includes("legal")} onClick={() => toggle("legal")} icon={<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 3v18M5 7h14M5 7l-3 7a4 4 0 006 0L5 7zm14 0l-3 7a4 4 0 006 0l-3-7" /></svg>} />
              <PlanChip chip={CHIPS[2]} on={selected.includes("safety")} onClick={() => toggle("safety")} icon={<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="7" y="2" width="10" height="20" rx="2" /><path d="M11 18h2" /></svg>} />
            </PlanColumn>
            <PlanColumn title="Wellness" icon={<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M3 12h4l3-8 4 16 3-8h4" /></svg>}>
              <PlanChip chip={CHIPS[3]} on={selected.includes("doctors")} onClick={() => toggle("doctors")} icon={<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d={HEART} /></svg>} />
              <PlanChip chip={CHIPS[4]} on={selected.includes("fitness")} onClick={() => toggle("fitness")} icon={<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M6 7v10M18 7v10M3 10v4M21 10v4M6 12h12" /></svg>} />
              <PlanChip chip={CHIPS[5]} on={selected.includes("salon")} onClick={() => toggle("salon")} icon={<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 3l2.5 5.5L20 9l-4 4 1 6-5-3-5 3 1-6-4-4 5.5-.5L12 3z" /></svg>} />
              <PlanChip chip={CHIPS[6]} on={selected.includes("community")} onClick={() => toggle("community")} icon={<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="9" cy="8" r="3.5" /><path d="M2 20c0-3.5 3-6 7-6s7 2.5 7 6M16 4a3.5 3.5 0 010 7M22 20c0-2.8-1.8-5-4.5-5.7" /></svg>} />
            </PlanColumn>
            <PlanColumn title="Business" icon={<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="7" width="18" height="13" rx="2" /><path d="M8 7V5a2 2 0 012-2h4a2 2 0 012 2v2" /></svg>}>
              <PlanChip chip={CHIPS[7]} on={selected.includes("entrepreneur")} onClick={() => toggle("entrepreneur")} icon={<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="7" r="4" /><path d="M4 21c0-4 3.6-7 8-7s8 3 8 7" /></svg>} />
              <PlanChip chip={CHIPS[8]} on={selected.includes("proposals")} onClick={() => toggle("proposals")} icon={<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M20 12l-8 8-9-9V3h8l9 9z" /><circle cx="7.5" cy="7.5" r="1.5" /></svg>} />
              <PlanChip chip={CHIPS[9]} on={selected.includes("eventsbiz")} onClick={() => toggle("eventsbiz")} icon={<CalIcon />} />
            </PlanColumn>
          </div>
          <p className={`fh-plan-status${chosen.length ? " is-active" : ""}`} aria-live="polite">
            {chosen.length ? `${chosen.length} service preference${chosen.length === 1 ? "" : "s"} saved on this device.` : "Choose at least one service to build your plan."}
          </p>
          <div className="fh-plan-links">
            {chosen.map((chip) => <Link key={chip.key} className="fh-mini" href={chip.href}>{chip.label} →</Link>)}
          </div>
        </div>
      </section>

      <section className="fh-appband" id="android-app">
        <div className="fh-container">
          <div className="fh-appcard">
            <img src="/images/home/ref/logo.png" alt="Fight D Fear" />
            <div>
              <h2>Your Safety. Always Within Reach.</h2>
              <p>Discover the Fight D Fear Android application. A public download is not available yet.</p>
              <p className="fh-helplines">Official helplines: <a href="tel:112">112</a> Emergency · <a href="tel:1091">1091</a> Women. This website does not send an emergency alert.</p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

function ServiceCard({ plan, href, image, alt, title, text, glow, selected, onHeart }: { plan: string; href: string; image: string; alt: string; title: string; text: string; glow?: boolean; selected: boolean; onHeart: () => void }) {
  return (
    <article className="fh-card">
      <Link href={href} className={`fh-card-media${glow ? " fh-card-glow" : ""}`}><img src={image} alt={alt} /></Link>
      <div className="fh-card-body">
        <div className="fh-card-row">
          <h3 className="fh-card-title"><Link href={href} style={{ color: "inherit" }}>{title}</Link></h3>
          <HeartButton label={`Save ${title} in my service preferences`} on={selected} onClick={onHeart} />
        </div>
        <p className="fh-card-text">{text}</p>
      </div>
    </article>
  );
}

function HeartButton({ label, on, onClick }: { label: string; on: boolean; onClick: () => void }) {
  return <button type="button" className={`fh-heart${on ? " is-on" : ""}`} aria-pressed={on} aria-label={label} onClick={onClick}><HeartIcon /></button>;
}

function EventCard({ place, href, image, title }: { place: string; href: string; image: string; title: string }) {
  return (
    <Link className={`fh-ev fh-ev--${place}`} href={href}>
      <img src={image} alt="" />
      <div className="fh-ev-body">
        <div><p className="fh-ev-title">{title}</p><span className="fh-ev-date">See upcoming dates</span></div>
        <span className="fh-icon-btn"><CalIcon /></span>
      </div>
    </Link>
  );
}

function PlanColumn({ title, icon, children }: { title: string; icon: ReactNode; children: ReactNode }) {
  return (
    <div className="fh-plan-col">
      <h3><span>{icon}</span>{title}</h3>
      <div className="fh-plan-list">{children}</div>
    </div>
  );
}

function PlanChip({ chip, on, onClick, icon }: { chip: { key: string; label: string; href: string }; on: boolean; onClick: () => void; icon: ReactNode }) {
  return (
    <button type="button" className="fh-plan-chip" data-plan={chip.key} data-href={chip.href} aria-pressed={on} onClick={onClick}>{icon}{chip.label}</button>
  );
}

function Rocket() {
  return (
    <div className="fh-rocket" aria-hidden="true">
      <svg viewBox="0 0 200 260">
        <defs>
          <linearGradient id="fhHomeRocket" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#FFF4F6" /><stop offset="1" stopColor="#F6B9C5" /></linearGradient>
          <linearGradient id="fhHomeFlame" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#FFD9A0" /><stop offset="1" stopColor="#F2707A" stopOpacity="0" /></linearGradient>
        </defs>
        <path className="fh-trail" d="M20,250 C60,210 70,170 110,140" fill="none" stroke="#F2707A" strokeWidth="3" strokeLinecap="round" />
        <path className="fh-trail" d="M10,200 L50,170 L75,185 L120,120" fill="none" stroke="#FCE1E6" strokeWidth="2.5" strokeLinecap="round" opacity=".7" />
        <g className="fh-rocket-body" transform="rotate(35 130 90)">
          <path d="M130,20 C150,45 156,80 152,120 L108,120 C104,80 110,45 130,20 Z" fill="url(#fhHomeRocket)" />
          <circle cx="130" cy="70" r="11" fill="#E4506E" stroke="#fff" strokeWidth="3" />
          <path d="M108,100 L92,132 L110,124 Z M152,100 L168,132 L150,124 Z" fill="#E4506E" />
          <path d="M114,122 C118,150 142,150 146,122 Z" fill="url(#fhHomeFlame)">
            <animate attributeName="d" dur=".35s" repeatCount="indefinite" values="M114,122 C118,150 142,150 146,122 Z;M114,122 C120,160 140,160 146,122 Z;M114,122 C118,150 142,150 146,122 Z" />
          </path>
        </g>
      </svg>
    </div>
  );
}

function SilkArtwork() {
  return (
    <div className="fh-silk" aria-hidden="true">
      <svg viewBox="0 0 900 600" preserveAspectRatio="xMidYMid meet">
        <defs>
          <linearGradient id="fhHomeSilkA" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#FDE4E9" /><stop offset=".45" stopColor="#F4A3B2" /><stop offset="1" stopColor="#E4506E" /></linearGradient>
          <linearGradient id="fhHomeSilkB" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stopColor="#FAD3CB" /><stop offset=".5" stopColor="#F2838C" /><stop offset="1" stopColor="#C9426A" /></linearGradient>
          <linearGradient id="fhHomeSilkC" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#FFF1F3" /><stop offset=".55" stopColor="#F7B7C3" /><stop offset="1" stopColor="#E77F95" /></linearGradient>
          <linearGradient id="fhHomeSilkD" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#F8C2C9" /><stop offset=".6" stopColor="#EE7A8A" /><stop offset="1" stopColor="#B83A62" /></linearGradient>
          <linearGradient id="fhHomeSheen" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#FFFFFF" stopOpacity=".75" /><stop offset="1" stopColor="#FFFFFF" stopOpacity="0" /></linearGradient>
          <linearGradient id="fhHomeGold" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#F6D7A7" stopOpacity="0" /><stop offset=".3" stopColor="#E2B077" /><stop offset=".7" stopColor="#C98B4E" /><stop offset="1" stopColor="#F6D7A7" stopOpacity="0" /></linearGradient>
          <linearGradient id="fhHomeFadeGrad" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#000" /><stop offset=".28" stopColor="#fff" /><stop offset="1" stopColor="#fff" /></linearGradient>
          <mask id="fhHomeSilkFade" maskUnits="userSpaceOnUse" x="-100" y="0" width="1100" height="600"><rect x="-100" y="0" width="1100" height="600" fill="url(#fhHomeFadeGrad)" /></mask>
        </defs>
        <g mask="url(#fhHomeSilkFade)">
          <g className="fh-silk-layer">
            <path fill="url(#fhHomeSilkC)" opacity=".9" d="M0,170 C170,60 320,330 500,190 C660,70 780,230 900,110 L900,260 C780,380 660,230 500,350 C320,480 170,250 0,330 Z">
              <animate attributeName="d" dur="10s" repeatCount="indefinite" values="M0,170 C170,60 320,330 500,190 C660,70 780,230 900,110 L900,260 C780,380 660,230 500,350 C320,480 170,250 0,330 Z;M0,150 C180,110 310,280 500,170 C670,90 770,200 900,140 L900,290 C770,350 670,260 500,330 C310,430 180,280 0,310 Z;M0,170 C170,60 320,330 500,190 C660,70 780,230 900,110 L900,260 C780,380 660,230 500,350 C320,480 170,250 0,330 Z" />
            </path>
            <path fill="url(#fhHomeSheen)" opacity=".55" d="M0,180 C170,80 320,330 500,200 C660,85 780,240 900,125 L900,175 C780,290 660,140 500,260 C320,390 170,140 0,240 Z" />
          </g>
          <g className="fh-silk-layer">
            <path fill="url(#fhHomeSilkA)" d="M0,280 C180,170 330,440 520,290 C680,170 790,320 900,220 L900,380 C790,470 680,330 520,450 C330,590 180,360 0,450 Z">
              <animate attributeName="d" dur="8s" repeatCount="indefinite" values="M0,280 C180,170 330,440 520,290 C680,170 790,320 900,220 L900,380 C790,470 680,330 520,450 C330,590 180,360 0,450 Z;M0,300 C170,220 340,400 520,310 C690,210 780,290 900,250 L900,410 C780,440 690,370 520,470 C340,550 170,400 0,470 Z;M0,280 C180,170 330,440 520,290 C680,170 790,320 900,220 L900,380 C790,470 680,330 520,450 C330,590 180,360 0,450 Z" />
            </path>
            <path fill="url(#fhHomeSheen)" opacity=".45" d="M0,290 C180,185 330,450 520,300 C680,185 790,330 900,232 L900,280 C790,380 680,235 520,355 C330,500 180,265 0,355 Z" />
          </g>
          <g className="fh-silk-layer">
            <path fill="url(#fhHomeSilkD)" opacity=".95" d="M40,400 C220,300 370,520 560,400 C720,300 810,420 900,350 L900,470 C810,540 720,430 560,520 C370,620 220,450 40,520 Z">
              <animate attributeName="d" dur="12s" repeatCount="indefinite" values="M40,400 C220,300 370,520 560,400 C720,300 810,420 900,350 L900,470 C810,540 720,430 560,520 C370,620 220,450 40,520 Z;M40,380 C230,330 360,480 560,390 C730,320 800,390 900,330 L900,450 C800,510 730,450 560,510 C360,590 230,480 40,500 Z;M40,400 C220,300 370,520 560,400 C720,300 810,420 900,350 L900,470 C810,540 720,430 560,520 C370,620 220,450 40,520 Z" />
            </path>
            <path fill="url(#fhHomeSilkB)" opacity=".75" d="M120,460 C280,390 420,560 600,470 C740,400 830,480 900,440 L900,520 C830,560 740,500 600,560 C420,640 280,500 120,550 Z" />
          </g>
          <g fill="none" stroke="url(#fhHomeGold)" strokeLinecap="round">
            <path strokeWidth="2.2" d="M0,250 C170,150 320,400 510,250 C670,130 790,290 900,170" />
            <path strokeWidth="1.4" d="M20,380 C200,280 350,500 540,380 C700,280 800,400 900,330" />
            <path strokeWidth="1.1" d="M90,490 C250,410 400,580 580,490 C730,410 820,500 900,460" />
          </g>
        </g>
      </svg>
      <span className="fh-bead" style={{ width: 18, height: 18, left: "12%", top: "28%" }} />
      <span className="fh-bead" style={{ width: 12, height: 12, left: "38%", top: "18%", animationDelay: "-1.5s" }} />
      <span className="fh-bead" style={{ width: 22, height: 22, left: "64%", top: "22%", animationDelay: "-3s" }} />
      <span className="fh-bead" style={{ width: 10, height: 10, left: "82%", top: "46%", animationDelay: "-2s" }} />
      <span className="fh-bead" style={{ width: 16, height: 16, left: "50%", top: "78%", animationDelay: "-4s" }} />
      <span className="fh-bead" style={{ width: 9, height: 9, left: "24%", top: "70%", animationDelay: "-.8s" }} />
    </div>
  );
}

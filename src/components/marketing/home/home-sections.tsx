"use client";

import Link from "next/link";
import { useMemo, useRef, useState, type ReactNode } from "react";

export type HomeService = {
  key: string;
  title: string;
  description: string;
  href: string;
  image: string;
  group: string;
  note?: string;
};

export type HomeEventCard = {
  id: string;
  title: string;
  description: string;
  when: string;
  place: string;
  image: string;
  href: string;
};

const GROUPS = ["All", "Care", "Wellness", "Community", "Business"];

export function ServiceShowcase({ services }: { services: HomeService[] }) {
  const [group, setGroup] = useState("All");
  const visible = useMemo(
    () => (group === "All" ? services : services.filter((service) => service.group === group)),
    [group, services],
  );
  return (
    <section className="fh-section" id="services">
      <div className="fh-wrap">
        <h2 className="fh-title">Our Ecosystem of Care &amp; Protection</h2>
        <div className="fh-chips" role="tablist" aria-label="Service categories">
          {GROUPS.map((item) => (
            <button key={item} type="button" className={`fh-chip${item === group ? " is-active" : ""}`} onClick={() => setGroup(item)}>
              {item}
            </button>
          ))}
        </div>
        <Carousel>
          {visible.map((service) => (
            <a key={service.key} className="fh-card" href={service.href}>
              <div className="fh-card-media">
                <img src={service.image} alt="" />
              </div>
              <div className="fh-card-body">
                <h3>{service.title}</h3>
                <p>{service.description}</p>
                {service.note ? <p className="fh-note">{service.note}</p> : null}
              </div>
            </a>
          ))}
        </Carousel>
      </div>
    </section>
  );
}

export function EventsStrip({ events }: { events: HomeEventCard[] }) {
  if (events.length === 0) return null;
  return (
    <section className="fh-section" id="events">
      <div className="fh-wrap">
        <h2 className="fh-title">Upcoming Events &amp; Workshops</h2>
        <Carousel>
          {events.map((event) => (
            <a key={event.id} className="fh-card" href={event.href}>
              <div className="fh-card-media">
                <img src={event.image} alt="" />
              </div>
              <div className="fh-card-body">
                <h3>{event.title}</h3>
                <p>{event.when} · {event.place}</p>
                <p>{event.description}</p>
              </div>
            </a>
          ))}
        </Carousel>
        <p style={{ textAlign: "center" }}>
          <Link className="fh-btn fh-btn-ghost" href="/women-events">View All Events</Link>
        </p>
      </div>
    </section>
  );
}

export function Launchpad() {
  return (
    <section className="fh-section">
      <div className="fh-wrap">
        <div className="fh-split">
          <img src="/images/home/launchpad.png" alt="Women building a business together" />
          <div className="fh-split-copy">
            <h2>Turn Your Ambition Into Action</h2>
            <p>Build your business, submit your ideas and discover new opportunities through Fight D Fear.</p>
            <div className="fh-actions">
              <a className="fh-btn fh-btn-primary" href="/entrepreneur/register">Register as an Entrepreneur</a>
              <a className="fh-btn fh-btn-ghost" href="/entrepreneur">Explore Entrepreneur Opportunities</a>
              <a className="fh-text-link" href="/investor/register">Join as an Investor</a>
            </div>
            <p className="fh-note">Investor registration is a private professional partnership. Engagement is reviewed by the Fight D Fear team.</p>
          </div>
        </div>
      </div>
    </section>
  );
}

export function AndroidPromo() {
  return (
    <section className="fh-section" id="android-app">
      <div className="fh-wrap">
        <div className="fh-app">
          <img src="/images/home/app-logo.png" alt="Fight D Fear" />
          <div>
            <h2 className="fh-title" style={{ textAlign: "left", marginBottom: 6 }}>Your Safety. Always Within Reach.</h2>
            <p>Discover the Fight D Fear Android application for women&apos;s safety. A public download is not available yet.</p>
            <p className="fh-note">For immediate help, use the official helplines. This website does not send an emergency alert.</p>
            <div className="fh-helplines">
              <a href="tel:112">Emergency 112</a>
              <a href="tel:1091">Women helpline 1091</a>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function Carousel({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const move = (direction: number) => {
    const node = ref.current;
    if (!node) return;
    node.scrollBy({ left: direction * 286, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  };
  return (
    <div className="fh-carousel">
      <button type="button" className="fh-arrow fh-arrow-prev" aria-label="Previous" onClick={() => move(-1)}>‹</button>
      <div className="fh-track" ref={ref}>{children}</div>
      <button type="button" className="fh-arrow fh-arrow-next" aria-label="Next" onClick={() => move(1)}>›</button>
    </div>
  );
}

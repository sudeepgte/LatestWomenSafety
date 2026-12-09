"use client";

import { useEffect, useState } from "react";

const MESSAGES = [
  "Healthcare, legal guidance and wellness designed around women.",
  "Build confidence, stay active and discover new opportunities.",
  "Connect with professionals and grow with a supportive community.",
];

const BEADS = [
  { w: 18, l: "12%", t: "28%", d: "0s" },
  { w: 12, l: "38%", t: "18%", d: "-1.5s" },
  { w: 22, l: "64%", t: "22%", d: "-3s" },
  { w: 10, l: "82%", t: "46%", d: "-2s" },
  { w: 16, l: "50%", t: "72%", d: "-4s" },
  { w: 9, l: "24%", t: "64%", d: "-0.8s" },
];

export function SilkHero() {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [reduceMotion, setReduceMotion] = useState(false);

  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const apply = () => setReduceMotion(media.matches);
    apply();
    media.addEventListener("change", apply);
    return () => media.removeEventListener("change", apply);
  }, []);

  useEffect(() => {
    if (paused || reduceMotion) return;
    const timer = window.setInterval(() => setIndex((value) => (value + 1) % MESSAGES.length), 4200);
    return () => window.clearInterval(timer);
  }, [paused, reduceMotion]);

  return (
    <section className="fh-hero" aria-label="Fight D Fear">
      <div className="fh-wrap fh-hero-grid">
        <div>
          <span className="fh-kicker">Safety · Wellness · Growth</span>
          <h1>
            <span className="fh-shine">FightDFear</span>
          </h1>
          <p className="fh-support">Women&apos;s Safety &amp; Empowerment Platform</p>
          <div className="fh-slides" aria-live="polite">
            {MESSAGES.map((message, messageIndex) => (
              <p key={message} className={`fh-slide${messageIndex === index ? " is-active" : ""}`}>
                {message}
              </p>
            ))}
          </div>
          <div className="fh-cta">
            <a className="fh-btn fh-btn-primary" href="#services">
              Explore Services
            </a>
            <a className="fh-btn fh-btn-ghost" href="/partner">
              Join as Partner
            </a>
            <a className="fh-text-link" href="#android-app">
              Android safety app
            </a>
          </div>
          <div className="fh-dots" role="tablist" aria-label="Hero messages" onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}>
            {MESSAGES.map((message, messageIndex) => (
              <button
                key={message}
                type="button"
                className={`fh-dot${messageIndex === index ? " is-active" : ""}`}
                role="tab"
                aria-selected={messageIndex === index}
                aria-label={`Message ${messageIndex + 1}`}
                onClick={() => setIndex(messageIndex)}
              />
            ))}
          </div>
        </div>
        <SilkArtwork animate={!reduceMotion} />
      </div>
    </section>
  );
}

function SilkArtwork({ animate }: { animate: boolean }) {
  return (
    <div className="fh-silk" aria-hidden="true">
      <svg viewBox="0 0 900 600" preserveAspectRatio="xMidYMid meet">
        <defs>
          <linearGradient id="fhHomeSilkA" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#FDE4E9" />
            <stop offset="0.45" stopColor="#F4A3B2" />
            <stop offset="1" stopColor="#F43F5E" />
          </linearGradient>
          <linearGradient id="fhHomeSilkB" x1="0" y1="1" x2="1" y2="0">
            <stop offset="0" stopColor="#FAD3CB" />
            <stop offset="0.5" stopColor="#FB7185" />
            <stop offset="1" stopColor="#E11D48" />
          </linearGradient>
          <linearGradient id="fhHomeSilkC" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#FFF1F2" />
            <stop offset="0.55" stopColor="#FECDD3" />
            <stop offset="1" stopColor="#FDA4AF" />
          </linearGradient>
          <linearGradient id="fhHomeSilkD" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#FFE4E6" />
            <stop offset="0.6" stopColor="#FB7185" />
            <stop offset="1" stopColor="#E11D48" />
          </linearGradient>
          <linearGradient id="fhHomeSheen" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#FFFFFF" stopOpacity="0.75" />
            <stop offset="1" stopColor="#FFFFFF" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="fhHomeGold" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#F6D7A7" stopOpacity="0" />
            <stop offset="0.3" stopColor="#E2B077" />
            <stop offset="0.7" stopColor="#C98B4E" />
            <stop offset="1" stopColor="#F6D7A7" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="fhHomeFadeGrad" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#000" />
            <stop offset="0.28" stopColor="#fff" />
            <stop offset="1" stopColor="#fff" />
          </linearGradient>
          <mask id="fhHomeSilkFade" maskUnits="userSpaceOnUse" x="-100" y="0" width="1100" height="600">
            <rect x="-100" y="0" width="1100" height="600" fill="url(#fhHomeFadeGrad)" />
          </mask>
        </defs>
        <g mask="url(#fhHomeSilkFade)">
          <g className="fh-silk-layer">
            <path fill="url(#fhHomeSilkC)" opacity="0.9" d="M0,170 C170,60 320,330 500,190 C660,70 780,230 900,110 L900,260 C780,380 660,230 500,350 C320,480 170,250 0,330 Z">
              {animate ? <animate attributeName="d" dur="10s" repeatCount="indefinite" values="M0,170 C170,60 320,330 500,190 C660,70 780,230 900,110 L900,260 C780,380 660,230 500,350 C320,480 170,250 0,330 Z;M0,150 C180,110 310,280 500,170 C670,90 770,200 900,140 L900,290 C770,350 670,260 500,330 C310,430 180,280 0,310 Z;M0,170 C170,60 320,330 500,190 C660,70 780,230 900,110 L900,260 C780,380 660,230 500,350 C320,480 170,250 0,330 Z" /> : null}
            </path>
            <path fill="url(#fhHomeSheen)" opacity="0.55" d="M0,180 C170,80 320,330 500,200 C660,85 780,240 900,125 L900,175 C780,290 660,140 500,260 C320,390 170,140 0,240 Z" />
          </g>
          <g className="fh-silk-layer">
            <path fill="url(#fhHomeSilkA)" d="M0,280 C180,170 330,440 520,290 C680,170 790,320 900,220 L900,380 C790,470 680,330 520,450 C330,590 180,360 0,450 Z">
              {animate ? <animate attributeName="d" dur="8s" repeatCount="indefinite" values="M0,280 C180,170 330,440 520,290 C680,170 790,320 900,220 L900,380 C790,470 680,330 520,450 C330,590 180,360 0,450 Z;M0,300 C170,220 340,400 520,310 C690,210 780,290 900,250 L900,410 C780,440 690,370 520,470 C340,550 170,400 0,470 Z;M0,280 C180,170 330,440 520,290 C680,170 790,320 900,220 L900,380 C790,470 680,330 520,450 C330,590 180,360 0,450 Z" /> : null}
            </path>
            <path fill="url(#fhHomeSheen)" opacity="0.45" d="M0,290 C180,185 330,450 520,300 C680,185 790,330 900,232 L900,280 C790,380 680,235 520,355 C330,500 180,265 0,355 Z" />
          </g>
          <g className="fh-silk-layer">
            <path fill="url(#fhHomeSilkD)" opacity="0.95" d="M40,400 C220,300 370,520 560,400 C720,300 810,420 900,350 L900,470 C810,540 720,430 560,520 C370,620 220,450 40,520 Z">
              {animate ? <animate attributeName="d" dur="12s" repeatCount="indefinite" values="M40,400 C220,300 370,520 560,400 C720,300 810,420 900,350 L900,470 C810,540 720,430 560,520 C370,620 220,450 40,520 Z;M40,380 C230,330 360,480 560,390 C730,320 800,390 900,330 L900,450 C800,510 730,450 560,510 C360,590 230,480 40,500 Z;M40,400 C220,300 370,520 560,400 C720,300 810,420 900,350 L900,470 C810,540 720,430 560,520 C370,620 220,450 40,520 Z" /> : null}
            </path>
            <path fill="url(#fhHomeSilkB)" opacity="0.75" d="M120,460 C280,390 420,560 600,470 C740,400 830,480 900,440 L900,520 C830,560 740,500 600,560 C420,640 280,500 120,550 Z" />
          </g>
          <g fill="none" stroke="url(#fhHomeGold)" strokeLinecap="round">
            <path strokeWidth="2.2" d="M0,250 C170,150 320,400 510,250 C670,130 790,290 900,170" />
            <path strokeWidth="1.4" d="M20,380 C200,280 350,500 540,380 C700,280 800,400 900,330" />
            <path strokeWidth="1.1" d="M90,490 C250,410 400,580 580,490 C730,410 820,500 900,460" />
          </g>
        </g>
      </svg>
      {BEADS.map((bead) => (
        <span key={`${bead.l}-${bead.t}`} className="fh-bead" style={{ width: bead.w, height: bead.w, left: bead.l, top: bead.t, animationDelay: bead.d }} />
      ))}
    </div>
  );
}

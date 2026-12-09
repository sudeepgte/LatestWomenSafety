const VALUES = [
  { title: "Safety", text: "Support for a more confident tomorrow.", icon: "shield" },
  { title: "Dignity", text: "Respect in every interaction.", icon: "heart" },
  { title: "Privacy", text: "Your choices and boundaries matter.", icon: "lock" },
  { title: "Accessibility", text: "Making professional support easier to discover.", icon: "access" },
  { title: "Confidence", text: "Encouraging strength and independence.", icon: "star" },
  { title: "Opportunity", text: "Creating space for ambition and growth.", icon: "rise" },
] as const;

export function OurPromiseSection() {
  return (
    <section className="fh-promise" id="fh-promise" aria-labelledby="fh-promise-title">
      <PromiseSilk />
      <div className="fh-container">
        <p className="fh-promise-kicker fh-reveal">
          <Diamond /> The Heart of Fight D Fear <Diamond />
        </p>
        <h2 className="fh-title fh-reveal" id="fh-promise-title" data-delay="1">Our Promise to Every Woman</h2>
        <div className="fh-promise-rule fh-reveal" data-delay="1" aria-hidden="true" />
        <p className="fh-promise-line fh-reveal" data-delay="2">She deserves to feel safe.</p>
        <p className="fh-promise-line fh-promise-line--soft fh-reveal" data-delay="3">To dream without fear.</p>
        <p className="fh-promise-line fh-reveal" data-delay="4">To live without limits.</p>
        <p className="fh-promise-mission fh-reveal" data-delay="5">
          We believe every woman deserves dignity, access to professional support, the confidence to make her own choices and the opportunity to build her own future.
        </p>
        <ul className="fh-promise-values">
          {VALUES.map((value, index) => (
            <li key={value.title} className="fh-reveal" data-delay={String(6 + (index % 3))}>
              <ValueIcon name={value.icon} />
              <h3>{value.title}</h3>
              <p>{value.text}</p>
            </li>
          ))}
        </ul>
        <p className="fh-promise-close fh-reveal" data-delay="7">Her Life. Her Choices. Her Future.</p>
        <p className="fh-promise-sign fh-reveal" data-delay="8">
          <span /> Fight D Fear — Empowering Every Woman <span />
        </p>
      </div>
    </section>
  );
}

function Diamond() {
  return <svg className="fh-promise-diamond" viewBox="0 0 12 12" aria-hidden="true"><path d="M6 0l1.6 4.4L12 6 7.6 7.6 6 12 4.4 7.6 0 6l4.4-1.6z" /></svg>;
}

function ValueIcon({ name }: { name: string }) {
  const common = { viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.4, "aria-hidden": true as const };
  if (name === "shield") return <svg {...common}><path d="M12 3l7 2.5v6c0 4.2-2.8 6.8-7 8.5-4.2-1.7-7-4.3-7-8.5v-6L12 3z" /></svg>;
  if (name === "heart") return <svg {...common}><path d="M12 19s-6.2-3.8-8.2-7.6C2.4 8.4 3.8 5.5 6.6 5.5c1.6 0 2.6.9 3.4 1.9.8-1 1.8-1.9 3.4-1.9 2.8 0 4.2 2.9 2.8 5.9C18.2 15.2 12 19 12 19z" /></svg>;
  if (name === "lock") return <svg {...common}><rect x="6" y="10" width="12" height="9" rx="2" /><path d="M8.5 10V8a3.5 3.5 0 017 0v2" /></svg>;
  if (name === "access") return <svg {...common}><circle cx="12" cy="12" r="8" /><path d="M12 8v8M8 12h8" /></svg>;
  if (name === "star") return <svg {...common}><path d="M12 3.5l1.8 4.2 4.6.5-3.5 3.1.9 4.5L12 13.6 8.2 15.8l.9-4.5L5.6 8.2l4.6-.5z" /></svg>;
  return <svg {...common}><path d="M4 16l5-5 3 3 8-8" /><path d="M14 6h6v6" /></svg>;
}

function PromiseSilk() {
  return (
    <div className="fh-promise-silk" aria-hidden="true">
      <svg viewBox="0 0 1440 560" preserveAspectRatio="none">
        <defs>
          <linearGradient id="fhPromiseRose" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#F2707A" stopOpacity="0" />
            <stop offset=".35" stopColor="#E4506E" stopOpacity=".45" />
            <stop offset=".7" stopColor="#F9D6DC" stopOpacity=".7" />
            <stop offset="1" stopColor="#F2707A" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="fhPromiseGold" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#D9A066" stopOpacity="0" />
            <stop offset=".5" stopColor="#D9A066" stopOpacity=".85" />
            <stop offset="1" stopColor="#D9A066" stopOpacity="0" />
          </linearGradient>
        </defs>
        <g className="fh-silk-layer">
          <path d="M-80,70 C220,150 420,10 760,80 C1080,140 1240,20 1520,90" fill="none" stroke="url(#fhPromiseRose)" strokeWidth="28" strokeLinecap="round" />
          <path d="M-40,108 C260,40 500,150 820,70 C1120,0 1300,120 1520,48" fill="none" stroke="url(#fhPromiseGold)" strokeWidth="1.4" strokeLinecap="round" />
        </g>
        <g className="fh-silk-layer">
          <path d="M-80,500 C240,430 480,560 800,470 C1100,390 1280,520 1520,450" fill="none" stroke="url(#fhPromiseRose)" strokeWidth="22" strokeLinecap="round" opacity=".7" />
          <path d="M-20,468 C280,530 520,420 860,500 C1140,560 1320,440 1520,500" fill="none" stroke="url(#fhPromiseGold)" strokeWidth="1.2" strokeLinecap="round" />
        </g>
      </svg>
      <span className="fh-bead" style={{ width: 9, height: 9, left: "8%", top: "18%" }} />
      <span className="fh-bead" style={{ width: 6, height: 6, right: "14%", top: "24%", animationDelay: "-2s" }} />
      <span className="fh-bead" style={{ width: 8, height: 8, left: "18%", bottom: "16%", animationDelay: "-3.2s" }} />
      <span className="fh-bead" style={{ width: 5, height: 5, right: "9%", bottom: "22%", animationDelay: "-1s" }} />
    </div>
  );
}

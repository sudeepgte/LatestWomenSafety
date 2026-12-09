import Link from "next/link";
import localFont from "next/font/local";
import "./auth.css";

const playfair = localFont({
  src: [{ path: "../../../fonts/playfair-600.woff2", weight: "600", style: "normal" }],
  variable: "--font-fh-serif",
  display: "swap",
});
const outfit = localFont({
  src: [
    { path: "../../../fonts/outfit-400.woff2", weight: "400", style: "normal" },
    { path: "../../../fonts/outfit-500.woff2", weight: "500", style: "normal" },
    { path: "../../../fonts/outfit-600.woff2", weight: "600", style: "normal" },
  ],
  variable: "--font-fh-sans",
  display: "swap",
});

export function AuthShell({
  children,
  width = "narrow",
}: {
  children: React.ReactNode;
  width?: "narrow" | "regular" | "wide";
}) {
  return (
    <div className={`fh-auth fh-auth--${width} ${playfair.variable} ${outfit.variable}`}>
      <AuthSilk />
      <div className="fh-auth-frame">
        <Link href="/" className="fh-auth-logo" aria-label="Fight D Fear home">
          <img src="/images/home/ref/logo.png" alt="" width={72} height={72} />
        </Link>
        <div className="fh-auth-card">{children}</div>
        <Link href="/" className="fh-auth-back">← Back to Home</Link>
      </div>
    </div>
  );
}

export function AuthLinks({ mode }: { mode: "login" | "register" }) {
  return (
    <div className="fh-auth-links">
      {mode === "register" ? (
        <p>Already have an account? <Link href="/login">Sign In</Link></p>
      ) : (
        <p>New to Fight D Fear? <Link href="/register">Create an Account</Link></p>
      )}
      <p>Want to join as a professional? <Link href="/partner">Join as Partner</Link></p>
    </div>
  );
}

function AuthSilk() {
  return (
    <div className="fh-auth-silk" aria-hidden="true">
      <svg className="left" viewBox="0 0 600 700" fill="none">
        <defs>
          <linearGradient id="authSilkA" x1="0" y1="0" x2="1" y2="1">
            <stop stopColor="#F9D6DC" />
            <stop offset="1" stopColor="#E4506E" stopOpacity="0.35" />
          </linearGradient>
          <linearGradient id="authSilkB" x1="1" y1="0" x2="0" y2="1">
            <stop stopColor="#D9A066" stopOpacity="0.45" />
            <stop offset="1" stopColor="#FDF0F1" stopOpacity="0" />
          </linearGradient>
        </defs>
        <g className="layer">
          <path d="M-40 80C80 40 160 180 280 140C400 100 480 20 640 80" stroke="url(#authSilkA)" strokeWidth="46" strokeLinecap="round" />
          <path d="M-20 180C120 140 200 280 340 230C470 184 520 90 660 150" stroke="url(#authSilkB)" strokeWidth="18" strokeLinecap="round" />
        </g>
        <g className="layer b">
          <circle cx="120" cy="240" r="3" fill="#D9A066" />
          <circle cx="210" cy="120" r="2.5" fill="#E4506E" />
          <circle cx="300" cy="210" r="2" fill="#D9A066" />
        </g>
      </svg>
      <svg className="right" viewBox="0 0 600 700" fill="none">
        <g className="layer">
          <path d="M-40 520C90 470 180 620 310 560C440 500 500 420 660 480" stroke="url(#authSilkA)" strokeWidth="42" strokeLinecap="round" />
        </g>
      </svg>
    </div>
  );
}

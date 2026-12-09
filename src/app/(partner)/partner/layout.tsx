import localFont from "next/font/local";
import "@/components/marketing/home/home.css";
import "@/components/marketing/partner/partner.css";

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

export default function PartnerLayout({ children }: { children: React.ReactNode }) {
  return <div className={`${playfair.variable} ${outfit.variable}`}>{children}</div>;
}

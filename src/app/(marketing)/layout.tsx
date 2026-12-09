import localFont from "next/font/local";
import { PublicChrome } from "@/components/layout/public-chrome";
import { getCurrentUser, toPublicUser, type PublicUser } from "@/server/auth/session";
import { logDbConnectivityError } from "@/server/database/prisma";
import "@/components/marketing/home/home.css";

const playfair = localFont({
  src: [{ path: "../../fonts/playfair-600.woff2", weight: "600", style: "normal" }],
  variable: "--font-fh-serif",
  display: "swap",
});
const outfit = localFont({
  src: [
    { path: "../../fonts/outfit-400.woff2", weight: "400", style: "normal" },
    { path: "../../fonts/outfit-500.woff2", weight: "500", style: "normal" },
    { path: "../../fonts/outfit-600.woff2", weight: "600", style: "normal" },
  ],
  variable: "--font-fh-sans",
  display: "swap",
});

export const dynamic = "force-dynamic";

export default async function MarketingLayout({ children }: { children: React.ReactNode }) {
  let user: PublicUser | null = null;
  try {
    const current = await getCurrentUser();
    user = current ? toPublicUser(current) : null;
  } catch (error) {
    logDbConnectivityError("marketing-layout", error);
  }
  return <PublicChrome user={user} fontClass={`${playfair.variable} ${outfit.variable}`}>{children}</PublicChrome>;
}

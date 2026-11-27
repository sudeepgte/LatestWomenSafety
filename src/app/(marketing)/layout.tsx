import { PublicChrome } from "@/components/layout/public-chrome";
import { getCurrentUser, toPublicUser } from "@/server/auth/session";

export const dynamic = "force-dynamic";

export default async function MarketingLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();
  return <PublicChrome user={user ? toPublicUser(user) : null}>{children}</PublicChrome>;
}

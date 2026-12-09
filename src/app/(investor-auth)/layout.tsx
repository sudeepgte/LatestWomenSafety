import { AuthShell } from "@/components/marketing/auth/auth-shell";

export default function InvestorAuthLayout({ children }: { children: React.ReactNode }) {
  return <AuthShell width="regular">{children}</AuthShell>;
}

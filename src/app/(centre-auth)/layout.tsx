import { AuthShell } from "@/components/marketing/auth/auth-shell";

export default function CentreAuthLayout({ children }: { children: React.ReactNode }) {
  return <AuthShell width="regular">{children}</AuthShell>;
}

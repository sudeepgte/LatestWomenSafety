import { AuthShell } from "@/components/marketing/auth/auth-shell";

export default function GlowAuthLayout({ children }: { children: React.ReactNode }) {
  return <AuthShell width="wide">{children}</AuthShell>;
}

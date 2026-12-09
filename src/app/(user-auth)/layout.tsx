import { AuthShell } from "@/components/marketing/auth/auth-shell";

export default function UserAuthLayout({ children }: { children: React.ReactNode }) {
  return <AuthShell width="narrow">{children}</AuthShell>;
}

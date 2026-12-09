import { AuthShell } from "@/components/marketing/auth/auth-shell";

export default function DoctorAuthLayout({ children }: { children: React.ReactNode }) {
  return <AuthShell width="regular">{children}</AuthShell>;
}

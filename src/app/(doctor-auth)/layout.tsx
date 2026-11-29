import { DoctorAuthHeader } from "@/components/layout/doctor-auth-header";

export default function DoctorAuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col overflow-x-hidden bg-[var(--bg-page)]">
      <DoctorAuthHeader />
      <main className="flex flex-1 items-center justify-center px-4 py-8 sm:px-6 sm:py-12">
        <div className="w-full max-w-[540px] min-w-0">{children}</div>
      </main>
    </div>
  );
}

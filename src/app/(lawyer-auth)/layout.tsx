import { LawyerAuthHeader } from "@/components/layout/lawyer-auth-header";

export default function LawyerAuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col overflow-x-hidden bg-[var(--bg-page)]">
      <LawyerAuthHeader />
      <main className="flex flex-1 items-center justify-center px-3.5 py-6 sm:px-6 sm:py-10">
        <div className="w-full max-w-[510px] min-w-0">{children}</div>
      </main>
    </div>
  );
}

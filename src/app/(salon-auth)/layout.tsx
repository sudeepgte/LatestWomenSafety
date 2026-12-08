import { GlowAuthHeader } from "@/components/layout/glow-auth-header";

export default function GlowAuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col overflow-x-hidden bg-[#f8fafc]">
      <GlowAuthHeader />
      <main className="flex flex-1 items-center justify-center px-4 py-8">
        <div className="w-full max-w-[640px] min-w-0">{children}</div>
      </main>
    </div>
  );
}

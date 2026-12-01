import { InvestorLoginForm } from "@/components/forms/investor-login-form";

export const metadata = {
  title: "Investor Login | Fight D Fear",
};

export default async function InvestorLoginPage({
  searchParams,
}: {
  searchParams: Promise<{ email?: string; signedOut?: string }>;
}) {
  const params = await searchParams;
  return (
    <div className="mx-auto w-full max-w-md rounded-2xl border border-[#E8EAF0] bg-white p-6 shadow-[var(--shadow-card)] sm:p-8">
      <span className="inline-flex items-center rounded-full border border-[#fecdd3] bg-[#FFF1F5] px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-[#E91E63]">
        INVESTOR PORTAL
      </span>
      <h1 className="mt-3 text-2xl font-bold tracking-tight text-[#172033]">Investor Sign In</h1>
      <p className="mt-1 text-sm text-[#64748B]">
        Sign in to access your investor verification status, opportunities, and portfolio.
      </p>
      {params.signedOut === "1" && (
        <div className="mt-4 rounded-xl border border-[#bbf7d0] bg-[#f0fdf4] px-3.5 py-2.5 text-xs font-medium text-[#16A36A]">
          You have been signed out securely.
        </div>
      )}
      <div className="mt-6">
        <InvestorLoginForm defaultEmail={params.email || ""} />
      </div>
    </div>
  );
}

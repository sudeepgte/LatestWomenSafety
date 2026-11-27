import { AuthForm } from "@/components/forms/auth-form";
import Link from "next/link";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const params = await searchParams;
  return (
    <>
      <h1 className="text-2xl font-semibold">Member login</h1>
      <div className="mt-4"><AuthForm mode="login" next={params.next || "/dashboard"} /></div>
      <p className="mt-4 text-sm"><Link href="/forgot-password">Forgot password</Link></p>
    </>
  );
}

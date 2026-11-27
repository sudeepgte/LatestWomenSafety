import { AuthForm } from "@/components/forms/auth-form";

export default function RegisterPage() {
  return (
    <>
      <h1 className="text-2xl font-semibold">Create a member account</h1>
      <div className="mt-4"><AuthForm mode="register" role="MEMBER" /></div>
    </>
  );
}

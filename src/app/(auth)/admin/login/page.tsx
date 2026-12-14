import { AuthForm } from "@/components/forms/auth-form";
export default function Page() {
  return (<><h1 className="text-2xl font-semibold">Admin login</h1><div className="mt-4"><AuthForm mode="login" portal="ADMIN" next="/admin/dashboard" /></div></>);
}

import { AuthForm } from "@/components/forms/auth-form";
export default function Page() {
  return (<><h1 className="text-2xl font-semibold">Centre registration</h1><div className="mt-4"><AuthForm mode="register" role="MARTIAL_ARTS_CENTRE" /></div></>);
}

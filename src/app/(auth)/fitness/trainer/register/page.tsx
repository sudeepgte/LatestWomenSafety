import { AuthForm } from "@/components/forms/auth-form";
export default function Page() {
  return (<><h1 className="text-2xl font-semibold">Trainer registration</h1><div className="mt-4"><AuthForm mode="register" role="FITNESS_TRAINER" /></div></>);
}

import { AuthForm } from "@/components/forms/auth-form";
import { AuthLinks } from "@/components/marketing/auth/auth-shell";

export default function RegisterPage() {
  return (
    <div className="fh-auth-copy">
      <p className="fh-auth-kicker">Your journey starts here</p>
      <h1>Welcome to Fight D Fear</h1>
      <p className="fh-auth-lead">Create your account and discover a world of care, confidence and opportunities.</p>
      <h2>Create your member account.</h2>
      <AuthForm mode="register" role="MEMBER" />
      <AuthLinks mode="register" />
    </div>
  );
}

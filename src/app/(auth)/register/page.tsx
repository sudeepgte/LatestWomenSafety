import { UserRegisterForm } from "@/components/forms/user-register-form";

export const dynamic = "force-dynamic";

export default function RegisterPage() {
  return (
    <div className="fh-auth-copy">
      <p className="fh-auth-kicker">Your journey starts here</p>
      <h1>Welcome to Fight D Fear</h1>
      <p className="fh-auth-lead">
        Create your member account with verified email OTP to access care, safety, and empowerment services.
      </p>
      <UserRegisterForm />
    </div>
  );
}

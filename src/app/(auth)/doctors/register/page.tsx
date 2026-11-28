import Link from "next/link";
import { DoctorRegisterForm } from "@/components/forms/doctor-register-form";

export default function Page() {
  return (
    <>
      <p className="text-xs font-bold tracking-[0.16em] text-[var(--primary-button)]">WOMEN DOCTORS</p>
      <h1 className="mt-2 text-3xl font-bold">Apply as a doctor</h1>
      <p className="mt-2 text-sm leading-6 text-muted">Create the account first. Professional details, documents, and administrator review come next. Registration alone does not list you publicly.</p>
      <div className="mt-6"><DoctorRegisterForm /></div>
      <p className="mt-4 text-sm">Already registered? <Link className="font-semibold text-[var(--primary-button)]" href="/doctors/login">Doctor login</Link></p>
    </>
  );
}

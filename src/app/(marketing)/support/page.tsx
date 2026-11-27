import { SupportForm } from "@/components/forms/support-form";

export const metadata = { title: "Support" };

export default function SupportPage() {
  return (
    <article className="mx-auto max-w-xl px-4 py-12">
      <h1 className="text-3xl font-semibold">Help and support</h1>
      <p className="mt-3 text-muted">Signed-in members and partners can open a support request. For account help before sign-in, use the contact form.</p>
      <SupportForm />
    </article>
  );
}

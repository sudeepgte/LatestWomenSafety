import { ContactForm } from "@/components/forms/contact-form";

export const metadata = { title: "Contact Us" };

export default function ContactPage() {
  return (
    <article className="mx-auto max-w-xl px-4 py-12">
      <h1 className="text-3xl font-semibold">Contact Us</h1>
      <p className="mt-3 text-muted">Send a message to the platform team. This does not create a booking.</p>
      <ContactForm />
    </article>
  );
}

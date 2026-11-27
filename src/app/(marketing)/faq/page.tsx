const faqs = [
  ["Does one approval cover every module?", "No. A doctor approval does not approve a lawyer, trainer, salon, centre, host, founder, or investor."],
  ["Will an event ticket enroll me in martial arts?", "No. You choose each module separately."],
  ["When is a payment confirmed?", "Only after the server verifies the provider signature or the sandbox confirmation. A browser redirect alone does not mark a payment successful."],
  ["Are investment pledges real transfers?", "No. This release records non-binding sandbox pledges and does not move investment funds."],
  ["Who can read a prescription?", "The member and the doctor on that appointment."],
];

export const metadata = { title: "FAQ" };

export default function FaqPage() {
  return (
    <article className="mx-auto max-w-3xl px-4 py-12">
      <h1 className="text-3xl font-semibold">Frequently asked questions</h1>
      <div className="mt-6 grid gap-3">
        {faqs.map(([question, answer]) => (
          <details key={question} className="rounded-2xl bg-white p-4">
            <summary className="cursor-pointer font-medium">{question}</summary>
            <p className="mt-2 text-sm text-muted">{answer}</p>
          </details>
        ))}
      </div>
    </article>
  );
}

import { renderBrandedEmail, type EmailStatusTone } from "@/server/email/branded-template";
import { sendEmail } from "@/server/services/email-service";

export interface FitnessEmailOptions {
  to: string;
  subject: string;
  heading?: string;
  subHeading?: string;
  greeting?: string;
  paragraphs: string[];
  statusLabel?: string;
  statusTone?: EmailStatusTone;
  ctaLabel?: string;
  ctaUrl?: string;
  secondaryNote?: string;
}

export async function sendFitnessEmail(
  toOrOptions: string | FitnessEmailOptions,
  subjectParam?: string,
  paragraphsParam?: string[],
) {
  const opts: FitnessEmailOptions =
    typeof toOrOptions === "string"
      ? {
          to: toOrOptions,
          subject: subjectParam || "Fight D Fear — Fitness & Wellness Update",
          paragraphs: paragraphsParam || [],
        }
      : toOrOptions;

  const rendered = renderBrandedEmail({
    subject: opts.subject,
    moduleName: "Fitness & Wellness",
    heading: opts.heading || opts.subject,
    subHeading: opts.subHeading,
    greeting: opts.greeting,
    paragraphs: opts.paragraphs,
    statusLabel: opts.statusLabel,
    statusTone: opts.statusTone,
    ctaLabel: opts.ctaLabel,
    ctaUrl: opts.ctaUrl,
    secondaryNote: opts.secondaryNote,
  });

  await sendEmail({
    to: opts.to,
    subject: rendered.subject,
    body: rendered.text,
    html: rendered.html,
    attachments: [rendered.attachment],
  }).catch((error) => console.error("Fitness email failed:", error));
}

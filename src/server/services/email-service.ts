import nodemailer from "nodemailer";
import { prisma } from "@/server/database/prisma";
import { renderBrandedEmail } from "@/server/email/branded-template";

export interface SendEmailOptions {
  to: string;
  subject: string;
  body: string;
  html?: string;
  attachments?: Array<{
    filename: string;
    path?: string;
    content?: string | Buffer;
    cid?: string;
    contentType?: string;
  }>;
}

export async function sendEmail(
  toOrOptions: string | SendEmailOptions,
  subjectParam?: string,
  bodyParam?: string,
  htmlParam?: string,
  attachmentsParam?: SendEmailOptions["attachments"],
) {
  let to: string;
  let subject: string;
  let body: string;
  let html: string | undefined;
  let attachments: SendEmailOptions["attachments"] | undefined;

  if (typeof toOrOptions === "object" && toOrOptions !== null) {
    to = toOrOptions.to;
    subject = toOrOptions.subject;
    body = toOrOptions.body;
    html = toOrOptions.html;
    attachments = toOrOptions.attachments;
  } else {
    to = toOrOptions;
    subject = subjectParam || "";
    body = bodyParam || "";
    html = htmlParam;
    attachments = attachmentsParam;
  }

  if (!html) {
    const paragraphs = body
      .split(/\n{2,}/)
      .map((p) => p.trim())
      .filter(Boolean);
    const rendered = renderBrandedEmail({
      subject: subject || "Fight D Fear Notification",
      heading: subject || "Fight D Fear Notification",
      paragraphs: paragraphs.length > 0 ? paragraphs : [body],
    });
    html = rendered.html;
    body = rendered.text;
    attachments = attachments && attachments.length > 0 ? attachments : [rendered.attachment];
  }

  const host = process.env.SMTP_HOST?.trim();
  if (!host) {
    await prisma.emailLog.create({
      data: { toAddress: to, subject, body, status: "LOGGED_NO_SMTP" },
    });
    return { delivered: false as const, reason: "NO_SMTP_CONFIG" as const };
  }

  const port = Number(process.env.SMTP_PORT || 587);
  const user = process.env.SMTP_USER?.trim();
  const pass = process.env.SMTP_PASSWORD;

  const transport = nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    auth: user ? { user, pass } : undefined,
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 15_000,
    tls: {
      minVersion: "TLSv1.2",
    },
  });

  try {
    await transport.sendMail({
      from: process.env.SMTP_FROM || "Fight D Fear <no-reply@fightdfear.local>",
      to,
      subject,
      text: body,
      ...(html ? { html } : {}),
      ...(attachments && attachments.length > 0 ? { attachments } : {}),
    });
    await prisma.emailLog.create({
      data: { toAddress: to, subject, body, status: "SENT" },
    });
    return { delivered: true as const };
  } catch (error) {
    console.error(
      JSON.stringify({
        level: "error",
        event: "SMTP_DELIVERY_FAILED",
        to,
        subject,
        host,
        port,
        error: error instanceof Error ? error.message : String(error),
      }),
    );
    await prisma.emailLog
      .create({
        data: { toAddress: to, subject, body, status: "FAILED" },
      })
      .catch(() => {});
    throw error;
  }
}

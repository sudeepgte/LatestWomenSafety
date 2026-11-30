import nodemailer from "nodemailer";
import { prisma } from "@/server/database/prisma";

export async function sendEmail(to: string, subject: string, body: string) {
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

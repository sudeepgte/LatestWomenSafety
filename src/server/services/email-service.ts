import nodemailer from "nodemailer";
import { prisma } from "@/server/database/prisma";

export async function sendEmail(to: string, subject: string, body: string) {
  const host = process.env.SMTP_HOST;
  if (!host) {
    await prisma.emailLog.create({
      data: { toAddress: to, subject, body, status: "LOGGED_NO_SMTP" },
    });
    return { delivered: false as const };
  }
  const transport = nodemailer.createTransport({
    host,
    port: Number(process.env.SMTP_PORT || 587),
    secure: process.env.SMTP_PORT === "465",
    auth: process.env.SMTP_USER
      ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASSWORD }
      : undefined,
  });
  await transport.sendMail({
    from: process.env.SMTP_FROM || "Fight D Fear <no-reply@fightdfear.local>",
    to,
    subject,
    text: body,
  });
  await prisma.emailLog.create({ data: { toAddress: to, subject, body, status: "SENT" } });
  return { delivered: true as const };
}

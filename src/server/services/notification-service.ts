import type { NotificationType, Prisma } from "@prisma/client";
import { prisma } from "@/server/database/prisma";
import { enqueue } from "@/server/services/job-service";
import { publishUserEvent } from "@/server/redis/pubsub";
import { renderBrandedEmail } from "@/server/email/branded-template";

const ALWAYS_IN_APP = new Set<NotificationType>([
  "REGISTRATION",
  "APPROVED",
  "REJECTED",
  "PAYMENT_SUCCESS",
  "PAYMENT_FAILED",
  "REFUND",
  "SOS_ALERT",
  "SOS_UPDATE",
]);

export async function notify(input: {
  userId: string;
  type: NotificationType;
  title: string;
  body: string;
  href?: string;
  email?: boolean;
}) {
  const user = await prisma.user.findUnique({ where: { id: input.userId } });
  if (!user) return;
  const preference = await prisma.notificationPreference.findUnique({
    where: { userId_channel: { userId: input.userId, channel: input.type } },
  });
  const inApp = preference?.inAppEnabled ?? true;
  if (inApp || ALWAYS_IN_APP.has(input.type)) {
    await prisma.notification.create({
      data: {
        userId: input.userId,
        type: input.type,
        title: input.title,
        body: input.body.slice(0, 240),
        href: input.href,
      },
    });
    await publishUserEvent(input.userId, {
      kind: "notification",
      notificationType: input.type,
      title: input.title,
      href: input.href,
    });
  }
  const emailEnabled = input.email !== false && (preference?.emailEnabled ?? true);
  if (emailEnabled) {
    const rendered = renderBrandedEmail({
      subject: input.title,
      moduleName: "Fight D Fear Notification",
      heading: input.title,
      greeting: user.name ? `Hello ${user.name},` : "Hello,",
      paragraphs: [input.body],
      ctaLabel: input.href ? "View Details" : undefined,
      ctaUrl: input.href,
    });
    await enqueue("EMAIL", {
      to: user.email,
      subject: rendered.subject,
      body: rendered.text,
      html: rendered.html,
      attachments: [rendered.attachment],
    });
  }
}

export async function notifyAdmins(input: Omit<Parameters<typeof notify>[0], "userId">) {
  const admins = await prisma.user.findMany({
    where: { role: { in: ["ADMIN", "SUPER_ADMIN"] }, status: "ACTIVE" },
    select: { id: true },
  });
  for (const admin of admins) {
    await notify({ ...input, userId: admin.id, email: false });
  }
}

export type NotificationList = Prisma.NotificationGetPayload<Record<string, never>>[];

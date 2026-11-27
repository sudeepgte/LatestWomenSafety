import { createHash, randomBytes } from "node:crypto";
import type { ModuleKey } from "@prisma/client";
import QRCode from "qrcode";
import { AppError } from "@/lib/errors";
import { prisma } from "@/server/database/prisma";

function hashToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

export async function issueCheckInCode(memberId: string, subjectType: string, subjectId: string) {
  let moduleKey: ModuleKey = "FITNESS";
  let providerId = "";
  if (subjectType === "BOOKING") {
    const booking = await prisma.booking.findFirst({
      where: { id: subjectId, memberId, status: "CONFIRMED", module: { in: ["FITNESS", "MARTIAL_ARTS", "EVENTS"] } },
    });
    if (!booking) throw new AppError("No confirmed booking is ready for check-in.", 404, "NOT_FOUND");
    moduleKey = booking.module;
    providerId = booking.providerId;
  } else if (subjectType === "ENROLLMENT") {
    const enrollment = await prisma.enrollment.findFirst({
      where: { id: subjectId, memberId, status: "CONFIRMED" },
      include: { batch: { include: { program: { include: { centre: true } } } } },
    });
    if (!enrollment) throw new AppError("Enrollment not found.", 404, "NOT_FOUND");
    moduleKey = "MARTIAL_ARTS";
    providerId = enrollment.batch.program.centre.ownerId;
  } else if (subjectType === "REGISTRATION") {
    const registration = await prisma.eventRegistration.findFirst({
      where: { id: subjectId, memberId, status: "CONFIRMED" },
      include: { event: { include: { host: true } } },
    });
    if (!registration) throw new AppError("Registration not found.", 404, "NOT_FOUND");
    moduleKey = "EVENTS";
    providerId = registration.event.host.userId;
  } else {
    throw new AppError("Check-in is not available for this record.", 400, "INVALID_SUBJECT");
  }
  const token = randomBytes(24).toString("base64url");
  await prisma.qrChallenge.create({
    data: {
      tokenHash: hashToken(token),
      module: moduleKey,
      subjectType,
      subjectId,
      memberId,
      expiresAt: new Date(Date.now() + 2 * 60 * 1000),
    },
  });
  const dataUrl = await QRCode.toDataURL(token, { margin: 1, width: 240 });
  return { token, expiresInSeconds: 120, qrDataUrl: dataUrl, providerId };
}

export async function redeemCheckIn(providerId: string, token: string) {
  const challenge = await prisma.qrChallenge.findUnique({ where: { tokenHash: hashToken(token) } });
  if (!challenge || challenge.usedAt || challenge.expiresAt.getTime() < Date.now()) {
    throw new AppError("This check-in code is invalid or expired.", 400, "INVALID_CHECKIN");
  }
  const attendance = await prisma.$transaction(async (tx) => {
    const current = await tx.qrChallenge.findUnique({ where: { id: challenge.id } });
    if (!current || current.usedAt) throw new AppError("This check-in code was already used.", 409, "CHECKIN_USED");
    let resolvedProvider = "";
    if (current.subjectType === "BOOKING") {
      const booking = await tx.booking.findUnique({ where: { id: current.subjectId } });
      resolvedProvider = booking?.providerId || "";
    } else if (current.subjectType === "ENROLLMENT") {
      const enrollment = await tx.enrollment.findUnique({
        where: { id: current.subjectId },
        include: { batch: { include: { program: { include: { centre: true } } } } },
      });
      resolvedProvider = enrollment?.batch.program.centre.ownerId || "";
    } else if (current.subjectType === "REGISTRATION") {
      const registration = await tx.eventRegistration.findUnique({
        where: { id: current.subjectId },
        include: { event: { include: { host: true } } },
      });
      resolvedProvider = registration?.event.host.userId || "";
    }
    if (resolvedProvider !== providerId) throw new AppError("You cannot check in this code.", 403, "FORBIDDEN");
    await tx.qrChallenge.update({ where: { id: current.id }, data: { usedAt: new Date() } });
    return tx.attendance.create({
      data: {
        module: current.module,
        memberId: current.memberId,
        providerId,
        bookingId: current.subjectType === "BOOKING" ? current.subjectId : null,
        enrollmentId: current.subjectType === "ENROLLMENT" ? current.subjectId : null,
        registrationId: current.subjectType === "REGISTRATION" ? current.subjectId : null,
        tokenHash: current.tokenHash,
      },
    });
  });
  return attendance;
}

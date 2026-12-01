import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { AppError } from "@/lib/errors";
import { prisma } from "@/server/database/prisma";

const MAX_BYTES = 5 * 1024 * 1024;
const ALLOWED = new Map<string, string[]>([
  ["application/pdf", ["%PDF"]],
  ["image/png", ["\u0089PNG"]],
  ["image/jpeg", ["\u00ff\u00d8\u00ff"]],
  ["image/webp", ["RIFF"]],
]);

const PPT_MIMES = new Map<string, string[]>([
  ["application/vnd.ms-powerpoint", ["\u00d0\u00cf\u0011\u00e0"]],
  ["application/vnd.openxmlformats-officedocument.presentationml.presentation", ["PK\u0003\u0004"]],
]);

function maxBytesForPurpose(purpose?: string): number {
  if (purpose === "entrepreneur_pitch_deck") return 50 * 1024 * 1024;
  if (purpose === "entrepreneur_logo" || purpose === "entrepreneur_showcase") return 10 * 1024 * 1024;
  return MAX_BYTES;
}

function rootDir() {
  return path.join(process.cwd(), "storage", "private");
}

export function assertUpload(bytes: Buffer, mimeType: string, fileName: string, purpose?: string) {
  const limitBytes = maxBytesForPurpose(purpose);
  if (bytes.length === 0 || bytes.length > limitBytes) {
    const limitMb = Math.round(limitBytes / (1024 * 1024));
    throw new AppError(`Files must be between 1 byte and ${limitMb} MB.`, 400, "INVALID_FILE");
  }
  if (purpose === "avatar" && mimeType !== "image/jpeg" && mimeType !== "image/png") {
    throw new AppError("Profile photo must be a JPG or PNG image.", 400, "INVALID_FILE");
  }
  if (
    (purpose === "entrepreneur_logo" || purpose === "entrepreneur_showcase") &&
    mimeType !== "image/jpeg" &&
    mimeType !== "image/png" &&
    mimeType !== "image/webp"
  ) {
    throw new AppError("Upload a JPG, PNG, or WEBP image.", 400, "INVALID_FILE");
  }
  const signatures =
    ALLOWED.get(mimeType) ??
    (purpose === "entrepreneur_pitch_deck" ? PPT_MIMES.get(mimeType) : undefined);
  if (!signatures) {
    throw new AppError(
      purpose === "entrepreneur_pitch_deck"
        ? "Upload a PDF, PPT, PPTX, JPG, PNG, or WEBP file."
        : "Upload a PDF, JPEG, or PNG file.",
      400,
      "INVALID_FILE",
    );
  }
  const header = bytes.subarray(0, 16).toString("latin1");
  if (!signatures.some((signature) => header.startsWith(signature))) {
    throw new AppError("The file contents do not match its type.", 400, "INVALID_FILE");
  }
  if (mimeType === "image/webp" && !bytes.subarray(0, 16).toString("latin1").includes("WEBP")) {
    throw new AppError("The file contents do not match its type.", 400, "INVALID_FILE");
  }
  if (!/^[\w.\- ()]{1,120}$/.test(fileName)) {
    throw new AppError("Use a simpler file name.", 400, "INVALID_FILE");
  }
}

export async function savePrivateFile(input: {
  ownerId: string;
  bytes: Buffer;
  mimeType: string;
  fileName: string;
  purpose: string;
  visibility?: "PUBLIC" | "PRIVATE";
}) {
  assertUpload(input.bytes, input.mimeType, input.fileName, input.purpose);
  const storageKey = `${input.ownerId}/${randomUUID()}`;
  const fullPath = path.join(rootDir(), storageKey);
  await mkdir(path.dirname(fullPath), { recursive: true });
  await writeFile(fullPath, input.bytes);
  return prisma.uploadedFile.create({
    data: {
      ownerId: input.ownerId,
      storageKey,
      fileName: input.fileName,
      mimeType: input.mimeType,
      sizeBytes: input.bytes.length,
      purpose: input.purpose,
      visibility: input.visibility ?? "PRIVATE",
    },
  });
}

export async function readStoredFile(storageKey: string) {
  if (storageKey.includes("..") || path.isAbsolute(storageKey)) {
    throw new AppError("File not found.", 404, "NOT_FOUND");
  }
  const fullPath = path.join(rootDir(), storageKey);
  return readFile(fullPath);
}

export async function getOwnedFile(fileId: string, userId: string, allowAdmin: boolean) {
  const file = await prisma.uploadedFile.findUnique({ where: { id: fileId } });
  if (!file) throw new AppError("File not found.", 404, "NOT_FOUND");
  if (file.visibility === "PUBLIC") return file;
  if (file.ownerId === userId || allowAdmin) return file;

  // Check verification document ownership
  const sharedDocument = await prisma.verificationDocument.findFirst({
    where: { fileId, request: { userId } },
  });
  if (sharedDocument) return file;

  // Check legal matter document participation
  const matterDocument = await prisma.legalMatterDocument.findFirst({
    where: {
      fileId,
      matter: {
        OR: [
          { clientUserId: userId },
          { lawyerUserId: userId },
        ],
      },
    },
    include: { matter: true },
  });
  if (matterDocument) {
    // If the document is classified as LAWYER_INTERNAL / CONFIDENTIAL_WORK_PRODUCT,
    // only the assigned lawyer (or platform admin) can access it.
    if (
      (matterDocument.category === "LAWYER_INTERNAL" || matterDocument.category === "CONFIDENTIAL_WORK_PRODUCT") &&
      matterDocument.matter.lawyerUserId !== userId &&
      !allowAdmin
    ) {
      throw new AppError("Access denied: This document is restricted lawyer work product.", 403, "FORBIDDEN");
    }
    return file;
  }

  // Check Martial Arts certificate ownership (issuing centre owner or trainee member)
  const martialCert = await prisma.martialCertificate.findFirst({
    where: {
      fileId,
      OR: [
        { memberId: userId },
        { centre: { ownerId: userId } },
      ],
    },
    select: { id: true },
  });
  if (martialCert) return file;

  throw new AppError("You do not have access to this file.", 403, "FORBIDDEN");
}

export async function deleteVerificationDocument(userId: string, fileId: string) {
  const file = await prisma.uploadedFile.findUnique({ where: { id: fileId } });
  if (!file || file.ownerId !== userId) {
    throw new AppError("Document not found.", 404, "NOT_FOUND");
  }
  await prisma.verificationDocument.deleteMany({
    where: { fileId, request: { userId } },
  });
  await prisma.uploadedFile.delete({ where: { id: fileId } }).catch(() => {});
  return { deleted: true };
}

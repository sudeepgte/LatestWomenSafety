import { access, mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { AppError } from "@/lib/errors";
import { prisma } from "@/server/database/prisma";
import { audit } from "@/server/services/audit-service";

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

const AUDIO_MIMES = new Map<string, string[]>([
  ["audio/webm", ["\u001a\u0045\u00df\u00a3"]],
  ["audio/ogg", ["OggS"]],
  ["audio/wav", ["RIFF"]],
  ["audio/mp4", ["\u0000\u0000\u0000"]],
  ["audio/mpeg", ["ID3", "\u00ff\u00fb", "\u00ff\u00f3", "\u00ff\u00f2"]],
]);

const SOS_PROOF_MIMES = new Set([
  "video/mp4",
  "video/webm",
  "audio/mp4",
  "audio/m4a",
  "audio/x-m4a",
  "audio/aac",
  "audio/mpeg",
  "audio/webm",
  "audio/ogg",
  "audio/wav",
  "image/jpeg",
  "image/png",
  "image/webp",
]);

const VIDEO_MIMES = new Map<string, string[]>([
  ["video/mp4", ["ftyp"]],
  ["video/quicktime", ["ftyp"]],
  ["video/webm", ["\u001a\u0045\u00df\u00a3"]],
]);

const CREATOR_HUB_IMAGE_PURPOSES = new Set([
  "creator_hub_image",
  "creator_hub_avatar",
  "creator_hub_cover",
  "creator_hub_group_media",
]);

const CREATOR_HUB_VIDEO_PURPOSES = new Set(["creator_hub_video"]);

function maxBytesForPurpose(purpose?: string): number {
  if (purpose === "entrepreneur_pitch_deck" || purpose === "creator_hub_video") return 50 * 1024 * 1024;
  if (purpose === "sos_proof") return 25 * 1024 * 1024;
  if (
    purpose === "entrepreneur_logo" ||
    purpose === "entrepreneur_showcase" ||
    purpose === "chat_attachment" ||
    purpose === "chat_voice" ||
    purpose === "creator_hub_image" ||
    purpose === "creator_hub_avatar" ||
    purpose === "creator_hub_cover" ||
    purpose === "creator_hub_group_media" ||
    purpose === "creator_hub_chat_media"
  ) {
    return 10 * 1024 * 1024;
  }
  return MAX_BYTES;
}

function rootDir() {
  const cwd = process.cwd();
  if (cwd.endsWith(path.join(".next", "standalone"))) {
    return path.resolve(cwd, "..", "..", "storage", "private");
  }
  return path.join(cwd, "storage", "private");
}

export function assertUpload(bytes: Buffer, mimeType: string, fileName: string, purpose?: string) {
  const limitBytes = maxBytesForPurpose(purpose);
  if (bytes.length === 0 || bytes.length > limitBytes) {
    const limitMb = Math.round(limitBytes / (1024 * 1024));
    throw new AppError(`Files must be between 1 byte and ${limitMb} MB.`, 400, "INVALID_FILE");
  }
  const baseMime = mimeType.split(";")[0].trim().toLowerCase();
  if (!/^[\w.\- ()]{1,120}$/.test(fileName)) {
    throw new AppError("Use a simpler file name.", 400, "INVALID_FILE");
  }
  if (purpose === "glow_media") {
    if (!baseMime.startsWith("image/")) {
      throw new AppError("Upload an image file.", 400, "INVALID_FILE");
    }
    return;
  }
  if (purpose === "avatar" && mimeType !== "image/jpeg" && mimeType !== "image/png") {
    throw new AppError("Profile photo must be a JPG or PNG image.", 400, "INVALID_FILE");
  }
  if (
    (purpose === "entrepreneur_logo" ||
      purpose === "entrepreneur_showcase" ||
      purpose === "doctor_gallery" ||
      purpose === "lawyer_gallery" ||
      (purpose && CREATOR_HUB_IMAGE_PURPOSES.has(purpose))) &&
    mimeType !== "image/jpeg" &&
    mimeType !== "image/png" &&
    mimeType !== "image/webp"
  ) {
    throw new AppError("Upload a JPG, PNG, or WEBP image.", 400, "INVALID_FILE");
  }
  if (purpose === "sos_proof") {
    if (!SOS_PROOF_MIMES.has(baseMime)) {
      throw new AppError("Unsupported SOS evidence file format.", 400, "INVALID_FILE");
    }
    const isIsoBmff = baseMime === "video/mp4" || baseMime === "audio/mp4" || baseMime === "audio/m4a" || baseMime === "audio/x-m4a";
    if (isIsoBmff) {
      const boxType = bytes.subarray(4, 8).toString("latin1");
      if (boxType !== "ftyp" && boxType !== "mdat" && boxType !== "moov") {
        throw new AppError("The SOS media file contents do not match its type.", 400, "INVALID_FILE");
      }
    }
    return;
  }
  if (purpose && CREATOR_HUB_VIDEO_PURPOSES.has(purpose) && !VIDEO_MIMES.has(baseMime)) {
    throw new AppError("Upload an MP4, MOV, or WEBM video.", 400, "INVALID_FILE");
  }
  const signatures =
    ALLOWED.get(baseMime) ??
    (purpose === "entrepreneur_pitch_deck" ? PPT_MIMES.get(baseMime) : undefined) ??
    (purpose === "chat_voice" ? AUDIO_MIMES.get(baseMime) : undefined) ??
    ((purpose && (CREATOR_HUB_VIDEO_PURPOSES.has(purpose) || purpose === "creator_hub_chat_media"))
      ? VIDEO_MIMES.get(baseMime) ?? (purpose === "creator_hub_chat_media" ? AUDIO_MIMES.get(baseMime) : undefined)
      : undefined);
  if (!signatures) {
    throw new AppError(
      purpose === "entrepreneur_pitch_deck"
        ? "Upload a PDF, PPT, PPTX, JPG, PNG, or WEBP file."
        : purpose === "chat_voice"
          ? "Unsupported audio format."
          : purpose && CREATOR_HUB_VIDEO_PURPOSES.has(purpose)
            ? "Upload an MP4, MOV, or WEBM video."
            : "Upload a PDF, JPEG, or PNG file.",
      400,
      "INVALID_FILE",
    );
  }
  const header = bytes.subarray(0, 16).toString("latin1");
  const isFtypVideo = (baseMime === "video/mp4" || baseMime === "video/quicktime") && header.slice(4, 8) === "ftyp";
  if (!isFtypVideo && !signatures.some((signature) => header.startsWith(signature))) {
    throw new AppError("The file contents do not match its type.", 400, "INVALID_FILE");
  }
  if (mimeType === "image/webp" && !bytes.subarray(0, 16).toString("latin1").includes("WEBP")) {
    throw new AppError("The file contents do not match its type.", 400, "INVALID_FILE");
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

export async function storedFileExists(storageKey: string): Promise<boolean> {
  if (storageKey.includes("..") || path.isAbsolute(storageKey)) return false;
  const candidates = [
    path.join(rootDir(), storageKey),
    path.join(process.cwd(), ".next", "standalone", "storage", "private", storageKey),
    path.resolve(process.cwd(), "..", "..", "storage", "private", storageKey),
  ];
  for (const candidate of candidates) {
    try {
      await access(candidate);
      return true;
    } catch {
      // try next storage location
    }
  }
  return false;
}

export async function readStoredFile(storageKey: string) {
  if (storageKey.includes("..") || path.isAbsolute(storageKey)) {
    throw new AppError("File not found.", 404, "NOT_FOUND");
  }
  const candidates = [
    path.join(rootDir(), storageKey),
    path.join(process.cwd(), ".next", "standalone", "storage", "private", storageKey),
    path.resolve(process.cwd(), "..", "..", "storage", "private", storageKey),
  ];
  for (const candidate of candidates) {
    try {
      return await readFile(candidate);
    } catch {
      // try next storage location
    }
  }
  throw new AppError("File not found.", 404, "NOT_FOUND");
}

export async function getOwnedFile(fileId: string, userId: string, allowAdmin: boolean) {
  const file = await prisma.uploadedFile.findUnique({ where: { id: fileId } });
  if (!file) throw new AppError("File not found.", 404, "NOT_FOUND");
  if (file.visibility === "PUBLIC") return file;
  if (file.ownerId === userId) return file;
  if (allowAdmin) {
    if (file.purpose === "sos_proof") {
      await audit({
        actorId: userId,
        action: "ADMIN_SOS_EVIDENCE_ACCESSED",
        resourceType: "UploadedFile",
        resourceId: file.id,
      });
    }
    return file;
  }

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

  // Allow conversation participants to download chat attachments and voice notes
  if ((file.purpose === "chat_attachment" || file.purpose === "chat_voice") && userId) {
    const sharedMessage = await prisma.message.findFirst({
      where: {
        body: { contains: fileId },
        conversation: { participants: { some: { userId } } },
      },
      select: { id: true },
    });
    if (sharedMessage) return file;
  }

  // Allow authenticated users to view approved doctors' clinic gallery images
  if (file.purpose === "doctor_gallery" && userId) {
    const approvedDoctor = await prisma.doctorProfile.findFirst({
      where: {
        userId: file.ownerId,
        user: {
          status: "ACTIVE",
          verificationRequests: { some: { module: "DOCTORS", status: "APPROVED" } },
        },
      },
      select: { professionalData: true },
    });
    const gallery = (approvedDoctor?.professionalData as { gallery?: { images?: Array<{ fileId?: string }> } } | null)
      ?.gallery?.images;
    if (Array.isArray(gallery) && gallery.some((img) => img.fileId === fileId)) {
      return file;
    }
  }

  // Allow approved active Investors to view pitch decks, showcase photos, and founder portraits of published proposals
  if (
    userId &&
    (file.purpose === "entrepreneur_pitch_deck" ||
      file.purpose === "entrepreneur_showcase" ||
      file.purpose === "entrepreneur_logo")
  ) {
    const approvedInvestor = await prisma.verificationRequest.findFirst({
      where: {
        userId,
        module: "INVESTORS",
        status: "APPROVED",
        user: { status: "ACTIVE" },
      },
      select: { id: true },
    });
    if (approvedInvestor) {
      const publishedProposal = await prisma.proposal.findFirst({
        where: {
          status: { in: ["PUBLISHED", "FUNDED"] },
          entrepreneur: {
            userId: file.ownerId,
            user: {
              status: "ACTIVE",
              verificationRequests: { some: { module: "ENTREPRENEURS", status: "APPROVED" } },
            },
          },
        },
        select: { id: true, pitchDeckFileId: true, imageFileIds: true, entrepreneur: { select: { professionalData: true } } },
      });
      if (publishedProposal) {
        const imageIds = Array.isArray(publishedProposal.imageFileIds) ? publishedProposal.imageFileIds : [];
        const portraitId = (publishedProposal.entrepreneur.professionalData as { personal?: { portraitFileId?: string } } | null)?.personal?.portraitFileId;
        if (
          publishedProposal.pitchDeckFileId === fileId ||
          imageIds.includes(fileId) ||
          portraitId === fileId
        ) {
          return file;
        }
      }
    }
  }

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

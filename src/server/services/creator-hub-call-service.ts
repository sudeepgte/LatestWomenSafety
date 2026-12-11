import { randomUUID } from "node:crypto";
import { AppError } from "@/lib/errors";
import { encodeChatMessage } from "@/lib/chat-message";
import { prisma } from "@/server/database/prisma";
import { publishUserEvent } from "@/server/redis/pubsub";
import { notify } from "@/server/services/notification-service";
import {
  assertCreatorNotRestricted,
  ensureSocialProfile,
  isBlockedBetween,
  isFollowing,
  isMutualFollowing,
} from "@/server/services/creator-hub-authz";
import { rateLimit } from "@/server/security/rate-limit";

function newId() {
  return randomUUID();
}

async function assertCanCall(callerId: string, calleeId: string) {
  await assertCreatorNotRestricted(callerId, "MESSAGE");
  await assertCreatorNotRestricted(calleeId, "MESSAGE");
  if (await isBlockedBetween(callerId, calleeId)) {
    throw new AppError("Calling is not available for this member.", 403, "BLOCKED");
  }
  const privacy = await prisma.socialPrivacySettings.findUnique({
    where: { userId: calleeId },
    select: { allowCalls: true },
  });
  const rule = privacy?.allowCalls || "FOLLOWERS";
  if (rule === "NONE") throw new AppError("This member is not accepting calls.", 403, "CALL_NOT_ALLOWED");
  const [mutual, followsCallee] = await Promise.all([
    isMutualFollowing(callerId, calleeId),
    isFollowing(callerId, calleeId),
  ]);
  if (rule === "MUTUALS" && !mutual) {
    throw new AppError("Calls are limited to mutual approved followers.", 403, "CALL_NOT_ALLOWED");
  }
  if (rule === "FOLLOWERS" && !followsCallee && !mutual) {
    throw new AppError("Only approved followers can call this member.", 403, "CALL_NOT_ALLOWED");
  }
}

export async function startCall(
  callerId: string,
  input: { conversationId: string; callType: "VOICE" | "VIDEO" },
) {
  await rateLimit(`creator-call:${callerId}`, 8, 60_000);
  const conv = await prisma.conversation.findUnique({
    where: { id: input.conversationId },
    include: { participants: true, socialMeta: true },
  });
  if (!conv || conv.module !== "CREATOR_HUB" || !conv.participants.some((p) => p.userId === callerId && !p.blocked)) {
    throw new AppError("Conversation not found.", 404, "NOT_FOUND");
  }
  if (conv.socialMeta?.kind !== "DIRECT") {
    throw new AppError("Group calling requires a media relay that is not configured.", 400, "GROUP_CALL_UNAVAILABLE");
  }
  const callee = conv.participants.find((p) => p.userId !== callerId && !p.blocked);
  if (!callee) throw new AppError("The other member is unavailable.", 404, "NOT_FOUND");
  await assertCanCall(callerId, callee.userId);

  const busy = await prisma.socialCallSession.findFirst({
    where: {
      status: { in: ["RINGING", "CONNECTING", "CONNECTED"] },
      OR: [{ callerId }, { calleeId: callerId }, { callerId: callee.userId }, { calleeId: callee.userId }],
      createdAt: { gt: new Date(Date.now() - 2 * 60 * 60 * 1000) },
    },
  });
  if (busy) throw new AppError("A call is already in progress.", 409, "BUSY");

  const call = await prisma.socialCallSession.create({
    data: {
      id: newId(),
      conversationId: conv.id,
      callerId,
      calleeId: callee.userId,
      callType: input.callType,
      status: "RINGING",
    },
  });
  const { profile } = await ensureSocialProfile(callerId);
  await publishUserEvent(callee.userId, {
    kind: "call_signal",
    conversationId: conv.id,
    id: call.id,
    senderId: callerId,
    status: "RINGING",
    payload: { callType: input.callType, callerName: profile.displayName },
  });
  await notify({
    userId: callee.userId,
    type: "MESSAGE",
    title: `${profile.displayName} is calling`,
    body: input.callType === "VIDEO" ? "Incoming video call" : "Incoming voice call",
    href: `/dashboard/creator-hub/messages?c=${conv.id}`,
    email: false,
  });
  return { ...call, calleeId: callee.userId };
}

async function loadCallForUser(userId: string, callId: string) {
  const call = await prisma.socialCallSession.findUnique({ where: { id: callId } });
  if (!call || (call.callerId !== userId && call.calleeId !== userId)) {
    throw new AppError("Call not found.", 404, "NOT_FOUND");
  }
  return call;
}

async function writeCallHistory(call: {
  id: string;
  conversationId: string;
  callerId: string;
  callType: string;
  status: string;
  durationSeconds: number | null;
}) {
  const outcome =
    call.status === "ENDED" || call.status === "COMPLETED"
      ? "COMPLETED"
      : call.status === "DECLINED"
        ? "DECLINED"
        : call.status === "FAILED"
          ? "FAILED"
          : "MISSED";
  const label =
    outcome === "COMPLETED"
      ? `${call.callType === "VIDEO" ? "Video" : "Voice"} call`
      : outcome === "DECLINED"
        ? `Declined ${call.callType === "VIDEO" ? "video" : "voice"} call`
        : outcome === "FAILED"
          ? "Call failed"
          : `Missed ${call.callType === "VIDEO" ? "video" : "voice"} call`;
  await prisma.message.create({
    data: {
      conversationId: call.conversationId,
      senderId: call.callerId,
      body: encodeChatMessage({
        kind: "CALL",
        text: label,
        call: {
          callId: call.id,
          callType: call.callType === "VIDEO" ? "VIDEO" : "VOICE",
          outcome,
          durationSeconds: call.durationSeconds ?? undefined,
        },
      }),
    },
  });
  const participants = await prisma.conversationParticipant.findMany({
    where: { conversationId: call.conversationId },
    select: { userId: true },
  });
  for (const participant of participants) {
    await publishUserEvent(participant.userId, {
      kind: "chat_message",
      conversationId: call.conversationId,
      senderId: call.callerId,
    });
  }
}

export async function updateCall(
  userId: string,
  callId: string,
  action: "accept" | "decline" | "connected" | "end" | "miss" | "fail" | "busy",
) {
  const call = await loadCallForUser(userId, callId);
  if (action === "accept") {
    if (call.calleeId !== userId) throw new AppError("Only the recipient can accept this call.", 403, "FORBIDDEN");
    if (call.status !== "RINGING") throw new AppError("This call is no longer ringing.", 409, "CALL_STATE");
    return prisma.socialCallSession.update({ where: { id: callId }, data: { status: "CONNECTING" } });
  }
  if (action === "connected") {
    if (call.status !== "CONNECTING" && call.status !== "RINGING") return call;
    return prisma.socialCallSession.update({
      where: { id: callId },
      data: { status: "CONNECTED", startedAt: call.startedAt ?? new Date() },
    });
  }

  const terminal = ["ENDED", "DECLINED", "MISSED", "FAILED", "BUSY"];
  if (terminal.includes(call.status)) return call;

  const status =
    action === "decline" ? "DECLINED" : action === "miss" ? "MISSED" : action === "fail" ? "FAILED" : action === "busy" ? "BUSY" : "ENDED";
  const endedAt = new Date();
  const durationSeconds =
    call.startedAt && status === "ENDED" ? Math.max(0, Math.round((endedAt.getTime() - call.startedAt.getTime()) / 1000)) : null;
  const updated = await prisma.socialCallSession.update({
    where: { id: callId },
    data: { status, endedAt, durationSeconds },
  });
  await writeCallHistory(updated);
  const otherId = call.callerId === userId ? call.calleeId : call.callerId;
  await publishUserEvent(otherId, {
    kind: "call_signal",
    conversationId: call.conversationId,
    id: call.id,
    senderId: userId,
    status,
  });
  if (status === "MISSED") {
    await notify({
      userId: call.calleeId,
      type: "MESSAGE",
      title: "Missed call",
      body: call.callType === "VIDEO" ? "You missed a video call." : "You missed a voice call.",
      href: `/dashboard/creator-hub/messages?c=${call.conversationId}`,
      email: false,
    });
  }
  return updated;
}

export async function getCall(userId: string, callId: string) {
  return loadCallForUser(userId, callId);
}

export async function listIncomingCalls(userId: string) {
  return prisma.socialCallSession.findMany({
    where: { calleeId: userId, status: "RINGING", createdAt: { gt: new Date(Date.now() - 60_000) } },
    orderBy: { createdAt: "desc" },
    take: 5,
  });
}

export function getIceServers() {
  const stun = process.env.NEXT_PUBLIC_WEBRTC_STUN_URL || "stun:stun.l.google.com:19302";
  const servers: Array<{ urls: string; username?: string; credential?: string }> = [{ urls: stun }];
  if (process.env.WEBRTC_TURN_URL && process.env.WEBRTC_TURN_USERNAME && process.env.WEBRTC_TURN_CREDENTIAL) {
    servers.push({
      urls: process.env.WEBRTC_TURN_URL,
      username: process.env.WEBRTC_TURN_USERNAME,
      credential: process.env.WEBRTC_TURN_CREDENTIAL,
    });
  }
  return { iceServers: servers, turnConfigured: servers.length > 1 };
}

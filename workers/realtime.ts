import { createHmac, timingSafeEqual } from "node:crypto";
import { createServer } from "node:http";
import { Server } from "socket.io";
import { checkDatabaseHealth } from "../src/server/database/prisma";
import { prisma } from "../src/server/database/prisma";
import { hashSecret } from "../src/lib/secrets";
import { checkRedisHealth, closeRedis } from "../src/server/redis/client";
import { subscribeDoctorAvailability, subscribeUserEvents } from "../src/server/redis/pubsub";

const port = Number(process.env.REALTIME_PORT || 3001);
const httpServer = createServer(async (req, res) => {
  if (req.url === "/health") {
    const [db, redis] = await Promise.all([checkDatabaseHealth(2000), checkRedisHealth(1500)]);
    const ok = db.ok;
    res.writeHead(ok ? 200 : 503, { "content-type": "application/json" });
    res.end(
      JSON.stringify({
        ok,
        status: !ok ? "unavailable" : !redis.configured || redis.ok ? "ok" : "degraded",
        service: "fight-d-fear-realtime",
        database: db,
        redis,
      }),
    );
    return;
  }
  res.writeHead(404);
  res.end();
});

const io = new Server(httpServer, {
  cors: {
    origin: process.env.APP_ORIGIN || "http://localhost:3000",
    credentials: true,
  },
});

function verifySignedSocketToken(token: string): string | null {
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  const [userId, expStr, sig] = parts;
  const exp = Number(expStr);
  if (!userId || !Number.isFinite(exp) || Date.now() > exp) return null;
  const secret = process.env.AUTH_SECRET;
  if (!secret) return null;
  const expected = createHmac("sha256", secret).update(`${userId}.${expStr}`).digest("hex");
  const a = Buffer.from(expected);
  const b = Buffer.from(sig);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  return userId;
}

const onlineSockets = new Map<string, Set<string>>();
const lastSeenAt = new Map<string, string>();

io.use(async (socket, next) => {
  try {
    const token = String(socket.handshake.auth?.token || "");
    if (!token) return next(new Error("Unauthorized"));

    const signedUserId = verifySignedSocketToken(token);
    if (signedUserId) {
      socket.data.userId = signedUserId;
      return next();
    }

    const session = await prisma.session.findUnique({
      where: { tokenHash: hashSecret(token) },
      include: { user: true },
    });
    if (!session || session.expiresAt < new Date()) return next(new Error("Unauthorized"));
    socket.data.userId = session.userId;
    next();
  } catch (error) {
    next(error instanceof Error ? error : new Error("Unauthorized"));
  }
});

async function isConversationParticipant(conversationId: string, userId: string): Promise<boolean> {
  const found = await prisma.conversationParticipant.findUnique({
    where: { conversationId_userId: { conversationId, userId } },
    select: { blocked: true },
  });
  return Boolean(found && !found.blocked);
}

io.on("connection", (socket) => {
  const userId = String(socket.data.userId);
  socket.join(`user:${userId}`);

  const activeSet = onlineSockets.get(userId) || new Set<string>();
  const wasOffline = activeSet.size === 0;
  activeSet.add(socket.id);
  onlineSockets.set(userId, activeSet);

  if (wasOffline) {
    io.emit("presence:update", { userId, online: true, lastSeenAt: null });
  }

  socket.on("presence:query", (userIds: string[], ack?: (res: Record<string, { online: boolean; lastSeenAt: string | null }>) => void) => {
    if (!Array.isArray(userIds) || typeof ack !== "function") return;
    const out: Record<string, { online: boolean; lastSeenAt: string | null }> = {};
    for (const id of userIds.slice(0, 50)) {
      const online = (onlineSockets.get(id)?.size ?? 0) > 0;
      out[id] = { online, lastSeenAt: online ? null : lastSeenAt.get(id) || null };
    }
    ack(out);
  });

  socket.on("conv:join", async (conversationId: string) => {
    if (!conversationId || typeof conversationId !== "string") return;
    if (await isConversationParticipant(conversationId, userId)) {
      socket.join(`conv:${conversationId}`);
    }
  });

  socket.on("typing:start", async (data: { conversationId?: string }) => {
    if (!data?.conversationId) return;
    if (!(await isConversationParticipant(data.conversationId, userId))) return;
    socket.to(`conv:${data.conversationId}`).emit("typing:update", {
      conversationId: data.conversationId,
      userId,
      typing: true,
    });
  });

  socket.on("typing:stop", async (data: { conversationId?: string }) => {
    if (!data?.conversationId) return;
    if (!(await isConversationParticipant(data.conversationId, userId))) return;
    socket.to(`conv:${data.conversationId}`).emit("typing:update", {
      conversationId: data.conversationId,
      userId,
      typing: false,
    });
  });

  async function authorizedCallPeer(callId: string, targetUserId: string) {
    if (!callId || !targetUserId) return null;
    const call = await prisma.socialCallSession.findUnique({ where: { id: callId } });
    if (!call) return null;
    const participant = call.callerId === userId || call.calleeId === userId;
    const targetIsPeer = call.callerId === targetUserId || call.calleeId === targetUserId;
    if (!participant || !targetIsPeer || targetUserId === userId) return null;
    if (["ENDED", "DECLINED", "MISSED", "FAILED", "BUSY"].includes(call.status) && call.status !== "RINGING") {
      if (!["RINGING", "CONNECTING", "CONNECTED"].includes(call.status)) return null;
    }
    return call;
  }

  socket.on(
    "call:initiate",
    async (data: {
      callId: string;
      conversationId: string;
      targetUserId: string;
      callType: "VOICE" | "VIDEO";
      callerName: string;
      callerAvatarFileId?: string | null;
    }) => {
      if (!data?.callId || !data?.conversationId || !data?.targetUserId) return;
      const call = await authorizedCallPeer(data.callId, data.targetUserId);
      if (!call || call.callerId !== userId || call.conversationId !== data.conversationId) {
        socket.emit("call:error", { callId: data.callId, message: "Not authorized for this call." });
        return;
      }
      const targetOnline = (onlineSockets.get(data.targetUserId)?.size ?? 0) > 0;
      if (!targetOnline) {
        socket.emit("call:unavailable", { callId: data.callId, targetUserId: data.targetUserId });
        return;
      }
      io.to(`user:${data.targetUserId}`).emit("call:incoming", {
        callId: data.callId,
        conversationId: data.conversationId,
        callerUserId: userId,
        callerName: data.callerName,
        callerAvatarFileId: data.callerAvatarFileId || null,
        callType: data.callType,
      });
    },
  );

  socket.on("call:accept", async (data: { callId: string; targetUserId: string }) => {
    if (!(await authorizedCallPeer(data?.callId, data?.targetUserId))) return;
    io.to(`user:${data.targetUserId}`).emit("call:accepted", { callId: data.callId, byUserId: userId });
  });

  socket.on("call:decline", async (data: { callId: string; targetUserId: string }) => {
    if (!(await authorizedCallPeer(data?.callId, data?.targetUserId))) return;
    io.to(`user:${data.targetUserId}`).emit("call:declined", { callId: data.callId, byUserId: userId });
  });

  socket.on("call:cancel", async (data: { callId: string; targetUserId: string }) => {
    if (!(await authorizedCallPeer(data?.callId, data?.targetUserId))) return;
    io.to(`user:${data.targetUserId}`).emit("call:cancelled", { callId: data.callId, byUserId: userId });
  });

  socket.on("call:busy", async (data: { callId: string; targetUserId: string }) => {
    if (!(await authorizedCallPeer(data?.callId, data?.targetUserId))) return;
    io.to(`user:${data.targetUserId}`).emit("call:busy", { callId: data.callId, byUserId: userId });
  });

  socket.on("call:end", async (data: { callId: string; targetUserId: string }) => {
    const call = await prisma.socialCallSession.findUnique({ where: { id: data?.callId || "" } });
    if (!call || (call.callerId !== userId && call.calleeId !== userId)) return;
    const peer = call.callerId === userId ? call.calleeId : call.callerId;
    io.to(`user:${peer}`).emit("call:ended", { callId: data.callId, byUserId: userId });
  });

  socket.on("webrtc:offer", async (data: { callId: string; targetUserId: string; sdp: unknown }) => {
    if (!data?.sdp || !(await authorizedCallPeer(data.callId, data.targetUserId))) return;
    io.to(`user:${data.targetUserId}`).emit("webrtc:offer", { callId: data.callId, fromUserId: userId, sdp: data.sdp });
  });

  socket.on("webrtc:answer", async (data: { callId: string; targetUserId: string; sdp: unknown }) => {
    if (!data?.sdp || !(await authorizedCallPeer(data.callId, data.targetUserId))) return;
    io.to(`user:${data.targetUserId}`).emit("webrtc:answer", { callId: data.callId, fromUserId: userId, sdp: data.sdp });
  });

  socket.on("webrtc:ice-candidate", async (data: { callId: string; targetUserId: string; candidate: unknown }) => {
    if (!data?.candidate || !(await authorizedCallPeer(data.callId, data.targetUserId))) return;
    io.to(`user:${data.targetUserId}`).emit("webrtc:ice-candidate", {
      callId: data.callId,
      fromUserId: userId,
      candidate: data.candidate,
    });
  });

  socket.on("disconnect", () => {
    const set = onlineSockets.get(userId);
    if (set) {
      set.delete(socket.id);
      if (set.size === 0) {
        onlineSockets.delete(userId);
        const nowIso = new Date().toISOString();
        lastSeenAt.set(userId, nowIso);
        io.emit("presence:update", { userId, online: false, lastSeenAt: nowIso });
      }
    }
  });
});

subscribeUserEvents((userId, event) => {
  io.to(`user:${userId}`).emit("update", event);
  if (event.kind === "chat_message") {
    io.to(`user:${userId}`).emit("chat:message", event.payload);
  } else if (event.kind === "call_signal") {
    io.to(`user:${userId}`).emit("call:signal", event);
  } else if (event.kind === "chat_read") {
    io.to(`user:${userId}`).emit("chat:read", {
      conversationId: event.conversationId,
      readerId: event.senderId,
      ...(typeof event.payload === "object" && event.payload ? event.payload : {}),
    });
  }
});

subscribeDoctorAvailability((snapshot) => {
  io.emit("doctor:availability", snapshot);
});

httpServer.on("error", (error: NodeJS.ErrnoException) => {
  if (error.code === "EADDRINUSE") {
    console.error(`[realtime] Port ${port} is already in use. Skipping duplicate instance.`);
    process.exit(0);
  }
  console.error(`[realtime] Server error: ${error.message}`);
  process.exit(1);
});
httpServer.listen(port, () => console.log(`[realtime] Realtime server listening on ${port}`));
process.once("SIGINT", () => void closeRedis().finally(() => process.exit(0)));
process.once("SIGTERM", () => void closeRedis().finally(() => process.exit(0)));

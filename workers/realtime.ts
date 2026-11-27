import { createServer } from "node:http";
import { Server } from "socket.io";
import { prisma } from "../src/server/database/prisma";
import { hashSecret } from "../src/lib/secrets";

const port = Number(process.env.REALTIME_PORT || 3001);
const httpServer = createServer((req, res) => {
  if (req.url === "/health") {
    res.writeHead(200, { "content-type": "application/json" });
    res.end(JSON.stringify({ ok: true }));
    return;
  }
  res.writeHead(404);
  res.end();
});

const io = new Server(httpServer, { cors: { origin: process.env.APP_ORIGIN || "http://localhost:3000" } });

io.use(async (socket, next) => {
  try {
    const token = String(socket.handshake.auth?.token || "");
    const session = await prisma.session.findUnique({ where: { tokenHash: hashSecret(token) }, include: { user: true } });
    if (!session || session.expiresAt < new Date()) return next(new Error("Unauthorized"));
    socket.data.userId = session.userId;
    next();
  } catch (error) {
    next(error instanceof Error ? error : new Error("Unauthorized"));
  }
});

io.on("connection", (socket) => {
  socket.join(`user:${socket.data.userId}`);
});

httpServer.listen(port, () => console.log(`Realtime server listening on ${port}`));

import { commandRedis, getRedisSubscriber } from "@/server/redis/client";

export const USER_CHANNEL_PREFIX = "fdf:rt:user:";
export const DOCTOR_AVAILABILITY_CHANNEL = "fdf:rt:doctor:avail";

export async function publishDoctorAvailability(snapshot: unknown) {
  const redis = await commandRedis();
  if (!redis) return;
  try {
    await redis.publish(DOCTOR_AVAILABILITY_CHANNEL, JSON.stringify(snapshot));
  } catch (error) {
    console.error(`Redis doctor availability publish failed: ${error instanceof Error ? error.message : "unknown error"}`);
  }
}

export type RealtimeEvent = {
  kind: "notification" | "booking" | "attendance" | "membership" | "event" | "chat_message" | "chat_read" | "call_signal";
  module?: string;
  id?: string;
  conversationId?: string;
  senderId?: string;
  status?: string;
  notificationType?: string;
  href?: string;
  title?: string;
  payload?: unknown;
  at: string;
};

export async function publishUserEvent(userId: string, event: Omit<RealtimeEvent, "at">) {
  const redis = await commandRedis();
  if (!redis || !userId) return;
  const payload: RealtimeEvent = { ...event, at: new Date().toISOString() };
  try {
    await redis.publish(`${USER_CHANNEL_PREFIX}${userId}`, JSON.stringify(payload));
  } catch (error) {
    console.error(`Redis publish failed: ${error instanceof Error ? error.message : "unknown error"}`);
  }
}

export function subscribeUserEvents(onEvent: (userId: string, event: RealtimeEvent) => void) {
  const redis = getRedisSubscriber();
  if (!redis) return null;
  const pattern = `${USER_CHANNEL_PREFIX}*`;
  const subscribeNow = () => {
    if (redis.status !== "ready") return;
    void redis.psubscribe(pattern).catch((error: Error) => {
      console.error(`Redis subscribe failed: ${error.message}`);
    });
  };
  redis.on("pmessage", (_pattern, channel, message) => {
    const userId = channel.slice(USER_CHANNEL_PREFIX.length);
    if (!userId) return;
    try {
      const event = JSON.parse(message) as RealtimeEvent;
      if (!event || typeof event.kind !== "string") return;
      onEvent(userId, event);
    } catch (error) {
      console.error(`Redis realtime payload ignored: ${error instanceof Error ? error.message : "unknown error"}`);
    }
  });
  redis.on("ready", subscribeNow);
  subscribeNow();
  return redis;
}

export function subscribeDoctorAvailability(onUpdate: (snapshot: unknown) => void) {
  const redis = getRedisSubscriber();
  if (!redis) return null;
  const subscribeNow = () => {
    if (redis.status !== "ready") return;
    void redis.subscribe(DOCTOR_AVAILABILITY_CHANNEL).catch((error: Error) => {
      console.error(`Redis doctor availability subscribe failed: ${error.message}`);
    });
  };
  redis.on("message", (channel, message) => {
    if (channel !== DOCTOR_AVAILABILITY_CHANNEL) return;
    try {
      onUpdate(JSON.parse(message));
    } catch {
      // ignore malformed payload
    }
  });
  redis.on("ready", subscribeNow);
  subscribeNow();
  return redis;
}

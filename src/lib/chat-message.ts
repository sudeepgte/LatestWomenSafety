export type ChatAttachmentPayload = {
  fileId: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
};

export type ChatCallPayload = {
  callId: string;
  callType: "VOICE" | "VIDEO";
  outcome: "COMPLETED" | "MISSED" | "DECLINED" | "FAILED";
  durationSeconds?: number;
};

export type ParsedChatMessage =
  | { kind: "TEXT"; text: string }
  | { kind: "ATTACHMENT"; text: string; attachment: ChatAttachmentPayload }
  | { kind: "VOICE"; text: string; attachment: ChatAttachmentPayload; durationSeconds: number }
  | { kind: "CALL"; text: string; call: ChatCallPayload };

const PREFIX = "__FDF_MSG__:";

export function encodeChatMessage(payload: ParsedChatMessage): string {
  if (payload.kind === "TEXT") return payload.text;
  return `${PREFIX}${JSON.stringify(payload)}`;
}

export function parseChatMessage(raw: string): ParsedChatMessage {
  if (!raw.startsWith(PREFIX)) {
    return { kind: "TEXT", text: raw };
  }
  try {
    const parsed = JSON.parse(raw.slice(PREFIX.length)) as ParsedChatMessage;
    if (parsed && typeof parsed.kind === "string") {
      return parsed;
    }
  } catch {
    // Fallback to plain text if malformed
  }
  return { kind: "TEXT", text: raw };
}

export function messagePreviewText(raw: string): string {
  const parsed = parseChatMessage(raw);
  if (parsed.kind === "ATTACHMENT") return `Attachment: ${parsed.attachment.fileName}`;
  if (parsed.kind === "VOICE") return `Voice message (${parsed.durationSeconds}s)`;
  if (parsed.kind === "CALL") return parsed.text;
  return parsed.text;
}

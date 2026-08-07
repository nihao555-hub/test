export type StoredMessage = {
  id: string;
  direction: "inbound" | "outbound" | "status" | "system";
  conversationKey: string;
  from?: string;
  to?: string;
  phoneNumberId?: string;
  wabaId?: string;
  type?: string;
  body?: string;
  status?: string;
  raw: unknown;
  createdAt: string;
};

export type ConversationSummary = {
  key: string;
  peer: string;
  phoneNumberId?: string;
  lastMessage?: string;
  lastAt?: string;
  unread: number;
};

const messages: StoredMessage[] = [];
const webhookEvents: Array<{ at: string; headers: Record<string, string>; body: unknown }> = [];
const MAX = 2000;

export function addMessage(message: Omit<StoredMessage, "id" | "createdAt"> & { id?: string; createdAt?: string }) {
  const item: StoredMessage = {
    id: message.id || `msg_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    createdAt: message.createdAt || new Date().toISOString(),
    direction: message.direction,
    conversationKey: message.conversationKey,
    from: message.from,
    to: message.to,
    phoneNumberId: message.phoneNumberId,
    wabaId: message.wabaId,
    type: message.type,
    body: message.body,
    status: message.status,
    raw: message.raw,
  };
  messages.unshift(item);
  if (messages.length > MAX) messages.length = MAX;
  return item;
}

export function listMessages(conversationKey?: string, limit = 100): StoredMessage[] {
  const filtered = conversationKey
    ? messages.filter((m) => m.conversationKey === conversationKey)
    : messages;
  return filtered.slice(0, limit);
}

export function listConversations(): ConversationSummary[] {
  const map = new Map<string, ConversationSummary>();
  for (const msg of messages) {
    if (msg.direction === "status" || msg.direction === "system") continue;
    const existing = map.get(msg.conversationKey);
    if (!existing) {
      map.set(msg.conversationKey, {
        key: msg.conversationKey,
        peer: msg.direction === "inbound" ? msg.from || msg.conversationKey : msg.to || msg.conversationKey,
        phoneNumberId: msg.phoneNumberId,
        lastMessage: msg.body || msg.type || "",
        lastAt: msg.createdAt,
        unread: msg.direction === "inbound" ? 1 : 0,
      });
    } else if (!existing.lastAt || msg.createdAt > existing.lastAt) {
      existing.lastMessage = msg.body || msg.type || existing.lastMessage;
      existing.lastAt = msg.createdAt;
      existing.phoneNumberId = msg.phoneNumberId || existing.phoneNumberId;
    }
  }
  return Array.from(map.values()).sort((a, b) => (b.lastAt || "").localeCompare(a.lastAt || ""));
}

export function addWebhookEvent(headers: Record<string, string>, body: unknown) {
  webhookEvents.unshift({ at: new Date().toISOString(), headers, body });
  if (webhookEvents.length > 200) webhookEvents.length = 200;
}

export function listWebhookEvents(limit = 50) {
  return webhookEvents.slice(0, limit);
}

export function stats() {
  return {
    messages: messages.length,
    conversations: listConversations().length,
    webhookEvents: webhookEvents.length,
  };
}

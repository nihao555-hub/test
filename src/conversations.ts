import { InboundMessage } from "./webhook";

export interface ChatMessage {
  direction: "in" | "out";
  channelType: string;
  /** 对方（联系人）ID / 号码 */
  contact: string;
  /** 我方账号（主页 ID / 发送号码） */
  account: string;
  text: string;
  messageId?: string;
  time: string;
}

export interface ConversationSummary {
  channelType: string;
  contact: string;
  account: string;
  lastText: string;
  lastTime: string;
  count: number;
}

const MAX_MESSAGES = 1000;
const messages: ChatMessage[] = [];

function extractText(content: unknown): string {
  if (typeof content === "string") {
    try {
      const parsed = JSON.parse(content);
      if (parsed && typeof parsed === "object" && "text" in parsed) return String(parsed.text);
    } catch {
      return content;
    }
    return content;
  }
  if (content && typeof content === "object" && "text" in content) {
    return String((content as { text: unknown }).text);
  }
  return JSON.stringify(content ?? "");
}

export function addInbound(message: InboundMessage): void {
  messages.push({
    direction: "in",
    channelType: String(message.channelType ?? "unknown").toLowerCase(),
    contact: String(message.from ?? ""),
    account: String(message.to ?? ""),
    text: extractText(message.content),
    messageId: message.messageId,
    time: new Date().toISOString(),
  });
  if (messages.length > MAX_MESSAGES) messages.shift();
}

export function addOutbound(input: {
  channelType: string;
  contact: string;
  account: string;
  text: string;
  messageId?: string;
}): void {
  messages.push({
    direction: "out",
    channelType: input.channelType.toLowerCase(),
    contact: input.contact,
    account: input.account,
    text: input.text,
    messageId: input.messageId,
    time: new Date().toISOString(),
  });
  if (messages.length > MAX_MESSAGES) messages.shift();
}

export function listConversations(): ConversationSummary[] {
  const map = new Map<string, ConversationSummary>();
  for (const m of messages) {
    const key = `${m.channelType}|${m.contact}`;
    const existing = map.get(key);
    if (existing) {
      existing.lastText = m.text;
      existing.lastTime = m.time;
      existing.count += 1;
      if (m.account) existing.account = m.account;
    } else {
      map.set(key, {
        channelType: m.channelType,
        contact: m.contact,
        account: m.account,
        lastText: m.text,
        lastTime: m.time,
        count: 1,
      });
    }
  }
  return [...map.values()].sort((a, b) => (a.lastTime < b.lastTime ? 1 : -1));
}

export function getThread(channelType: string, contact: string): ChatMessage[] {
  const ct = channelType.toLowerCase();
  return messages.filter((m) => m.channelType === ct && m.contact === contact);
}

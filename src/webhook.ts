import { addMessage, addWebhookEvent } from "./store";

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function textFromMessage(message: Record<string, unknown>): string {
  const type = String(message.type || "unknown");
  if (type === "text") {
    const text = asRecord(message.text);
    return String(text?.body || "");
  }
  if (type === "image") {
    const image = asRecord(message.image);
    return String(image?.caption || "[图片]");
  }
  if (type === "button") {
    const button = asRecord(message.button);
    return String(button?.text || "[按钮]");
  }
  if (type === "interactive") {
    return "[交互消息]";
  }
  return `[${type}]`;
}

/** Parse Meta-style WhatsApp webhook payloads pushed by JoinMC. */
export function ingestWebhook(headers: Record<string, string>, body: unknown) {
  addWebhookEvent(headers, body);
  const root = asRecord(body);
  if (!root) {
    addMessage({
      direction: "system",
      conversationKey: "system",
      type: "raw",
      body: "收到非对象 webhook",
      raw: body,
    });
    return { accepted: true, parsed: 0 };
  }

  let parsed = 0;

  // Meta Cloud API style
  const entry = Array.isArray(root.entry) ? root.entry : [];
  for (const item of entry) {
    const entryObj = asRecord(item);
    const wabaId = String(entryObj?.id || "");
    const changes = Array.isArray(entryObj?.changes) ? entryObj?.changes : [];
    for (const change of changes) {
      const changeObj = asRecord(change);
      const value = asRecord(changeObj?.value);
      if (!value) continue;
      const metadata = asRecord(value.metadata);
      const phoneNumberId = String(metadata?.phone_number_id || "");
      const displayPhone = String(metadata?.display_phone_number || "");

      const messages = Array.isArray(value.messages) ? value.messages : [];
      for (const msg of messages) {
        const message = asRecord(msg);
        if (!message) continue;
        const from = String(message.from || "");
        addMessage({
          id: String(message.id || ""),
          direction: "inbound",
          conversationKey: from || "unknown",
          from,
          to: displayPhone,
          phoneNumberId,
          wabaId,
          type: String(message.type || "unknown"),
          body: textFromMessage(message),
          raw: message,
        });
        parsed += 1;
      }

      const statuses = Array.isArray(value.statuses) ? value.statuses : [];
      for (const st of statuses) {
        const status = asRecord(st);
        if (!status) continue;
        const recipient = String(status.recipient_id || "");
        addMessage({
          id: String(status.id || ""),
          direction: "status",
          conversationKey: recipient || "status",
          to: recipient,
          phoneNumberId,
          wabaId,
          type: "status",
          status: String(status.status || ""),
          body: `状态: ${status.status || "unknown"}`,
          raw: status,
        });
        parsed += 1;
      }
    }
  }

  // Simplified JoinMC-style flat payload fallback
  if (parsed === 0) {
    const from = String(root.from || root.wa_id || root.sender || "");
    const to = String(root.to || root.recipient || "");
    const bodyText =
      String(
        root.body ||
          root.text ||
          asRecord(root.message)?.body ||
          asRecord(asRecord(root.message)?.text)?.body ||
          ""
      ) || "";
    const phoneNumberId = String(root.phone_number_id || root.phoneNumberId || "");
    if (from || bodyText || root.type === "message") {
      addMessage({
        direction: "inbound",
        conversationKey: from || to || "unknown",
        from,
        to,
        phoneNumberId,
        type: String(root.type || "text"),
        body: bodyText || JSON.stringify(root).slice(0, 200),
        raw: root,
      });
      parsed += 1;
    } else {
      addMessage({
        direction: "system",
        conversationKey: "system",
        type: "webhook",
        body: "已接收 webhook（未识别为标准消息结构，已存原始事件）",
        raw: root,
      });
    }
  }

  return { accepted: true, parsed };
}

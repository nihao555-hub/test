import { Router, Request, Response } from "express";

/** ChatAppInbound 上行消息（用户发给企业号码的消息） */
export interface InboundMessage {
  channelType?: string;
  from?: string;
  to?: string;
  messageId?: string;
  messageType?: string;
  content?: unknown;
  sendTime?: string;
  custSpaceId?: string;
  [key: string]: unknown;
}

/** ChatAppStatus 状态报告（sent / delivered / read / failed） */
export interface StatusReport {
  channelType?: string;
  from?: string;
  to?: string;
  messageId?: string;
  status?: string;
  errorCode?: string;
  errorMessage?: string;
  timestamp?: string;
  [key: string]: unknown;
}

export type InboundHandler = (message: InboundMessage) => Promise<void> | void;
export type StatusHandler = (report: StatusReport) => Promise<void> | void;

function asArray<T>(body: unknown): T[] {
  if (Array.isArray(body)) return body as T[];
  if (body && typeof body === "object") return [body as T];
  return [];
}

/**
 * 阿里云 ChatApp HTTP 批量推送 Webhook。
 * 单次推送可能包含多条消息；必须在 3 秒内以 HTTP 200 响应
 * { "msg": "successful", "code": 0 }，否则会触发重推（1 分钟、5 分钟后）。
 */
export function createWebhookRouter(handlers: {
  onInbound: InboundHandler;
  onStatus: StatusHandler;
}): Router {
  const router = Router();

  router.post("/webhook/inbound", (req: Request, res: Response) => {
    res.json({ msg: "successful", code: 0 });
    for (const message of asArray<InboundMessage>(req.body)) {
      Promise.resolve(handlers.onInbound(message)).catch((err) =>
        console.error("inbound handler error:", err)
      );
    }
  });

  router.post("/webhook/status", (req: Request, res: Response) => {
    res.json({ msg: "successful", code: 0 });
    for (const report of asArray<StatusReport>(req.body)) {
      Promise.resolve(handlers.onStatus(report)).catch((err) =>
        console.error("status handler error:", err)
      );
    }
  });

  return router;
}

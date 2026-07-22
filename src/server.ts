import express from "express";
import fs from "fs";
import path from "path";
import { config } from "./config";
import { sendTemplateMessage, sendTextMessage } from "./chatapp";
import { createWebhookRouter } from "./webhook";
import { createAuthorizeRouter } from "./authorize";
import { recordInbound, recordStatus, getEvents } from "./eventStore";
import { addInbound, addOutbound, listConversations, getThread } from "./conversations";

const app = express();
app.use(express.json({ limit: "1mb" }));

app.get("/healthz", (_req, res) => res.json({ ok: true }));

// 控制台前端页面（通道管理 / 授权绑定 / 消息发送 / 收件箱）
app.get("/", (_req, res) => {
  const html = fs
    .readFileSync(path.join(__dirname, "..", "public", "index.html"), "utf8")
    .replace("%FACEBOOK_APP_ID%", config.facebookAppId);
  res.type("html").send(html);
});

// Webhook 收到的上行消息与状态回执（供前端收件箱轮询）
app.get("/events", (_req, res) => res.json(getEvents()));

// 会话列表（按 渠道+联系人 聚合）
app.get("/conversations", (_req, res) => res.json({ data: listConversations() }));

// 单个会话的消息记录
app.get("/conversations/thread", (req, res) => {
  const { channelType, contact } = req.query;
  if (typeof channelType !== "string" || typeof contact !== "string") {
    return res.status(400).json({ error: "channelType and contact are required" });
  }
  res.json({ data: getThread(channelType, contact) });
});

// 在会话内回复（24 小时窗口内的自由格式消息）
app.post("/conversations/reply", async (req, res) => {
  const { channelType, contact, account, text } = req.body ?? {};
  if (!channelType || !contact || !text) {
    return res.status(400).json({ error: "channelType, contact and text are required" });
  }
  try {
    const result = await sendTextMessage({
      channelType,
      to: contact,
      from: account,
      text,
    });
    addOutbound({ channelType, contact, account: account ?? "", text, messageId: result.messageId });
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : String(err) });
  }
});

// 授权绑定页面（Facebook OAuth 登录 → 选择页面 → 绑定通道）
app.get("/authorize", (_req, res) => {
  const html = fs
    .readFileSync(path.join(__dirname, "..", "public", "authorize.html"), "utf8")
    .replace("%FACEBOOK_APP_ID%", config.facebookAppId);
  res.type("html").send(html);
});

app.use(createAuthorizeRouter());

// 发送模板消息（OTP / 通知 / 营销，模板需先在控制台审核通过）
// POST /messages/template { "to": "86138...", "templateCode": "xxx", "language": "zh_CN", "templateParams": {"code": "123456"} }
app.post("/messages/template", async (req, res) => {
  try {
    const result = await sendTemplateMessage(req.body);
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : String(err) });
  }
});

// 发送自由格式文本消息（仅 24 小时会话窗口内可用）
// POST /messages/text { "to": "86138...", "text": "hello" }
app.post("/messages/text", async (req, res) => {
  try {
    const result = await sendTextMessage(req.body);
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : String(err) });
  }
});

// 接收上行消息与状态回执（在 ChatApp 控制台的「设置Webhook」中配置这两个 URL）
app.use(
  createWebhookRouter({
    onInbound: (message) => {
      console.log("[inbound]", JSON.stringify(message));
      recordInbound(message);
      addInbound(message);
    },
    onStatus: (report) => {
      console.log("[status]", JSON.stringify(report));
      recordStatus(report);
    },
  })
);

app.listen(config.port, () => {
  console.log(`ChatApp service listening on :${config.port}`);
});

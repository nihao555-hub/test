import express from "express";
import fs from "fs";
import path from "path";
import { config } from "./config";
import { sendTemplateMessage, sendTextMessage } from "./chatapp";
import { createWebhookRouter } from "./webhook";
import { createAuthorizeRouter } from "./authorize";

const app = express();
app.use(express.json({ limit: "1mb" }));

app.get("/healthz", (_req, res) => res.json({ ok: true }));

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
      // TODO: 在此处理用户发来的消息（写库、触发客服流程等）
    },
    onStatus: (report) => {
      console.log("[status]", JSON.stringify(report));
      // TODO: 在此更新消息发送状态（sent / delivered / read / failed）
    },
  })
);

app.listen(config.port, () => {
  console.log(`ChatApp service listening on :${config.port}`);
});

import express from "express";
import cookieParser from "cookie-parser";
import path from "path";
import { config } from "./config";
import {
  COOKIE_NAME,
  createSession,
  destroySession,
  readSession,
  requireAuth,
} from "./auth";
import {
  listPhoneNumbers,
  listWabas,
  registerPhone,
  registerPin,
  requestCode,
  sendTextMessage,
} from "./joinmc";
import { addMessage, listConversations, listMessages, listWebhookEvents, stats } from "./store";
import { ingestWebhook } from "./webhook";

const app = express();
const publicDir = path.join(process.cwd(), "public");

app.use(cookieParser());
app.use(express.json({ limit: "2mb" }));
app.use(express.urlencoded({ extended: true }));

app.get("/health", (_req, res) => {
  res.json({ ok: true, service: "joinmc-whatsapp-portal" });
});

// JoinMC webhook callback (public)
app.get("/webhook", (req, res) => {
  const mode = String(req.query["hub.mode"] || "");
  const token = String(req.query["hub.verify_token"] || "");
  const challenge = String(req.query["hub.challenge"] || "");
  if (mode === "subscribe" && token === config.webhookVerifyToken) {
    res.status(200).send(challenge);
    return;
  }
  res.status(200).json({
    ok: true,
    message: "JoinMC webhook endpoint ready",
    callback: "/webhook",
  });
});

app.post("/webhook", (req, res) => {
  const headers: Record<string, string> = {};
  for (const [key, value] of Object.entries(req.headers)) {
    if (typeof value === "string") headers[key] = value;
  }
  const result = ingestWebhook(headers, req.body);
  res.status(200).json({ ok: true, ...result });
});

// Auth callback placeholder for redirect-based flows
app.get("/auth/callback", (req, res) => {
  res.status(200).send(`<!doctype html><html lang="zh-CN"><body style="font-family:sans-serif;padding:40px">
    <h1>授权回调已接收</h1>
    <pre>${JSON.stringify(req.query, null, 2)}</pre>
    <p><a href="/authorize.html">返回授权中心</a></p>
  </body></html>`);
});

app.post("/auth/callback", (req, res) => {
  res.json({ ok: true, query: req.query, body: req.body });
});

app.post("/api/login", (req, res) => {
  const username = String(req.body?.username || "");
  const password = String(req.body?.password || "");
  if (username === config.appUsername && password === config.appPassword) {
    const token = createSession(username);
    res.cookie(COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      maxAge: 7 * 24 * 3600 * 1000,
    });
    res.json({ ok: true });
    return;
  }
  res.status(401).json({ ok: false, error: "用户名或密码错误" });
});

app.post("/api/logout", (req, res) => {
  destroySession(req.cookies?.[COOKIE_NAME]);
  res.clearCookie(COOKIE_NAME);
  res.json({ ok: true });
});

app.get("/api/me", (req, res) => {
  const session = readSession(req.cookies?.[COOKIE_NAME]);
  if (!session) {
    res.status(401).json({ ok: false });
    return;
  }
  res.json({
    ok: true,
    user: session,
    publicBaseUrl: config.publicBaseUrl,
    webhookPath: "/webhook",
    verifyToken: config.webhookVerifyToken,
    embedded: {
      facebookAppId: config.facebookAppId,
      configIdApi: config.waEmbeddedConfigIdApi,
      configIdApp: config.waEmbeddedConfigIdApp,
      joinmcAuthorizeUrl: "https://joinmc.cn/platform",
    },
  });
});

app.post("/api/embedded/result", requireAuth, (req, res) => {
  const payload = {
    mode: String(req.body?.mode || "api"),
    waba_id: String(req.body?.waba_id || ""),
    phone_number_id: String(req.body?.phone_number_id || ""),
    code: String(req.body?.code || ""),
    event: String(req.body?.event || ""),
    raw: req.body?.raw ?? null,
    at: new Date().toISOString(),
  };
  addMessage({
    direction: "system",
    conversationKey: "system",
    type: "embedded_signup",
    body: `嵌入式授权结果: waba=${payload.waba_id || "-"} phone=${payload.phone_number_id || "-"} event=${payload.event || "-"}`,
    raw: payload,
  });
  res.json({
    ok: true,
    saved: payload,
    note:
      "Open API 无 authorize 接口；完整绑定需在 JoinMC 后台（已登录会话）完成。若本域名未加入 Meta 应用白名单，嵌入式窗口可能无法弹出。",
  });
});

app.get("/api/accounts", requireAuth, async (_req, res) => {
  try {
    const wabas = await listWabas();
    const accounts = [];
    for (const waba of wabas) {
      try {
        const phones = await listPhoneNumbers(waba.id);
        accounts.push({ waba, phones: phones.items, total: phones.total });
      } catch (phoneError) {
        accounts.push({
          waba,
          phones: [],
          total: 0,
          phoneError: phoneError instanceof Error ? phoneError.message : String(phoneError),
        });
      }
    }
    res.json({ ok: true, accounts });
  } catch (error) {
    console.error("accounts error", error);
    res.status(500).json({ ok: false, error: error instanceof Error ? error.message : String(error) });
  }
});

app.post("/api/phones/register", requireAuth, async (req, res) => {
  try {
    const result = await registerPhone({
      waba_id: String(req.body.waba_id || ""),
      phone_number: String(req.body.phone_number || ""),
      verified_name: String(req.body.verified_name || ""),
      cc: String(req.body.cc || ""),
      migrate_phone_number: Boolean(req.body.migrate_phone_number),
    });
    res.json({ ok: result.code === 1, result });
  } catch (error) {
    res.status(500).json({ ok: false, error: error instanceof Error ? error.message : String(error) });
  }
});

app.post("/api/phones/request-code", requireAuth, async (req, res) => {
  try {
    const result = await requestCode({
      phone_number_id: String(req.body.phone_number_id || ""),
      code_method: req.body.code_method === "VOICE" ? "VOICE" : "SMS",
      language: String(req.body.language || "zh_CN"),
    });
    res.json({ ok: result.code === 1, result });
  } catch (error) {
    res.status(500).json({ ok: false, error: error instanceof Error ? error.message : String(error) });
  }
});

app.post("/api/phones/register-pin", requireAuth, async (req, res) => {
  try {
    const result = await registerPin({
      phone_number_id: String(req.body.phone_number_id || ""),
      pin: String(req.body.pin || ""),
    });
    res.json({ ok: result.code === 1, result });
  } catch (error) {
    res.status(500).json({ ok: false, error: error instanceof Error ? error.message : String(error) });
  }
});

app.get("/api/conversations", requireAuth, (_req, res) => {
  res.json({ ok: true, conversations: listConversations(), stats: stats() });
});

app.get("/api/messages", requireAuth, (req, res) => {
  const key = String(req.query.conversation || "");
  res.json({ ok: true, messages: listMessages(key || undefined).reverse() });
});

app.get("/api/webhook-events", requireAuth, (_req, res) => {
  res.json({ ok: true, events: listWebhookEvents() });
});

app.post("/api/messages/send", requireAuth, async (req, res) => {
  try {
    const to = String(req.body.to || "").trim();
    const phoneNumberId = String(req.body.phone_number_id || "").trim();
    const body = String(req.body.body || "").trim();
    if (!to || !phoneNumberId || !body) {
      res.status(400).json({ ok: false, error: "缺少 to / phone_number_id / body" });
      return;
    }
    const result = await sendTextMessage({ to, phone_number_id: phoneNumberId, body });
    if (result.code === 1) {
      addMessage({
        direction: "outbound",
        conversationKey: to.replace(/^\+/, ""),
        to,
        phoneNumberId,
        type: "text",
        body,
        status: "submitted",
        raw: result,
      });
    }
    res.json({ ok: result.code === 1, result });
  } catch (error) {
    res.status(500).json({ ok: false, error: error instanceof Error ? error.message : String(error) });
  }
});

app.get("/", (req, res) => {
  const session = readSession(req.cookies?.[COOKIE_NAME]);
  res.redirect(session ? "/inbox.html" : "/login.html");
});

app.use(express.static(publicDir));

app.use((err: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error(err);
  res.status(500).json({ ok: false, error: "服务器错误" });
});

app.listen(config.port, () => {
  console.log(`JoinMC portal listening on http://127.0.0.1:${config.port}`);
  console.log(`Webhook callback path: /webhook`);
});

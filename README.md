# ChatApp 消息服务集成（阿里云 WhatsApp Business API）

基于阿里云 Chat App 消息服务（cams 2020-06-06）的 Node.js/TypeScript 消息收发服务，支持 WhatsApp / Messenger / Instagram / Viber 多通道。

## 功能

- **发送模板消息**：OTP 验证码、通知、营销消息（对应模板类别 AUTHENTICATION / UTILITY / MARKETING）
- **发送自由格式消息**：用户回复后 24 小时会话窗口内可用
- **接收上行消息**（ChatAppInbound）与**状态回执**（ChatAppStatus）的 HTTP Webhook

## 快速开始

```bash
npm install
cp .env.example .env   # 填入 AccessKey、CustSpaceId、发送号码等
npm run dev
```

## API

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| POST | `/messages/template` | 发送模板消息 `{ to, templateCode, language, templateParams }` |
| POST | `/messages/text` | 发送文本消息 `{ to, text }`（24h 窗口内） |
| POST | `/webhook/inbound` | 接收上行消息（配置到控制台「消息上行回调地址」） |
| POST | `/webhook/status` | 接收状态回执（配置到控制台「状态报告回调地址」） |
| GET | `/healthz` | 健康检查 |
| GET | `/` | 控制台前端页面（通道管理 / 授权绑定 / 消息发送 / 收件箱） |
| GET | `/events` | Webhook 收到的上行消息与状态回执（供前端收件箱轮询） |
| GET | `/authorize` | Meta 系授权绑定页面（Facebook OAuth 登录 → 选页面 → 绑定通道） |
| GET | `/channels` | 列出账号下通道实例 |
| POST | `/authorize/messenger/pages` | 用 FB accessToken 拉取可绑定公共主页 `{ instanceId, accessToken }` |
| POST | `/authorize/messenger/bind` | 绑定公共主页到 Messenger 通道 `{ instanceId, pageId }` |
| POST | `/authorize/instagram/pages` | 用 FB accessToken 拉取可绑定 IG 专业账户 `{ instanceId, accessToken }` |
| POST | `/authorize/instagram/bind` | 绑定 IG 专业账户到 Instagram 通道 `{ instanceId, pageId }` |

## 控制台前置条件

1. 在 [Chat App 控制台](https://chatapp.console.aliyun.com/) 创建 WhatsApp 通道，注册并绑定 WABA，添加号码
2. 创建消息模板并通过 Meta 审核（首条主动消息必须是模板）
3. 通道管理 → WABA 管理 → 设置 Webhook，填写本服务的公网 HTTPS 地址：
   - 消息上行回调地址：`https://<你的域名>/webhook/inbound`
   - 状态报告回调地址：`https://<你的域名>/webhook/status`

## 关于 OAuth 授权（ISV 模式）

如果需要让**其他企业客户**把 WhatsApp 资产授权给你（OAuth / Facebook 嵌入式注册），需先注册成为 Meta 技术服务商（Tech Provider），参见
[如何注册成为 Meta 技术服务商](https://help.aliyun.com/zh/chatapp/use-cases/how-to-register-as-a-meta-tech-provider)。
仅用自己账号收发消息时无需 OAuth，直接在控制台完成通道与 WABA 绑定即可。

## 参考文档

- [SendChatappMessage API](https://help.aliyun.com/zh/chatapp/developer-reference/api-cams-2020-06-06-sendchatappmessage)
- [配置回执消息接收模式](https://help.aliyun.com/zh/chatapp/developer-reference/configure-message-receipts)
- [HTTP 接收上行消息](https://www.alibabacloud.com/help/zh/chatapp/developer-reference/chatappinbound)

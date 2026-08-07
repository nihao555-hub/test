# JoinMC WhatsApp Portal

登录中心 + 账户自助授权 + 信息跟进（收发消息）测试门户，对接 [JoinMC Open API](https://apidoc.joinmc.cn/)。

## 功能

- 授权页支持唤醒 Meta Embedded Signup（`FB.login` + JoinMC 的 AppId/ConfigId）


- `/login.html` 登录中心
- `/authorize.html` 查看 WABA/号码、注册与验证号码，展示 Webhook 回调地址
- `/inbox.html` 信息跟进台：发送文本消息、展示 Webhook 上行消息
- `POST/GET /webhook` JoinMC 回调入口（请填到「社交账号 → API 设置 → Webhook 回调地址」）

## 启动

```bash
cp .env.example .env
# 填入 JOINMC_API_KEY
npm install
npm run dev
```

默认账号：`admin` / `admin123`

## API

- Base: `https://cn.joinmc.cn/api/open/v1`
- Header: `X-API-Key: {key}`

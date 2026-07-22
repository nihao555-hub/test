import { Router } from "express";
import * as $Cams from "@alicloud/cams20200606";
import { getClient } from "./chatapp";

/**
 * Meta 系（Messenger / Instagram）OAuth 授权绑定。
 *
 * 流程：前端通过 Facebook JS SDK 完成 OAuth 登录，拿到用户 accessToken，
 * 后端用该 token 调用 Chat App 接口拉取可授权的公共主页 / IG 专业账户列表，
 * 用户选择后调用绑定接口，将页面绑定到指定通道实例（instanceId）。
 */
export function createAuthorizeRouter(): Router {
  const router = Router();

  // 列出账号下的通道实例（含 channelType、instanceId）
  router.get("/channels", async (_req, res) => {
    try {
      const resp = await getClient().listInstance(
        new $Cams.ListInstanceRequest({})
      );
      res.json(resp.body);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  // 用 Facebook OAuth accessToken 拉取可绑定的公共主页列表
  router.post("/authorize/messenger/pages", async (req, res) => {
    const { instanceId, accessToken } = req.body ?? {};
    if (!instanceId || !accessToken) {
      return res.status(400).json({ error: "instanceId and accessToken are required" });
    }
    try {
      const resp = await getClient().getFbMessengerPages(
        new $Cams.GetFbMessengerPagesRequest({ instanceId, accessToken })
      );
      res.json(resp.body);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  // 绑定选中的公共主页到 Messenger 通道
  router.post("/authorize/messenger/bind", async (req, res) => {
    const { instanceId, pageId } = req.body ?? {};
    if (!instanceId || !pageId) {
      return res.status(400).json({ error: "instanceId and pageId are required" });
    }
    try {
      const resp = await getClient().bindMessengerPage(
        new $Cams.BindMessengerPageRequest({ instanceId, pageId })
      );
      res.json(resp.body);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  // 用 Facebook OAuth accessToken 拉取可绑定的 Instagram 专业账户列表
  router.post("/authorize/instagram/pages", async (req, res) => {
    const { instanceId, accessToken } = req.body ?? {};
    if (!instanceId || !accessToken) {
      return res.status(400).json({ error: "instanceId and accessToken are required" });
    }
    try {
      const resp = await getClient().getFbInstagramPages(
        new $Cams.GetFbInstagramPagesRequest({ instanceId, accessToken })
      );
      res.json(resp.body);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  // 绑定选中的 Instagram 专业账户到 Instagram 通道
  router.post("/authorize/instagram/bind", async (req, res) => {
    const { instanceId, pageId } = req.body ?? {};
    if (!instanceId || !pageId) {
      return res.status(400).json({ error: "instanceId and pageId are required" });
    }
    try {
      const resp = await getClient().bindInstagramPage(
        new $Cams.BindInstagramPageRequest({ instanceId, pageId })
      );
      res.json(resp.body);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  return router;
}

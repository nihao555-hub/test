import Cams20200606, * as $Cams from "@alicloud/cams20200606";
import * as $OpenApi from "@alicloud/openapi-client";
import { config } from "./config";

let client: Cams20200606 | undefined;

export function getClient(): Cams20200606 {
  if (!client) {
    client = new Cams20200606(
      new $OpenApi.Config({
        accessKeyId: config.accessKeyId,
        accessKeySecret: config.accessKeySecret,
        endpoint: config.endpoint,
      })
    );
  }
  return client;
}

interface InstanceInfo {
  custSpaceId: string;
  instanceId: string;
}

let instanceCache: Map<string, InstanceInfo> | undefined;

/** 按渠道类型解析通道实例的 CustSpaceId（ListInstance 结果缓存 60 秒） */
export async function resolveCustSpaceId(channelType: string): Promise<string> {
  if (config.custSpaceId) return config.custSpaceId;
  if (!instanceCache) {
    const resp = await getClient().listInstance(new $Cams.ListInstanceRequest({}));
    instanceCache = new Map();
    for (const inst of resp.body?.data ?? []) {
      if (inst.channelType && inst.custSpaceId) {
        instanceCache.set(inst.channelType.toLowerCase(), {
          custSpaceId: inst.custSpaceId,
          instanceId: inst.instanceId ?? "",
        });
      }
    }
    setTimeout(() => (instanceCache = undefined), 60_000).unref();
  }
  return instanceCache.get(channelType.toLowerCase())?.custSpaceId ?? "";
}

export interface SendResult {
  requestId?: string;
  messageId?: string;
  code?: string;
  message?: string;
}

export interface TemplateMessageInput {
  /** 接收方号码，E.164 格式，如 8613800000000 */
  to: string;
  /** 控制台已审核通过的模板编码 */
  templateCode: string;
  /** 模板语言，如 zh_CN / en */
  language: string;
  /** 模板变量，如 { code: "123456" } */
  templateParams?: Record<string, string>;
  from?: string;
  channelType?: string;
}

/**
 * 发送模板消息（OTP 验证码、通知、营销消息均走此接口，
 * 区别只在于模板的类别：AUTHENTICATION / UTILITY / MARKETING）。
 * 首次主动触达用户必须使用模板消息。
 */
export async function sendTemplateMessage(
  input: TemplateMessageInput
): Promise<SendResult> {
  const channelType = input.channelType ?? config.channelType;
  const request = new $Cams.SendChatappMessageRequest({
    channelType,
    custSpaceId: await resolveCustSpaceId(channelType),
    type: "template",
    templateCode: input.templateCode,
    language: input.language,
    templateParams: input.templateParams,
    from: input.from ?? config.from,
    to: input.to,
  });
  const response = await getClient().sendChatappMessage(request);
  return {
    requestId: response.body?.requestId,
    messageId: response.body?.messageId,
    code: response.body?.code,
    message: response.body?.message,
  };
}

export interface TextMessageInput {
  to: string;
  text: string;
  from?: string;
  channelType?: string;
}

/**
 * 发送自由格式文本消息。
 * 仅在收到用户上行消息后的 24 小时会话窗口内可用。
 */
export async function sendTextMessage(
  input: TextMessageInput
): Promise<SendResult> {
  const channelType = input.channelType ?? config.channelType;
  const request = new $Cams.SendChatappMessageRequest({
    channelType,
    custSpaceId: await resolveCustSpaceId(channelType),
    type: "message",
    messageType: "text",
    content: JSON.stringify({ text: input.text }),
    from: input.from ?? config.from,
    to: input.to,
  });
  const response = await getClient().sendChatappMessage(request);
  return {
    requestId: response.body?.requestId,
    messageId: response.body?.messageId,
    code: response.body?.code,
    message: response.body?.message,
  };
}

import dotenv from "dotenv";

dotenv.config();

function required(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

export const config = {
  accessKeyId: required("ALIBABA_CLOUD_ACCESS_KEY_ID"),
  accessKeySecret: required("ALIBABA_CLOUD_ACCESS_KEY_SECRET"),
  endpoint: process.env.CHATAPP_ENDPOINT ?? "cams.ap-southeast-1.aliyuncs.com",
  custSpaceId: process.env.CHATAPP_CUST_SPACE_ID ?? "",
  channelType: process.env.CHATAPP_CHANNEL_TYPE ?? "whatsapp",
  from: process.env.CHATAPP_FROM ?? "",
  port: Number(process.env.PORT ?? 3000),
  facebookAppId: process.env.FACEBOOK_APP_ID ?? "",
};

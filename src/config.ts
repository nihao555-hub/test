import dotenv from "dotenv";

dotenv.config();

function required(name: string, fallback?: string): string {
  const value = process.env[name] ?? fallback;
  if (!value) {
    throw new Error(`Missing env: ${name}`);
  }
  return value;
}

export const config = {
  port: Number(process.env.PORT || 3000),
  joinmcApiBase: required("JOINMC_API_BASE", "https://cn.joinmc.cn/api/open/v1"),
  joinmcApiKey: required("JOINMC_API_KEY"),
  appUsername: required("APP_USERNAME", "admin"),
  appPassword: required("APP_PASSWORD", "admin123"),
  sessionSecret: required("SESSION_SECRET", "dev-secret"),
  webhookVerifyToken: required("WEBHOOK_VERIFY_TOKEN", "joinmc_verify_token"),
  publicBaseUrl: process.env.PUBLIC_BASE_URL || "",
};

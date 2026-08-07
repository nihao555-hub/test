import { config } from "./config";

export type JoinMcResponse<T = unknown> = {
  code: number;
  msg: string;
  data: T;
};

function toArray<T>(data: unknown): T[] {
  if (Array.isArray(data)) return data as T[];
  if (data && typeof data === "object") {
    const values = Object.values(data as Record<string, T>);
    if (values.every((v) => v && typeof v === "object")) return values;
  }
  return [];
}

async function joinmc<T>(
  method: "GET" | "POST",
  path: string,
  options?: { query?: Record<string, string | number | undefined>; body?: unknown }
): Promise<JoinMcResponse<T>> {
  const url = new URL(`${config.joinmcApiBase}${path}`);
  if (options?.query) {
    for (const [key, value] of Object.entries(options.query)) {
      if (value !== undefined && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
  }

  const headers: Record<string, string> = {
    "X-API-Key": config.joinmcApiKey,
    Accept: "application/json",
  };
  if (options?.body !== undefined) {
    headers["Content-Type"] = "application/json";
  }

  const response = await fetch(url, {
    method,
    headers,
    body: options?.body !== undefined ? JSON.stringify(options.body) : undefined,
  });

  const text = await response.text();
  let json: JoinMcResponse<T>;
  try {
    json = JSON.parse(text) as JoinMcResponse<T>;
  } catch {
    throw new Error(`JoinMC invalid JSON (${response.status}): ${text.slice(0, 200)}`);
  }

  if (json.code !== 1) {
    console.error("JoinMC API error", method, path, json);
  }

  return json;
}

export type WabaInfo = {
  id: string;
  name?: string;
  account_review_status?: string;
  business_verification_status?: string;
  ownership_type?: string;
  country?: string;
  timezone_id?: string;
  message_template_namespace?: string;
};

export type PhoneNumber = {
  id: string;
  display_phone_number?: string;
  verified_name?: string;
  status?: string;
  quality_rating?: string;
  code_verification_status?: string;
  messaging_limit_tier?: string;
  is_official_business_account?: boolean;
};

export async function listWabas(): Promise<WabaInfo[]> {
  const res = await joinmc<Record<string, WabaInfo> | WabaInfo>("GET", "/whatsapp/wabaInfo");
  if (res.code !== 1) throw new Error(res.msg || "Failed to load WABA");
  if (res.data && typeof res.data === "object" && "id" in (res.data as object)) {
    return [res.data as WabaInfo];
  }
  return toArray<WabaInfo>(res.data);
}

export async function listPhoneNumbers(wabaId: string): Promise<{
  items: PhoneNumber[];
  total: number;
}> {
  const res = await joinmc<{
    data?: Record<string, PhoneNumber> | PhoneNumber[];
    total?: number;
  }>("GET", "/whatsapp/phoneNumbers", { query: { waba_id: wabaId, limit: 50 } });
  if (res.code !== 1) throw new Error(res.msg || "Failed to load phone numbers");
  return {
    items: toArray<PhoneNumber>(res.data?.data ?? res.data),
    total: res.data?.total ?? 0,
  };
}

export async function registerPhone(input: {
  waba_id: string;
  phone_number: string;
  verified_name: string;
  cc: string;
  migrate_phone_number?: boolean;
}): Promise<JoinMcResponse> {
  return joinmc("POST", "/whatsapp/phoneNumbers/register", { body: input });
}

export async function requestCode(input: {
  phone_number_id: string;
  code_method?: "SMS" | "VOICE";
  language?: string;
}): Promise<JoinMcResponse> {
  return joinmc("POST", "/whatsapp/phoneNumbers/requestCode", {
    body: {
      phone_number_id: input.phone_number_id,
      code_method: input.code_method || "SMS",
      language: input.language || "zh_CN",
    },
  });
}

export async function registerPin(input: {
  phone_number_id: string;
  pin: string;
}): Promise<JoinMcResponse> {
  return joinmc("POST", "/whatsapp/phoneNumbers/registerPin", { body: input });
}

export async function sendTextMessage(input: {
  to: string;
  phone_number_id: string;
  body: string;
  preview_url?: boolean;
}): Promise<JoinMcResponse> {
  return joinmc("POST", "/whatsapp/messages", {
    body: {
      to: input.to,
      type: "text",
      phone_number_id: input.phone_number_id,
      text: {
        body: input.body,
        preview_url: input.preview_url ?? false,
      },
    },
  });
}

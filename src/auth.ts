import type { Request, Response, NextFunction } from "express";
import { createHmac, timingSafeEqual } from "crypto";
import { config } from "./config";

const COOKIE_NAME = "jm_session";
const sessions = new Map<string, { username: string; createdAt: number }>();

function sign(value: string): string {
  return createHmac("sha256", config.sessionSecret).update(value).digest("hex");
}

export function createSession(username: string): string {
  const id = `${Date.now()}_${Math.random().toString(36).slice(2)}`;
  sessions.set(id, { username, createdAt: Date.now() });
  return `${id}.${sign(id)}`;
}

export function destroySession(token?: string) {
  if (!token) return;
  const id = token.split(".")[0];
  sessions.delete(id);
}

export function readSession(token?: string): { username: string } | null {
  if (!token) return null;
  const [id, sig] = token.split(".");
  if (!id || !sig) return null;
  const expected = sign(id);
  try {
    const a = Buffer.from(sig);
    const b = Buffer.from(expected);
    if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  } catch {
    return null;
  }
  const session = sessions.get(id);
  if (!session) return null;
  return { username: session.username };
}

export function requireAuth(req: Request, res: Response, next: NextFunction) {
  const token = req.cookies?.[COOKIE_NAME] as string | undefined;
  const session = readSession(token);
  if (!session) {
    if (req.path.startsWith("/api/")) {
      res.status(401).json({ ok: false, error: "未登录" });
      return;
    }
    res.redirect("/login.html");
    return;
  }
  (req as Request & { user?: { username: string } }).user = session;
  next();
}

export { COOKIE_NAME };

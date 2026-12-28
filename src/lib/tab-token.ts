import { createHmac, timingSafeEqual } from "crypto";

const TOKEN_TTL_MS = 7 * 24 * 60 * 60 * 1000;

export type TabTokenPayload = {
  id: string;
  exp: number;
};

function secret(): string {
  return process.env.AUTH_SECRET ?? "";
}

function sign(value: string): string {
  return createHmac("sha256", secret()).update(value).digest("base64url");
}

export function createTabToken(userId: string, now = Date.now()): string {
  const payload = Buffer.from(JSON.stringify({ id: userId, exp: now + TOKEN_TTL_MS } satisfies TabTokenPayload)).toString(
    "base64url",
  );
  return `${payload}.${sign(payload)}`;
}

export function readTabToken(token: string, now = Date.now()): TabTokenPayload | null {
  if (!secret() || !token) return null;
  const separator = token.lastIndexOf(".");
  if (separator <= 0) return null;
  const payload = token.slice(0, separator);
  const signature = token.slice(separator + 1);
  const expected = sign(payload);
  const left = Buffer.from(signature);
  const right = Buffer.from(expected);
  if (left.length !== right.length || !timingSafeEqual(left, right)) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as TabTokenPayload;
    if (!data?.id || !Number.isFinite(data.exp) || data.exp < now) return null;
    return data;
  } catch {
    return null;
  }
}

import { createHmac, timingSafeEqual } from "node:crypto";

export const ADMIN_COOKIE = "iflegacy_admin_session";
const SESSION_DURATION_SECONDS = 12 * 60 * 60;

function getSessionSecret() {
  const secret = process.env.ADMIN_SESSION_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error("Configure ADMIN_SESSION_SECRET com pelo menos 32 caracteres.");
  }
  return secret;
}

export function assertAdminLoginConfigured() {
  const password = process.env.ADMIN_PASSWORD;
  if (!password || password.length < 12) {
    throw new Error("Configure ADMIN_PASSWORD com pelo menos 12 caracteres.");
  }
  getSessionSecret();
}

export function verifyAdminPassword(password: string) {
  const expected = process.env.ADMIN_PASSWORD;
  if (!expected) return false;

  const receivedBuffer = Buffer.from(password);
  const expectedBuffer = Buffer.from(expected);
  return receivedBuffer.length === expectedBuffer.length &&
    timingSafeEqual(receivedBuffer, expectedBuffer);
}

function sign(payload: string) {
  return createHmac("sha256", getSessionSecret()).update(payload).digest("base64url");
}

export function createAdminSession() {
  const payload = Buffer.from(
    JSON.stringify({ exp: Math.floor(Date.now() / 1000) + SESSION_DURATION_SECONDS })
  ).toString("base64url");
  return {
    token: `${payload}.${sign(payload)}`,
    maxAge: SESSION_DURATION_SECONDS,
  };
}

export function hasAdminSession(cookieHeader: string | null) {
  if (!cookieHeader) return false;

  try {
    const cookie = cookieHeader
      .split(";")
      .map((part) => part.trim())
      .find((part) => part.startsWith(`${ADMIN_COOKIE}=`));
    if (!cookie) return false;

    const token = decodeURIComponent(cookie.slice(ADMIN_COOKIE.length + 1));
    const [payload, signature] = token.split(".");
    if (!payload || !signature) return false;

    const expected = Buffer.from(sign(payload));
    const received = Buffer.from(signature);
    if (expected.length !== received.length || !timingSafeEqual(expected, received)) return false;

    const session = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as { exp?: number };
    return typeof session.exp === "number" && session.exp > Math.floor(Date.now() / 1000);
  } catch {
    return false;
  }
}

export function isSameOriginRequest(request: Request) {
  const origin = request.headers.get("origin");
  return origin === new URL(request.url).origin;
}

import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";

export const SESSION_COOKIE = "aura_admin_session";
export const SESSION_DURATION_SECONDS = 8 * 60 * 60;

export function getAuthSettings(env = process.env) {
  const password = env.AURA_ADMIN_PASSWORD;
  const sessionSecret = env.AURA_SESSION_SECRET;

  if (
    typeof password !== "string" ||
    password.length < 32 ||
    typeof sessionSecret !== "string" ||
    Buffer.byteLength(sessionSecret) < 32
  ) {
    return null;
  }

  return { password, sessionSecret };
}

export function passwordMatches(candidate, expected) {
  if (typeof candidate !== "string") return false;
  const candidateHash = createHash("sha256").update(candidate).digest();
  const expectedHash = createHash("sha256").update(expected).digest();
  return timingSafeEqual(candidateHash, expectedHash);
}

export function createSessionToken(secret, now = Date.now(), nonce = randomBytes(16).toString("hex")) {
  const issuedAt = Math.floor(now / 1000);
  const payload = `${issuedAt}.${nonce}`;
  const signature = createHmac("sha256", secret).update(payload).digest("hex");
  return `${payload}.${signature}`;
}

export function verifySessionToken(token, secret, now = Date.now()) {
  if (typeof token !== "string") return false;
  const match = token.match(/^(\d{10})\.([a-f0-9]{32})\.([a-f0-9]{64})$/);
  if (!match) return false;

  const [, timestamp, nonce, signature] = match;
  const issuedAt = Number(timestamp);
  const nowSeconds = Math.floor(now / 1000);
  if (issuedAt > nowSeconds + 60 || nowSeconds - issuedAt >= SESSION_DURATION_SECONDS) return false;

  const expected = createHmac("sha256", secret)
    .update(`${timestamp}.${nonce}`)
    .digest();
  const supplied = Buffer.from(signature, "hex");
  return supplied.length === expected.length && timingSafeEqual(supplied, expected);
}

export function getSessionToken(request) {
  const cookieHeader = request.headers.get("cookie") || "";
  const cookie = cookieHeader.split(";").map((part) => part.trim())
    .find((part) => part.startsWith(`${SESSION_COOKIE}=`));
  return cookie ? cookie.slice(SESSION_COOKIE.length + 1) : null;
}

export function isAdminRequest(request, secret) {
  return verifySessionToken(getSessionToken(request), secret);
}

export function sessionCookie(token, maxAge = SESSION_DURATION_SECONDS) {
  return `${SESSION_COOKIE}=${encodeURIComponent(token)}; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=${maxAge}`;
}

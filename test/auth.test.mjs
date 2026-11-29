import test from "node:test";
import assert from "node:assert/strict";
import {
  createSessionToken,
  getAuthSettings,
  passwordMatches,
  SESSION_DURATION_SECONDS,
  verifySessionToken
} from "../netlify/functions/_shared/auth.mjs";
import { normalizeContact } from "../netlify/functions/_shared/contact.mjs";
import adminAuth from "../netlify/functions/admin-auth.mjs";
import adminData from "../netlify/functions/admin-data.mjs";

const NOW = Date.UTC(2026, 10, 29, 12);
const SECRET = "a-random-secret-with-at-least-thirty-two-bytes";

test("admin session signatures reject tampering and expired sessions", () => {
  const token = createSessionToken(SECRET, NOW, "a".repeat(32));
  const changedSignature = `${token.slice(0, -1)}${token.endsWith("0") ? "1" : "0"}`;

  assert.equal(verifySessionToken(token, SECRET, NOW), true);
  assert.equal(verifySessionToken(changedSignature, SECRET, NOW), false);
  assert.equal(
    verifySessionToken(token, SECRET, NOW + SESSION_DURATION_SECONDS * 1000),
    false
  );
  assert.equal(verifySessionToken(token, "different-secret-with-more-than-32-bytes", NOW), false);
});

test("administrator credentials require strong server-side secrets", () => {
  assert.equal(getAuthSettings({
    AURA_ADMIN_PASSWORD: "short",
    AURA_SESSION_SECRET: SECRET
  }), null);
  assert.equal(getAuthSettings({
    AURA_ADMIN_PASSWORD: "a-strong-administrator-password",
    AURA_SESSION_SECRET: "too-short"
  }), null);
  assert.equal(passwordMatches("correct horse battery staple", "correct horse battery staple"), true);
  assert.equal(passwordMatches("incorrect", "correct horse battery staple"), false);
  assert.deepEqual(getAuthSettings({
    AURA_ADMIN_PASSWORD: "p".repeat(32),
    AURA_SESSION_SECRET: SECRET
  }), {
    password: "p".repeat(32),
    sessionSecret: SECRET
  });
});

test("contact requests validate required fields and discard honeypot submissions", () => {
  const valid = {
    name: "Camille Moreau",
    company: "Horizon",
    email: "camille@example.fr",
    service: "Conseil",
    budget: "À définir",
    message: "Besoin d'accompagnement"
  };

  assert.equal(normalizeContact(valid).email, valid.email);
  assert.equal(normalizeContact({ ...valid, email: "invalid" }), null);
  assert.deepEqual(normalizeContact({ ...valid, website: "spam" }), { spam: true });
});

test("admin data is inaccessible without a signed session", async () => {
  const previousPassword = process.env.AURA_ADMIN_PASSWORD;
  const previousSecret = process.env.AURA_SESSION_SECRET;
  process.env.AURA_ADMIN_PASSWORD = "p".repeat(32);
  process.env.AURA_SESSION_SECRET = SECRET;

  try {
    const response = await adminData(new Request("https://aura.test/.netlify/functions/admin-data"));
    assert.equal(response.status, 401);
    assert.deepEqual(await response.json(), { error: "Authentification requise." });
  } finally {
    if (previousPassword === undefined) delete process.env.AURA_ADMIN_PASSWORD;
    else process.env.AURA_ADMIN_PASSWORD = previousPassword;
    if (previousSecret === undefined) delete process.env.AURA_SESSION_SECRET;
    else process.env.AURA_SESSION_SECRET = previousSecret;
  }
});

test("admin login issues an HttpOnly secure session cookie", async () => {
  const previousPassword = process.env.AURA_ADMIN_PASSWORD;
  const previousSecret = process.env.AURA_SESSION_SECRET;
  const password = "p".repeat(32);
  process.env.AURA_ADMIN_PASSWORD = password;
  process.env.AURA_SESSION_SECRET = SECRET;

  try {
    const response = await adminAuth(new Request("https://aura.test/.netlify/functions/admin-auth", {
      method: "POST",
      headers: {
        Origin: "https://aura.test",
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ password })
    }));
    const cookie = response.headers.get("set-cookie");

    assert.equal(response.status, 200);
    assert.match(cookie, /HttpOnly/);
    assert.match(cookie, /Secure/);
    assert.match(cookie, /SameSite=Strict/);
    assert.equal(verifySessionToken(cookie.match(/aura_admin_session=([^;]+)/)[1], SECRET), true);
  } finally {
    if (previousPassword === undefined) delete process.env.AURA_ADMIN_PASSWORD;
    else process.env.AURA_ADMIN_PASSWORD = previousPassword;
    if (previousSecret === undefined) delete process.env.AURA_SESSION_SECRET;
    else process.env.AURA_SESSION_SECRET = previousSecret;
  }
});

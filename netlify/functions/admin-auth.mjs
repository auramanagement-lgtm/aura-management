import {
  createSessionToken,
  getAuthSettings,
  isAdminRequest,
  passwordMatches,
  SESSION_COOKIE,
  sessionCookie
} from "./_shared/auth.mjs";
import { isSameOrigin, jsonResponse, readJson } from "./_shared/http.mjs";

export default async function handler(request) {
  if (!["GET", "POST", "DELETE"].includes(request.method)) {
    return jsonResponse({ error: "Méthode non autorisée." }, 405, { Allow: "GET, POST, DELETE" });
  }

  const settings = getAuthSettings();
  if (!settings) {
    return jsonResponse({ error: "La configuration administrateur Netlify est incomplète." }, 503);
  }

  if (request.method === "GET") {
    return jsonResponse({ authenticated: isAdminRequest(request, settings.sessionSecret) });
  }

  if (!isSameOrigin(request)) {
    return jsonResponse({ error: "Origine de requête invalide." }, 403);
  }

  if (request.method === "DELETE") {
    return jsonResponse(
      { authenticated: false },
      200,
      { "Set-Cookie": sessionCookie("", 0) }
    );
  }

  const parsed = await readJson(request, 4096);
  if (parsed.error) {
    const status = parsed.error === "payload_too_large" ? 413 : 400;
    return jsonResponse({ error: "Requête invalide." }, status);
  }

  if (!passwordMatches(parsed.data?.password, settings.password)) {
    return jsonResponse({ error: "Mot de passe incorrect." }, 401);
  }

  const token = createSessionToken(settings.sessionSecret);
  return jsonResponse(
    { authenticated: true },
    200,
    { "Set-Cookie": sessionCookie(token) }
  );
}

import { getStore } from "@netlify/blobs";
import { isAdminRequest, getAuthSettings } from "./_shared/auth.mjs";
import { isSameOrigin, jsonResponse, readJson } from "./_shared/http.mjs";

const MAX_WORKSPACE_BYTES = 1_000_000;

function isWorkspace(value) {
  return value &&
    typeof value === "object" &&
    !Array.isArray(value) &&
    Array.isArray(value.quotes) &&
    Array.isArray(value.tasks) &&
    Array.isArray(value.checklist) &&
    Array.isArray(value.slots) &&
    value.quotes.length <= 1000 &&
    value.tasks.length <= 5000 &&
    value.checklist.length <= 5000 &&
    value.slots.length <= 10000;
}

export default async function handler(request) {
  if (!["GET", "PUT", "DELETE"].includes(request.method)) {
    return jsonResponse({ error: "Méthode non autorisée." }, 405, { Allow: "GET, PUT, DELETE" });
  }

  const settings = getAuthSettings();
  if (!settings) {
    return jsonResponse({ error: "La configuration administrateur Netlify est incomplète." }, 503);
  }
  if (!isAdminRequest(request, settings.sessionSecret)) {
    return jsonResponse({ error: "Authentification requise." }, 401);
  }
  if (request.method !== "GET" && !isSameOrigin(request)) {
    return jsonResponse({ error: "Origine de requête invalide." }, 403);
  }

  const store = getStore("aura-management");

  if (request.method === "GET") {
    try {
      const [workspaceEntry, { blobs }] = await Promise.all([
        store.get("workspace", { type: "json" }),
        store.list({ prefix: "requests/" })
      ]);
      const recentBlobs = blobs.sort((left, right) => right.key.localeCompare(left.key)).slice(0, 100);
      const requests = await Promise.all(
        recentBlobs.map(async (blob) => {
          const record = await store.get(blob.key, { type: "json" });
          return record ? { ...record, storageKey: blob.key } : null;
        })
      );
      return jsonResponse({ workspace: workspaceEntry, requests: requests.filter(Boolean) });
    } catch (error) {
      console.error("Impossible de charger les données administrateur.", error);
      return jsonResponse({ error: "Chargement des données temporairement indisponible." }, 503);
    }
  }

  const parsed = await readJson(request, MAX_WORKSPACE_BYTES);
  if (parsed.error) {
    const status = parsed.error === "payload_too_large" ? 413 : 400;
    return jsonResponse({ error: "Données invalides ou trop volumineuses." }, status);
  }

  if (request.method === "PUT") {
    if (!isWorkspace(parsed.data?.workspace)) {
      return jsonResponse({ error: "Format du workspace invalide." }, 400);
    }
    try {
      await store.setJSON("workspace", parsed.data.workspace);
      return jsonResponse({ ok: true });
    } catch (error) {
      console.error("Impossible de sauvegarder le workspace.", error);
      return jsonResponse({ error: "Sauvegarde temporairement indisponible." }, 503);
    }
  }

  const requestKey = parsed.data?.requestKey;
  if (typeof requestKey !== "string" || !/^requests\/\d{13}-[a-f0-9-]{36}$/i.test(requestKey)) {
    return jsonResponse({ error: "Demande invalide." }, 400);
  }
  try {
    await store.delete(requestKey);
    return jsonResponse({ ok: true });
  } catch (error) {
    console.error("Impossible de supprimer la demande.", error);
    return jsonResponse({ error: "Suppression temporairement indisponible." }, 503);
  }
}

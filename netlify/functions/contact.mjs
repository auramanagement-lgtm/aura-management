import { getStore } from "@netlify/blobs";
import { randomUUID } from "node:crypto";
import { normalizeContact } from "./_shared/contact.mjs";
import { isSameOrigin, jsonResponse, readJson } from "./_shared/http.mjs";

const CONTACT_EMAIL = "aura.management.strategie@gmail.com";

export default async function handler(request) {
  if (request.method !== "POST") {
    return jsonResponse({ error: "Méthode non autorisée." }, 405, { Allow: "POST" });
  }
  if (!isSameOrigin(request)) {
    return jsonResponse({ error: "Origine de requête invalide." }, 403);
  }

  const parsed = await readJson(request, 16_384);
  if (parsed.error) {
    const status = parsed.error === "payload_too_large" ? 413 : 400;
    return jsonResponse({ error: "La demande est invalide ou trop volumineuse." }, status);
  }

  const contact = normalizeContact(parsed.data);
  if (!contact) {
    return jsonResponse({ error: "Vérifiez les champs obligatoires et l’adresse e-mail." }, 400);
  }
  if (contact.spam) return jsonResponse({ ok: true });

  const id = randomUUID();
  const createdAt = new Date().toISOString();
  const requestRecord = { id, createdAt, status: "Nouvelle", ...contact };
  const key = `requests/${Date.now()}-${id}`;
  const store = getStore("aura-management");

  try {
    await store.setJSON(key, requestRecord);
  } catch (error) {
    console.error("Impossible d’enregistrer la demande dans Netlify Blobs.", error);
    return jsonResponse({ error: "Enregistrement temporairement indisponible. Réessayez ou utilisez l’e-mail direct." }, 503);
  }

  if (process.env.AURA_DISABLE_EMAIL_NOTIFICATIONS === "true") {
    return jsonResponse({ ok: true, notificationSent: false, requestKey: key }, 201);
  }

  let notificationSent = false;
  try {
    const form = new URLSearchParams({
      nom: contact.name,
      entreprise: contact.company,
      email: contact.email,
      expertise: contact.service,
      budget: contact.budget,
      message: contact.message,
      _subject: "Nouvelle demande client - Aura Management",
      _captcha: "false",
      _template: "table"
    });
    const notification = await fetch(`https://formsubmit.co/ajax/${CONTACT_EMAIL}`, {
      method: "POST",
      headers: { Accept: "application/json" },
      body: form,
      signal: AbortSignal.timeout(8000)
    });
    notificationSent = notification.ok;
    if (!notification.ok) {
      console.error("FormSubmit n’a pas accepté la notification e-mail.", notification.status);
    }
  } catch (error) {
    console.error("La demande est enregistrée, mais la notification e-mail a échoué.", error);
  }

  return jsonResponse({ ok: true, notificationSent, requestKey: key }, 201);
}

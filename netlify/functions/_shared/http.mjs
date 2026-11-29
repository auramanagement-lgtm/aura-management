export function jsonResponse(payload, status = 200, headers = {}) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      ...headers
    }
  });
}

export function isSameOrigin(request) {
  const origin = request.headers.get("origin");
  return Boolean(origin) && origin === new URL(request.url).origin;
}

export async function readJson(request, maxBytes) {
  const text = await request.text();
  if (Buffer.byteLength(text, "utf8") > maxBytes) {
    return { error: "payload_too_large" };
  }

  try {
    return { data: JSON.parse(text) };
  } catch {
    return { error: "invalid_json" };
  }
}
